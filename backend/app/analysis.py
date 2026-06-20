"""Consumption analysis and human-readable alert explanations from real meter data."""
from __future__ import annotations

import numpy as np


def _band_for(score: float) -> str:
    if score >= 75:
        return "critical"
    if score >= 55:
        return "high"
    if score >= 35:
        return "medium"
    return "low"


def _pct_change(a: float, b: float) -> float:
    if abs(a) < 1e-6:
        return 0.0
    return round(100.0 * (b - a) / a, 1)


def analyze_series(series: np.ndarray, dates: list[str]) -> dict:
    """Detect spikes, drops, and trend shifts on a customer's daily kWh series."""
    n = len(series)
    if n < 14:
        return {"daily": [], "monthly": [], "events": [], "summary": {}}

    # Daily points (last 30 days for chart)
    tail = min(30, n)
    daily = [
        {"date": dates[n - tail + i], "kwh": round(float(series[n - tail + i]), 2)}
        for i in range(tail)
    ]

    # Monthly aggregates
    monthly: dict[str, list[float]] = {}
    for d, v in zip(dates, series):
        key = d[:7]
        monthly.setdefault(key, []).append(float(v))
    monthly_rows = [
        {"month": m, "kwh": round(sum(vals), 1), "avg_daily": round(sum(vals) / len(vals), 2)}
        for m, vals in sorted(monthly.items())
    ]

    baseline = series[: max(n // 2, 30)]
    recent = series[-14:]
    base_mean = float(np.mean(baseline))
    recent_mean = float(np.mean(recent))
    overall_std = float(np.std(series)) or 1.0

    events: list[dict] = []

    # Sudden sustained drop (last 14 vs first half)
    drop_ratio = recent_mean / base_mean if base_mean > 0 else 1.0
    if drop_ratio < 0.72:
        events.append(
            {
                "type": "sudden_drop",
                "severity": "high" if drop_ratio < 0.55 else "medium",
                "message": f"Consumption dropped {_pct_change(base_mean, recent_mean):+.0f}% vs historical baseline.",
                "baseline_kwh": round(base_mean, 2),
                "recent_kwh": round(recent_mean, 2),
            }
        )

    # Spike detection: any day > mean + 2.5 std in last 30 days
    window = series[-30:]
    w_mean, w_std = float(np.mean(window)), float(np.std(window)) or 1.0
    spike_idx = np.where(window > w_mean + 2.5 * w_std)[0]
    if len(spike_idx) > 0:
        i = int(spike_idx[-1])
        events.append(
            {
                "type": "spike",
                "severity": "medium",
                "message": f"Abnormal spike on {dates[n - 30 + i]} ({float(window[i]):.1f} kWh).",
                "value_kwh": round(float(window[i]), 2),
            }
        )

    # Step change: largest single-day drop
    diffs = np.diff(series)
    if len(diffs) > 0:
        min_step = int(np.argmin(diffs))
        if diffs[min_step] < -0.35 * base_mean and base_mean > 0:
            events.append(
                {
                    "type": "step_drop",
                    "severity": "high",
                    "message": f"Largest single-day drop: {float(diffs[min_step]):.1f} kWh on {dates[min_step + 1]}.",
                }
            )

    # Unusual low days
    low_days = int(np.sum(recent < 0.25 * base_mean))
    if low_days >= 4 and base_mean > 0:
        events.append(
            {
                "type": "low_usage",
                "severity": "medium",
                "message": f"{low_days} of last 14 days show unusually low readings (<25% of normal).",
            }
        )

    summary = {
        "baseline_avg_kwh": round(base_mean, 2),
        "recent_avg_kwh": round(recent_mean, 2),
        "change_pct": _pct_change(base_mean, recent_mean),
        "volatility": round(overall_std / base_mean if base_mean > 0 else 0, 3),
    }

    return {
        "daily": daily,
        "monthly": monthly_rows,
        "events": events,
        "summary": summary,
    }


def peer_comparison(series: np.ndarray, peer_mean: np.ndarray) -> dict:
    """Compare customer to cluster peer average."""
    if len(series) != len(peer_mean) or len(series) < 14:
        return {"deviation_pct": 0, "message": "Insufficient peer data."}
    cust_recent = float(np.mean(series[-14:]))
    peer_recent = float(np.mean(peer_mean[-14:]))
    dev = _pct_change(peer_recent, cust_recent)
    if abs(dev) < 12:
        msg = f"Recent usage is within normal range vs similar customers ({dev:+.0f}%)."
    elif dev < -12:
        msg = f"Uses {abs(dev):.0f}% less than similar customers — possible bypass or meter issue."
    else:
        msg = f"Uses {dev:.0f}% more than similar customers in the same profile cluster."
    return {"deviation_pct": dev, "customer_kwh": round(cust_recent, 2), "peer_kwh": round(peer_recent, 2), "message": msg}


def peer_percentile_benchmark(
    st,
    customer_id: str,
    series: np.ndarray,
) -> dict:
    """
    Rank customer vs peers with same segment + district (fallback: cluster).
    Returns percentile, quartiles, and nearest exemplar customers.
    """
    cust = st.customers_by_id[customer_id]
    result = st.result_by_id[customer_id]
    segment = cust["segment"]
    district = cust["district"]
    cluster = result["cluster"]

    peer_ids: list[str] = []
    for r in st.engine.results:
        if r["id"] == customer_id:
            continue
        c = st.customers_by_id[r["id"]]
        if c["segment"] == segment and c["district"] == district:
            peer_ids.append(r["id"])

    match_type = "segment_district"
    if len(peer_ids) < 8:
        peer_ids = [
            r["id"]
            for r in st.engine.results
            if r["id"] != customer_id and r["cluster"] == cluster
        ]
        match_type = "cluster"

    if len(peer_ids) < 3:
        return {"percentile": 50, "message": "Not enough peers for ranking.", "match_type": "none"}

    cust_recent = float(np.mean(series[-14:]))
    peer_recent = [
        float(np.mean(st.series_by_id[pid][-14:]))
        for pid in peer_ids
        if len(st.series_by_id[pid]) >= 14
    ]
    if not peer_recent:
        return {"percentile": 50, "message": "Not enough peer history.", "match_type": match_type}

    arr = np.array(peer_recent)
    percentile = round(float(np.mean(arr <= cust_recent) * 100), 1)
    q25, q50, q75 = [round(float(x), 2) for x in np.percentile(arr, [25, 50, 75])]

    if percentile <= 10:
        msg = f"Bottom {percentile:.0f}% vs peers — unusually low consumption (theft indicator)."
    elif percentile <= 25:
        msg = f"Uses less than {100 - percentile:.0f}% of similar customers in {district}."
    elif percentile >= 90:
        msg = f"Top {100 - percentile:.0f}% consumption vs peers — verify meter/classification."
    else:
        msg = f"Near median peer usage (percentile {percentile:.0f}) in {district}."

    # Closest peers by consumption profile
    diffs = [(pid, abs(float(np.mean(st.series_by_id[pid][-14:])) - cust_recent)) for pid in peer_ids[:40]]
    diffs.sort(key=lambda x: x[1])
    exemplars = []
    for pid, _ in diffs[:3]:
        c = st.customers_by_id[pid]
        exemplars.append({"id": pid, "name": c["name"], "recent_kwh": round(float(np.mean(st.series_by_id[pid][-14:])), 1)})

    return {
        "percentile": percentile,
        "peer_count": len(peer_recent),
        "match_type": match_type,
        "segment": segment,
        "district": district,
        "customer_kwh": round(cust_recent, 2),
        "peer_median_kwh": q50,
        "peer_q25_kwh": q25,
        "peer_q75_kwh": q75,
        "message": msg,
        "exemplars": exemplars,
    }


def district_context(st, customer_id: str) -> dict:
    """Area-level anomaly context for a customer's district."""
    cust = st.customers_by_id[customer_id]
    district = cust["district"]
    in_district = [r for r in st.engine.results if st.customers_by_id[r["id"]]["district"] == district]
    if not in_district:
        return {"district": district, "high_risk_count": 0, "message": "No district data."}
    high = sum(1 for r in in_district if r["risk_score"] >= 55)
    flagged = sum(1 for r in in_district if r["risk_score"] >= 35)
    avg = float(np.mean([r["risk_score"] for r in in_district]))
    msg = (
        f"{district}: {flagged} flagged customers, {high} high-risk "
        f"(avg risk {avg:.0f}/100)."
    )
    if high >= 3:
        msg += " This area shows elevated anomaly concentration."
    return {
        "district": district,
        "customers": len(in_district),
        "flagged_count": flagged,
        "high_risk_count": high,
        "avg_risk": round(avg, 1),
        "message": msg,
    }


def build_explanations(st, customer_id: str) -> list[str]:
    """Natural-language reasons a customer was flagged — derived from model + series."""
    result = st.result_by_id.get(customer_id)
    if not result:
        return []
    lines: list[str] = []

    # Top model factors (real SHAP-style contributions)
    for f in result.get("factors", [])[:3]:
        lines.append(f"{f['label']} (weight {(f['contribution'] * 100):.0f}%).")

    series = st.series_by_id[customer_id]
    dates = st.dataset.dates
    analysis = analyze_series(series, dates)
    for ev in analysis["events"][:2]:
        lines.append(ev["message"])

    # Peer + district
    cluster = result["cluster"]
    peer_idx = [i for i, r in enumerate(st.engine.results) if r["cluster"] == cluster]
    peer_matrix = np.vstack([st.dataset.consumption[i] for i in peer_idx])
    peer_mean = peer_matrix.mean(axis=0)
    peer = peer_comparison(series, peer_mean)
    if abs(peer.get("deviation_pct", 0)) >= 12:
        lines.append(peer["message"])

    dist = district_context(st, customer_id)
    if dist.get("high_risk_count", 0) >= 3:
        lines.append(dist["message"])

    score = result["risk_score"]
    lines.insert(0, f"Risk score {score:.0f}/100 ({_band_for(score)}).")
    return lines[:6]
