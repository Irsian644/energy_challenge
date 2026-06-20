"""Load uploaded consumption CSV into the in-memory dataset (long format)."""
from __future__ import annotations

import csv
import io
from collections import defaultdict

import numpy as np

from .data_gen import Dataset, generate_dataset


def parse_consumption_csv(content: str) -> tuple[list[str], dict[str, dict[str, float]]]:
    """
    Parse CSV: customer_id,date,kwh
    Returns sorted unique dates and {customer_id: {date: kwh}}.
    """
    reader = csv.DictReader(io.StringIO(content))
    required = {"customer_id", "date", "kwh"}
    if not reader.fieldnames or not required.issubset(set(reader.fieldnames)):
        raise ValueError("CSV must have columns: customer_id, date, kwh")

    rows: dict[str, dict[str, float]] = defaultdict(dict)
    dates_set: set[str] = set()
    for row in reader:
        cid = row["customer_id"].strip()
        d = row["date"].strip()[:10]
        try:
            kwh = float(row["kwh"])
        except (TypeError, ValueError):
            continue
        rows[cid][d] = kwh
        dates_set.add(d)

    if not rows:
        raise ValueError("No valid rows in CSV")

    dates = sorted(dates_set)
    return dates, dict(rows)


def merge_upload_into_dataset(base: Dataset, dates: list[str], uploaded: dict[str, dict[str, float]]) -> Dataset:
    """
    Merge uploaded readings into existing customers where IDs match.
    Customers without upload keep synthetic series; unknown IDs are skipped.
    """
    id_to_idx = {c["id"]: i for i, c in enumerate(base.customers)}
    consumption = []
    matched = 0
    for i, c in enumerate(base.customers):
        cid = c["id"]
        if cid in uploaded:
            matched += 1
            series = np.array([uploaded[cid].get(d, np.nan) for d in dates], dtype=float)
            # Fill missing with customer mean or original
            orig = base.consumption[i]
            for j in range(len(series)):
                if np.isnan(series[j]):
                    series[j] = float(orig[min(j, len(orig) - 1)])
            consumption.append(series)
        else:
            # Align original series to new date length by truncation/pad
            orig = base.consumption[i]
            if len(dates) <= len(orig):
                consumption.append(orig[-len(dates) :].astype(float))
            else:
                pad = np.full(len(dates) - len(orig), float(np.mean(orig)))
                consumption.append(np.concatenate([pad, orig.astype(float)]))
    meta = {
        **base.meta,
        "upload_merged": True,
        "upload_customers_matched": matched,
        "upload_rows": sum(len(v) for v in uploaded.values()),
        "n_days": len(dates),
    }
    return Dataset(
        customers=base.customers,
        consumption=consumption,
        dates=dates,
        seed=base.seed,
        meta=meta,
    )


def dataset_from_upload(csv_content: str, seed: int = 42) -> Dataset:
    """Full pipeline: base synthetic population + uploaded consumption overlay."""
    dates, uploaded = parse_consumption_csv(csv_content)
    base = generate_dataset(seed=seed)
    return merge_upload_into_dataset(base, dates, uploaded)
