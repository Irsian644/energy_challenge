"""Spatial anomaly clustering — DBSCAN hotspots for theft-prone zones."""
from __future__ import annotations

from collections import defaultdict

import numpy as np
from sklearn.cluster import DBSCAN


def compute_spatial_hotspots(
    points: list[dict],
    *,
    eps_km: float = 4.5,
    min_samples: int = 3,
    min_avg_risk: float = 40.0,
) -> list[dict]:
    """Cluster high-risk customers geographically."""
    if len(points) < min_samples:
        return []

    eps_deg = eps_km / 111.0
    coords = np.array([[p["lat"], p["lon"]] for p in points], dtype=float)
    risks = np.array([p["risk_score"] for p in points], dtype=float)

    labels = DBSCAN(eps=eps_deg, min_samples=min_samples, metric="euclidean").fit_predict(coords)

    clusters: dict[int, list[int]] = defaultdict(list)
    for i, lab in enumerate(labels):
        if lab >= 0:
            clusters[int(lab)].append(i)

    hotspots: list[dict] = []
    for lab, idxs in clusters.items():
        sub_risks = risks[idxs]
        avg_risk = float(sub_risks.mean())
        if avg_risk < min_avg_risk:
            continue
        lats = coords[idxs, 0]
        lons = coords[idxs, 1]
        spread = float(np.sqrt(lats.var() + lons.var())) * 111.0
        members = [points[i] for i in idxs]
        districts = {m["district"] for m in members}
        hotspots.append(
            {
                "cluster_id": lab,
                "center_lat": round(float(lats.mean()), 5),
                "center_lon": round(float(lons.mean()), 5),
                "radius_km": round(max(spread, 1.2), 2),
                "customer_count": len(idxs),
                "avg_risk": round(avg_risk, 1),
                "max_risk": round(float(sub_risks.max()), 1),
                "high_risk_count": int(np.sum(sub_risks >= 55)),
                "critical_count": int(np.sum(sub_risks >= 75)),
                "districts": sorted(districts),
                "label": _hotspot_label(members, districts, avg_risk),
                "customer_ids": [m["id"] for m in sorted(members, key=lambda x: -x["risk_score"])[:8]],
            }
        )

    hotspots.sort(key=lambda h: (h["avg_risk"], h["critical_count"], h["customer_count"]), reverse=True)
    return hotspots


def _hotspot_label(members: list[dict], districts: set[str], avg_risk: float) -> str:
    base = next(iter(districts)) if len(districts) == 1 else "Multi-district"
    band = "Critical" if avg_risk >= 75 else "High" if avg_risk >= 55 else "Elevated"
    return f"{band} zone · {base} ({len(members)} customers)"


def feeder_loss_estimates(st) -> list[dict]:
    """Feeder-level non-technical loss risk heuristic."""
    by_feeder: dict[str, list[dict]] = defaultdict(list)
    for r in st.engine.results:
        cust = st.customers_by_id[r["id"]]
        series = st.series_by_id[r["id"]]
        recent = float(np.mean(series[-30:])) if len(series) >= 30 else float(np.mean(series))
        by_feeder[cust["feeder_id"]].append(
            {"risk_score": r["risk_score"], "recent_kwh": recent, "contract_kw": cust.get("contract_kw", 0)}
        )

    out: list[dict] = []
    for feeder_id, nodes in by_feeder.items():
        if len(nodes) < 3:
            continue
        total_kwh = sum(n["recent_kwh"] for n in nodes)
        avg_risk = float(np.mean([n["risk_score"] for n in nodes]))
        suspicious = sum(1 for n in nodes if n["risk_score"] >= 55)
        capacity_kwh = sum(n["contract_kw"] for n in nodes) * 24 * 0.35
        gap_pct = round(100 * (1 - total_kwh / capacity_kwh), 1) if capacity_kwh > 0 else 0
        loss_score = round(min(100, avg_risk * 0.5 + suspicious * 8 + max(0, gap_pct) * 0.3), 1)
        out.append(
            {
                "feeder_id": feeder_id,
                "customers": len(nodes),
                "avg_risk": round(avg_risk, 1),
                "suspicious_count": suspicious,
                "daily_kwh_sum": round(total_kwh, 1),
                "capacity_gap_pct": gap_pct,
                "ntl_risk_score": loss_score,
            }
        )
    out.sort(key=lambda x: x["ntl_risk_score"], reverse=True)
    return out[:12]
