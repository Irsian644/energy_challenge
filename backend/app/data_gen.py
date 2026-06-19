"""Synthetic smart-meter data generation for the VoltGuard AI prototype.

Produces a realistic population of electricity customers around Tirana, Albania
with daily consumption time-series. A configurable fraction of customers have
injected non-technical-loss (NTL) patterns that mimic real theft behaviour:

  * ``bypass``      -- sudden sustained drop in metered consumption (illegal tap)
  * ``tamper``      -- intermittent near-zero readings (meter manipulation)
  * ``stuck_meter`` -- meter frozen at a low constant value
  * ``night_theft`` -- abnormal off-peak load (illegal connection running at night)

The generator is deterministic for a given seed so the demo is reproducible.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, timedelta

import numpy as np

# Albanian districts (neighbourhoods / feeder zones) with rough OSM coordinates.
DISTRICTS = [
    ("Tiranë Qendër", 41.3275, 19.8189),
    ("Kombinat", 41.3050, 19.7780),
    ("Kamëz", 41.3810, 19.7600),
    ("Vorë", 41.3920, 19.6550),
    ("Durrës Plazh", 41.3000, 19.4550),
    ("Shkodër", 42.0680, 19.5126),
    ("Elbasan", 41.1125, 20.0822),
    ("Vlorë", 40.4660, 19.4910),
    ("Fier", 40.7239, 19.5567),
    ("Korçë", 40.6186, 20.7808),
]

SEGMENTS = ("residential", "commercial", "industrial")
SEGMENT_WEIGHTS = (0.72, 0.21, 0.07)
SEGMENT_BASE_KWH = {"residential": 9.0, "commercial": 42.0, "industrial": 180.0}

THEFT_TYPES = ("bypass", "tamper", "stuck_meter", "night_theft")

ALB_FIRST = [
    "Arben", "Elira", "Genti", "Mira", "Ardit", "Teuta", "Besnik", "Drita",
    "Endrit", "Flutura", "Gezim", "Iliriana", "Kreshnik", "Lindita", "Petrit",
    "Rudina", "Sokol", "Vjosa", "Ylli", "Zana",
]
ALB_LAST = [
    "Hoxha", "Krasniqi", "Shehu", "Berisha", "Doci", "Gjoni", "Leka", "Marku",
    "Nika", "Prifti", "Rama", "Sela", "Tafaj", "Vata", "Zeqiri", "Bardhi",
]


@dataclass
class Dataset:
    """Container for a generated population and its consumption matrix."""

    customers: list[dict]
    # consumption[i] -> np.ndarray of daily kWh for customer i
    consumption: list[np.ndarray]
    dates: list[str]
    seed: int = 42
    meta: dict = field(default_factory=dict)

    def __len__(self) -> int:  # pragma: no cover - convenience
        return len(self.customers)


def _seasonal_factor(day_index: int, n_days: int) -> float:
    """Mild yearly seasonality (heating/cooling) over the window."""
    # One soft cosine cycle across the window + small heating bump in winter.
    phase = 2 * math.pi * (day_index / max(n_days, 1))
    return 1.0 + 0.12 * math.cos(phase)


def _weekly_factor(d: date, segment: str) -> float:
    weekend = d.weekday() >= 5
    if segment == "residential":
        return 1.12 if weekend else 1.0
    # Commercial / industrial slow down on weekends.
    return 0.6 if weekend else 1.0


def generate_dataset(
    n_customers: int = 600,
    n_days: int = 180,
    theft_rate: float = 0.14,
    seed: int = 42,
    end_date: date | None = None,
) -> Dataset:
    """Generate a synthetic customer population with daily consumption.

    Returns a :class:`Dataset`. Each customer dict carries identity, geo and
    ground-truth labels (``is_theft`` / ``theft_type``) used to train the
    supervised classifier and to score model quality in the demo.
    """
    rng = np.random.default_rng(seed)
    end_date = end_date or date.today()
    start_date = end_date - timedelta(days=n_days - 1)
    dates = [(start_date + timedelta(days=i)).isoformat() for i in range(n_days)]

    customers: list[dict] = []
    consumption: list[np.ndarray] = []

    n_theft = int(round(n_customers * theft_rate))
    theft_flags = np.zeros(n_customers, dtype=bool)
    theft_flags[:n_theft] = True
    rng.shuffle(theft_flags)

    for i in range(n_customers):
        segment = rng.choice(SEGMENTS, p=SEGMENT_WEIGHTS)
        d_name, d_lat, d_lon = DISTRICTS[rng.integers(len(DISTRICTS))]
        # Jitter coordinates within ~3km of the district centroid.
        lat = float(d_lat + rng.normal(0, 0.012))
        lon = float(d_lon + rng.normal(0, 0.012))

        base = SEGMENT_BASE_KWH[segment] * float(rng.uniform(0.55, 1.7))
        noise_scale = 0.18 if segment == "residential" else 0.10

        # Build a clean baseline series first.
        series = np.empty(n_days, dtype=float)
        for di in range(n_days):
            d = start_date + timedelta(days=di)
            level = (
                base
                * _seasonal_factor(di, n_days)
                * _weekly_factor(d, segment)
            )
            series[di] = max(0.0, level * (1 + rng.normal(0, noise_scale)))

        is_theft = bool(theft_flags[i])
        theft_type = None
        benign_event = None
        if is_theft:
            theft_type = str(rng.choice(THEFT_TYPES))
            series = _inject_theft(series, theft_type, rng)
        else:
            # ~12% of HONEST customers show benign anomalies (vacancy, seasonal
            # closure, holidays). These create realistic false-positive pressure
            # so model metrics and risk scores are not trivially perfect.
            if rng.random() < 0.12:
                benign_event = str(rng.choice(("vacancy", "seasonal_close")))
                series = _inject_benign(series, benign_event, rng)

        cust = {
            "id": f"ALB-{100000 + i}",
            "name": f"{rng.choice(ALB_FIRST)} {rng.choice(ALB_LAST)}",
            "segment": segment,
            "district": d_name,
            "lat": lat,
            "lon": lon,
            "feeder_id": f"FDR-{d_name[:3].upper()}-{rng.integers(1, 25):02d}",
            "transformer_id": f"TR-{rng.integers(1000, 9999)}",
            "contract_kw": round(base * float(rng.uniform(1.3, 2.2)), 1),
            "meter_installed": (start_date - timedelta(days=int(rng.integers(200, 2500)))).isoformat(),
            # Ground truth (hidden from operators; used for training/eval).
            "is_theft": is_theft,
            "theft_type": theft_type,
            "benign_event": benign_event,
        }
        customers.append(cust)
        consumption.append(np.round(series, 3))

    return Dataset(
        customers=customers,
        consumption=consumption,
        dates=dates,
        seed=seed,
        meta={
            "n_customers": n_customers,
            "n_days": n_days,
            "theft_rate": theft_rate,
            "n_theft": int(n_theft),
            "generated_for": end_date.isoformat(),
        },
    )


def _inject_theft(series: np.ndarray, theft_type: str, rng: np.random.Generator) -> np.ndarray:
    """Mutate a clean series in-place style to embed a theft signature."""
    n = len(series)
    out = series.copy()
    # Theft usually starts partway through the observed window.
    start = int(rng.integers(int(n * 0.25), int(n * 0.7)))

    if theft_type == "bypass":
        # Illegal tap downstream of meter -> metered load drops. Some thieves
        # are cautious (only a partial bleed) which makes detection non-trivial.
        factor = float(rng.uniform(0.3, 0.7))
        out[start:] *= factor

    elif theft_type == "tamper":
        # Intermittent manipulation -> random days near zero.
        for di in range(start, n):
            if rng.random() < 0.45:
                out[di] *= float(rng.uniform(0.0, 0.15))

    elif theft_type == "stuck_meter":
        # Meter frozen at a low constant with tiny noise.
        frozen = float(np.median(out[:start]) * rng.uniform(0.1, 0.25))
        out[start:] = np.maximum(0.0, frozen + rng.normal(0, frozen * 0.05, n - start))

    elif theft_type == "night_theft":
        # Net daily metered demand suppressed + erratic spikes (illegal load
        # partially hidden). Model as suppressed mean with high variance.
        out[start:] *= float(rng.uniform(0.5, 0.7))
        spikes = rng.random(n - start) < 0.1
        out[start:][spikes] *= float(rng.uniform(1.8, 2.6))

    return np.maximum(0.0, out)


def _inject_benign(series: np.ndarray, event: str, rng: np.random.Generator) -> np.ndarray:
    """Embed a legitimate (non-theft) anomaly that can fool naive detectors."""
    n = len(series)
    out = series.copy()
    if event == "vacancy":
        # Customer away for a stretch: a clean low-consumption block that
        # recovers afterwards (unlike sustained theft drops).
        start = int(rng.integers(int(n * 0.3), int(n * 0.6)))
        length = int(rng.integers(14, 35))
        end = min(n, start + length)
        out[start:end] *= float(rng.uniform(0.05, 0.2))
    elif event == "seasonal_close":
        # Seasonal business closure: lower load over a contiguous late period.
        start = int(rng.integers(int(n * 0.5), int(n * 0.75)))
        out[start:] *= float(rng.uniform(0.4, 0.65))
    return np.maximum(0.0, out)
