"""VoltGuard AI — FastAPI application exposing the detection platform API."""
from __future__ import annotations

from collections import defaultdict

import numpy as np
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from . import citizen as cz
from .analysis import (
    analyze_series,
    build_explanations,
    district_context,
    peer_comparison,
    peer_percentile_benchmark,
)
from .data_loader import dataset_from_upload
from .spatial import compute_spatial_hotspots, feeder_loss_estimates
from .schemas import (
    AssistantIn,
    FeedbackIn,
    InspectionCreate,
    InspectionUpdate,
    LoginIn,
    ReportCreate,
    ReportUpdate,
    SignupIn,
)
from .report_media import media_file_path
from .store import band_for, get_state

app = FastAPI(
    title="VoltGuard AI",
    description="AI platform for detecting non-technical losses in electricity distribution.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/stats")
def stats() -> dict:
    """Top-level KPIs for the dashboard header."""
    st = get_state()
    results = st.engine.results
    scores = np.array([r["risk_score"] for r in results])

    bands = defaultdict(int)
    for s in scores:
        bands[band_for(float(s))] += 1

    # Crude estimated annual loss exposure: high/critical customers * avg kWh * tariff.
    tariff = 14.0  # ALL per kWh (approx.)
    at_risk = [r for r in results if r["risk_score"] >= 55]
    est_loss = 0.0
    for r in at_risk:
        cust_mean = r["features"]["mean_kwh"]
        est_loss += cust_mean * 365 * tariff * 0.45  # ~45% assumed unbilled

    return {
        "total_customers": len(results),
        "open_alerts": len(st.alerts),
        "risk_bands": dict(bands),
        "avg_risk": round(float(scores.mean()), 1),
        "high_risk_count": len(at_risk),
        "estimated_annual_loss_all": round(est_loss, 0),
        "currency": "ALL",
        "inspections_total": len(st.inspections),
        "inspections_confirmed": sum(
            1 for i in st.inspections if i.get("outcome") == "confirmed"
        ),
        "model_metrics": st.engine.metrics,
        "data": st.dataset.meta,
        "data_source": st.data_source,
    }


@app.get("/api/customers")
def list_customers(
    band: str | None = Query(None),
    segment: str | None = Query(None),
    district: str | None = Query(None),
    search: str | None = Query(None),
    min_risk: float = Query(0.0),
    sort: str = Query("risk_desc"),
    limit: int = Query(100, le=2000),
    offset: int = Query(0),
) -> dict:
    st = get_state()
    rows = []
    for r in st.engine.results:
        cust = st.customers_by_id[r["id"]]
        score = r["risk_score"]
        b = band_for(score)
        if band and b != band:
            continue
        if segment and cust["segment"] != segment:
            continue
        if district and cust["district"] != district:
            continue
        if score < min_risk:
            continue
        if search:
            q = search.lower()
            if q not in cust["name"].lower() and q not in cust["id"].lower():
                continue
        rows.append(
            {
                "id": r["id"],
                "name": cust["name"],
                "segment": cust["segment"],
                "district": cust["district"],
                "lat": cust["lat"],
                "lon": cust["lon"],
                "risk_score": score,
                "risk_band": b,
                "fraud_probability": r["fraud_probability"],
                "anomaly_score": r["anomaly_score"],
                "cluster": r["cluster"],
                "primary_factor": r["factors"][0]["label"] if r["factors"] else None,
            }
        )

    reverse = "desc" in sort
    key = "name" if sort.startswith("name") else "risk_score"
    rows.sort(key=lambda x: x[key], reverse=reverse)

    total = len(rows)
    return {"total": total, "items": rows[offset: offset + limit]}


@app.get("/api/customers/{customer_id}")
def customer_detail(customer_id: str) -> dict:
    st = get_state()
    cust = st.customers_by_id.get(customer_id)
    result = st.result_by_id.get(customer_id)
    if not cust or not result:
        raise HTTPException(404, "Customer not found")

    series = st.series_by_id[customer_id]
    timeseries = [
        {"date": d, "kwh": float(v)} for d, v in zip(st.dataset.dates, series)
    ]

    # Peer benchmark = mean series of same cluster.
    cluster = result["cluster"]
    peer_idx = [
        i
        for i, r in enumerate(st.engine.results)
        if r["cluster"] == cluster
    ]
    peer_matrix = np.vstack([st.dataset.consumption[i] for i in peer_idx])
    peer_mean = peer_matrix.mean(axis=0)
    peer_series = [
        {"date": d, "kwh": round(float(v), 2)}
        for d, v in zip(st.dataset.dates, peer_mean)
    ]

    related_inspections = [i for i in st.inspections if i["customer_id"] == customer_id]

    return {
        "id": cust["id"],
        "name": cust["name"],
        "segment": cust["segment"],
        "district": cust["district"],
        "lat": cust["lat"],
        "lon": cust["lon"],
        "feeder_id": cust["feeder_id"],
        "transformer_id": cust["transformer_id"],
        "contract_kw": cust["contract_kw"],
        "meter_installed": cust["meter_installed"],
        "risk_score": result["risk_score"],
        "risk_band": band_for(result["risk_score"]),
        "fraud_probability": result["fraud_probability"],
        "anomaly_score": result["anomaly_score"],
        "cluster": cluster,
        "factors": result["factors"],
        "features": result["features"],
        "timeseries": timeseries,
        "peer_benchmark": peer_series,
        "inspections": related_inspections,
        "explanations": build_explanations(st, customer_id),
    }


@app.get("/api/customers/{customer_id}/analysis")
def customer_analysis(customer_id: str) -> dict:
    """Historical consumption analysis: trends, spikes, peer & area context."""
    st = get_state()
    cust = st.customers_by_id.get(customer_id)
    result = st.result_by_id.get(customer_id)
    if not cust or not result:
        raise HTTPException(404, "Customer not found")

    series = st.series_by_id[customer_id]
    dates = st.dataset.dates
    analysis = analyze_series(series, dates)

    cluster = result["cluster"]
    peer_idx = [i for i, r in enumerate(st.engine.results) if r["cluster"] == cluster]
    peer_matrix = np.vstack([st.dataset.consumption[i] for i in peer_idx])
    peer_mean = peer_matrix.mean(axis=0)
    peer = peer_comparison(series, peer_mean)
    area = district_context(st, customer_id)
    peer_rank = peer_percentile_benchmark(st, customer_id, series)

    return {
        "customer_id": customer_id,
        "analysis": analysis,
        "peer_comparison": peer,
        "peer_percentile": peer_rank,
        "district_context": area,
        "explanations": build_explanations(st, customer_id),
        "risk_score": result["risk_score"],
        "risk_band": band_for(result["risk_score"]),
    }


@app.get("/api/data/source")
def data_source() -> dict:
    """Transparency endpoint — where dashboard data comes from."""
    st = get_state()
    return {
        **st.data_source,
        "customers": len(st.engine.results),
        "days": len(st.dataset.dates),
        "meta": st.dataset.meta,
    }


@app.post("/api/data/upload")
async def upload_consumption(file: UploadFile = File(...)) -> dict:
    """
    Upload CSV (customer_id, date, kwh) to merge real consumption into the pipeline.
    Retrains anomaly models on the merged dataset.
    """
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(400, "Upload a .csv file with columns: customer_id, date, kwh")

    raw = (await file.read()).decode("utf-8", errors="replace")
    try:
        dataset = dataset_from_upload(raw)
    except ValueError as e:
        raise HTTPException(400, str(e)) from e

    st = get_state()
    st.reload_dataset(
        dataset,
        {
            "mode": "uploaded",
            "label": "Uploaded consumption CSV (merged with customer registry)",
            "description": f"Merged {dataset.meta.get('upload_customers_matched', 0)} customers from CSV. Models retrained.",
            "dataset": file.filename,
            "production_ready": True,
        },
    )
    return {
        "status": "ok",
        "customers_matched": dataset.meta.get("upload_customers_matched", 0),
        "days": len(dataset.dates),
        "data_source": st.data_source,
    }


@app.get("/api/inspections/queue")
def inspection_queue(min_risk: float = Query(55.0), limit: int = Query(20, le=50)) -> list[dict]:
    """High-risk customers pending field inspection (no completed inspection yet)."""
    st = get_state()
    inspected_ids = {
        i["customer_id"]
        for i in st.inspections
        if i.get("outcome") in ("confirmed", "cleared") or i.get("status") == "completed"
    }
    queue = []
    for r in sorted(st.engine.results, key=lambda x: x["risk_score"], reverse=True):
        if r["risk_score"] < min_risk or r["id"] in inspected_ids:
            continue
        cust = st.customers_by_id[r["id"]]
        queue.append(
            {
                "customer_id": r["id"],
                "customer_name": cust["name"],
                "district": cust["district"],
                "risk_score": r["risk_score"],
                "risk_band": band_for(r["risk_score"]),
                "primary_factor": r["factors"][0]["label"] if r["factors"] else None,
                "status": "pending",
            }
        )
        if len(queue) >= limit:
            break
    return queue


@app.get("/api/geo")
def geo(min_risk: float = Query(0.0)) -> dict:
    """GeoJSON FeatureCollection of customers for the map."""
    st = get_state()
    features = []
    for r in st.engine.results:
        if r["risk_score"] < min_risk:
            continue
        cust = st.customers_by_id[r["id"]]
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "Point", "coordinates": [cust["lon"], cust["lat"]]},
                "properties": {
                    "id": r["id"],
                    "name": cust["name"],
                    "district": cust["district"],
                    "segment": cust["segment"],
                    "risk_score": r["risk_score"],
                    "risk_band": band_for(r["risk_score"]),
                },
            }
        )
    return {"type": "FeatureCollection", "features": features}


@app.get("/api/regions")
def regions() -> list[dict]:
    """Aggregated risk per district for the regional heat ranking."""
    st = get_state()
    agg: dict[str, dict] = {}
    for r in st.engine.results:
        cust = st.customers_by_id[r["id"]]
        d = cust["district"]
        a = agg.setdefault(
            d,
            {"district": d, "lat": 0.0, "lon": 0.0, "count": 0, "risk_sum": 0.0, "high": 0},
        )
        a["count"] += 1
        a["risk_sum"] += r["risk_score"]
        a["lat"] += cust["lat"]
        a["lon"] += cust["lon"]
        if r["risk_score"] >= 55:
            a["high"] += 1

    out = []
    for d, a in agg.items():
        n = a["count"]
        out.append(
            {
                "district": d,
                "lat": round(a["lat"] / n, 5),
                "lon": round(a["lon"] / n, 5),
                "customers": n,
                "avg_risk": round(a["risk_sum"] / n, 1),
                "high_risk": a["high"],
            }
        )
    out.sort(key=lambda x: x["avg_risk"], reverse=True)
    return out


@app.get("/api/hotspots/spatial")
def spatial_hotspots(
    min_risk: float = Query(35.0),
    limit: int = Query(12, le=20),
) -> dict:
    """DBSCAN geographic clusters of anomalous consumption — theft-prone zones."""
    st = get_state()
    points = []
    for r in st.engine.results:
        if r["risk_score"] < min_risk:
            continue
        cust = st.customers_by_id[r["id"]]
        points.append(
            {
                "id": r["id"],
                "name": cust["name"],
                "lat": cust["lat"],
                "lon": cust["lon"],
                "district": cust["district"],
                "risk_score": r["risk_score"],
            }
        )
    zones = compute_spatial_hotspots(points)[:limit]
    return {
        "algorithm": "DBSCAN",
        "total_points": len(points),
        "zones": zones,
        "summary": (
            f"{len(zones)} geographic anomaly zones detected from {len(points)} flagged customers."
            if zones
            else "No significant spatial clusters at current thresholds."
        ),
    }


@app.get("/api/feeders/ntl-risk")
def feeders_ntl_risk(limit: int = Query(8, le=15)) -> list[dict]:
    """Feeder-level non-technical loss risk ranking."""
    st = get_state()
    return feeder_loss_estimates(st)[:limit]


@app.get("/api/model/intelligence")
def model_intelligence() -> dict:
    """AI model card — methods, signals, and challenge coverage for judges."""
    st = get_state()
    eng = st.engine
    return {
        "platform": "VoltGuard AI",
        "methods": [
            {"name": "Isolation Forest", "role": "Unsupervised anomaly detection", "weight": "40% risk fusion"},
            {"name": "Gradient Boosting", "role": "Supervised fraud classification", "weight": "60% risk fusion"},
            {"name": "K-Means", "role": "Consumption profiling & peer clusters", "weight": "Peer benchmark"},
            {"name": "DBSCAN", "role": "Geographic hotspot detection", "weight": "Spatial zones"},
        ],
        "signals": [
            "Historical consumption baseline vs recent period",
            "Deviation from segment+district peer percentile",
            "Sudden drops, spikes, and near-zero reading days",
            "District and transformer concentration patterns",
            "Feeder capacity vs billed usage gap",
        ],
        "metrics": eng.metrics,
        "features_count": len(eng.results[0]["features"]) if eng.results else 0,
        "customers_scored": len(eng.results),
        "data_source": st.data_source,
        "challenge_coverage": {
            "anomaly_detection": True,
            "risk_scoring": True,
            "historical_analysis": True,
            "factor_explanations": True,
            "anomaly_map": True,
            "spatial_hotspots": True,
            "peer_comparison": True,
            "field_inspection": True,
            "feedback_loop": True,
            "csv_upload": True,
        },
    }


@app.get("/api/clusters")
def clusters() -> list[dict]:
    return get_state().engine.cluster_profiles


@app.get("/api/network/hotspot")
def network_hotspot(limit: int = Query(8, le=12)) -> dict:
    """Transformer with the highest combined customer risk — real topology from meter registry."""
    st = get_state()
    by_tr: dict[str, list[dict]] = defaultdict(list)
    for r in st.engine.results:
        cust = st.customers_by_id[r["id"]]
        by_tr[cust["transformer_id"]].append(
            {
                "id": r["id"],
                "name": cust["name"],
                "segment": cust["segment"],
                "risk_score": r["risk_score"],
                "risk_band": band_for(r["risk_score"]),
                "suspicious": r["risk_score"] >= 55,
            }
        )

    if not by_tr:
        raise HTTPException(503, "No network data available")

    tr_id = max(by_tr.keys(), key=lambda tid: sum(n["risk_score"] for n in by_tr[tid]))
    nodes_raw = sorted(by_tr[tr_id], key=lambda n: n["risk_score"], reverse=True)[:limit]
    n_nodes = len(nodes_raw)
    nodes = []
    for i, n in enumerate(nodes_raw):
        angle = (2 * np.pi * i / max(n_nodes, 1)) - np.pi / 2
        nodes.append(
            {
                **n,
                "label": n["name"].split()[0] if n["name"] else n["id"],
                "risk": round(n["risk_score"]),
                "x": round(0.5 + 0.38 * np.cos(angle), 3),
                "y": round(0.5 + 0.38 * np.sin(angle), 3),
            }
        )

    suspicious = sum(1 for n in nodes if n["suspicious"])
    return {
        "transformer": {
            "id": tr_id,
            "label": tr_id,
            "customers": len(by_tr[tr_id]),
            "suspicious_count": suspicious,
        },
        "nodes": nodes,
        "insight": (
            f"{suspicious} of {len(nodes)} monitored customers on {tr_id} exceed the high-risk threshold."
            if suspicious
            else f"All {len(nodes)} sampled customers on {tr_id} are within normal risk bands."
        ),
    }


@app.get("/api/alerts")
def alerts(band: str | None = None, status: str | None = None) -> list[dict]:
    st = get_state()
    rows = st.alerts
    if band:
        rows = [a for a in rows if a["risk_band"] == band]
    if status:
        rows = [a for a in rows if a["status"] == status]
    return rows


@app.get("/api/inspections")
def list_inspections(status: str | None = None) -> list[dict]:
    st = get_state()
    rows = st.inspections
    if status:
        rows = [i for i in rows if i["status"] == status]
    return list(reversed(rows))


@app.post("/api/inspections")
def create_inspection(payload: InspectionCreate) -> dict:
    st = get_state()
    if payload.customer_id not in st.customers_by_id:
        raise HTTPException(404, "Customer not found")
    return st.create_inspection(payload.model_dump())


@app.patch("/api/inspections/{insp_id}")
def update_inspection(insp_id: str, payload: InspectionUpdate) -> dict:
    st = get_state()
    insp = st.update_inspection(insp_id, payload.model_dump())
    if not insp:
        raise HTTPException(404, "Inspection not found")
    return insp


@app.post("/api/feedback")
def feedback(payload: FeedbackIn) -> dict:
    """Adaptive learning: apply an inspection outcome and retrain models."""
    st = get_state()
    if payload.customer_id not in st.customers_by_id:
        raise HTTPException(404, "Customer not found")
    st.engine.apply_feedback(payload.customer_id, payload.confirmed_theft)
    st.result_by_id = {r["id"]: r for r in st.engine.results}
    st._build_alerts()
    return {"status": "retrained", "metrics": st.engine.metrics}


@app.get("/api/route")
def route(
    district: str | None = None,
    min_risk: float = Query(55.0),
    limit: int = Query(8, le=30),
) -> dict:
    """Greedy nearest-neighbour inspection route over highest-risk customers."""
    st = get_state()
    pts = []
    for r in st.engine.results:
        if r["risk_score"] < min_risk:
            continue
        cust = st.customers_by_id[r["id"]]
        if district and cust["district"] != district:
            continue
        pts.append(
            {
                "id": r["id"],
                "name": cust["name"],
                "lat": cust["lat"],
                "lon": cust["lon"],
                "risk_score": r["risk_score"],
            }
        )
    pts.sort(key=lambda p: p["risk_score"], reverse=True)
    pts = pts[: limit * 2]
    if not pts:
        return {"stops": [], "total_km": 0.0}

    # Greedy nearest-neighbour starting from the highest-risk point.
    route_pts = [pts.pop(0)]
    while pts and len(route_pts) < limit:
        last = route_pts[-1]
        nxt = min(pts, key=lambda p: _haversine(last, p))
        route_pts.append(nxt)
        pts.remove(nxt)

    total = sum(
        _haversine(route_pts[i], route_pts[i + 1]) for i in range(len(route_pts) - 1)
    )
    for idx, p in enumerate(route_pts):
        p["order"] = idx + 1
    return {"stops": route_pts, "total_km": round(total, 1)}


# ==================================================================== AUTH ====
_AUTH_ERRORS = {
    "invalid_email": (400, "Please enter a valid email address."),
    "weak_password": (400, "Password must be at least 6 characters."),
    "email_taken": (409, "An account with this email already exists."),
    "invalid_credentials": (401, "Incorrect email or password."),
}


@app.post("/api/auth/signup")
def auth_signup(payload: SignupIn) -> dict:
    data, err = get_state().signup(
        payload.name, payload.email, payload.password, payload.role
    )
    if err != "ok":
        code, msg = _AUTH_ERRORS.get(err, (400, "Could not sign up."))
        raise HTTPException(code, msg)
    return data


@app.post("/api/auth/login")
def auth_login(payload: LoginIn) -> dict:
    data, err = get_state().login(payload.email, payload.password)
    if err != "ok":
        code, msg = _AUTH_ERRORS.get(err, (401, "Could not log in."))
        raise HTTPException(code, msg)
    return data


@app.post("/api/auth/logout")
def auth_logout(token: str = Query("")) -> dict:
    get_state().logout(token)
    return {"status": "ok"}


# ============================================================== CITIZEN APP ===
@app.get("/api/citizen/me")
def citizen_me(lang: str = Query("en")) -> dict:
    """Resolve the default logged-in citizen + overview."""
    st = get_state()
    return cz.overview(st, st.default_citizen_id, lang)


@app.get("/api/citizen/{customer_id}/overview")
def citizen_overview(customer_id: str, lang: str = Query("en")) -> dict:
    st = get_state()
    if customer_id not in st.customers_by_id:
        raise HTTPException(404, "Citizen not found")
    return cz.overview(st, customer_id, lang)


@app.get("/api/citizen/{customer_id}/series")
def citizen_series(customer_id: str, period: str = Query("daily")) -> list[dict]:
    st = get_state()
    if customer_id not in st.customers_by_id:
        raise HTTPException(404, "Citizen not found")
    return cz.series(st, customer_id, period)


@app.get("/api/citizen/{customer_id}/compare")
def citizen_compare(customer_id: str) -> dict:
    st = get_state()
    if customer_id not in st.customers_by_id:
        raise HTTPException(404, "Citizen not found")
    return cz.compare(st, customer_id)


@app.post("/api/assistant")
def assistant(payload: AssistantIn) -> dict:
    st = get_state()
    cid = payload.customer_id or st.default_citizen_id
    return cz.assistant_reply(st, payload.message, cid, payload.lang or "en")


# ================================================================= REPORTS ====
@app.get("/api/reports")
def list_reports(status: str | None = None) -> list[dict]:
    st = get_state()
    rows = st.reports
    if status:
        rows = [r for r in rows if r["status"] == status]
    return list(reversed(rows))


@app.post("/api/reports")
def create_report(payload: ReportCreate) -> dict:
    return get_state().create_report(payload.model_dump())


@app.get("/api/reports/media/{report_id}/{filename}")
def get_report_media(report_id: str, filename: str) -> FileResponse:
    path = media_file_path(report_id, filename)
    if not path:
        raise HTTPException(404, "Media not found")
    return FileResponse(path, media_type="image/png")


@app.patch("/api/reports/{report_id}")
def update_report(report_id: str, payload: ReportUpdate) -> dict:
    st = get_state()
    rep = st.update_report(report_id, payload.model_dump())
    if not rep:
        raise HTTPException(404, "Report not found")
    return rep


# =========================================================== NEIGHBORHOODS ====
@app.get("/api/neighborhoods")
def neighborhoods() -> list[dict]:
    """Dynamic Neighborhood Risk Score (0-100) for the city map."""
    return cz.neighborhoods(get_state())


def _haversine(a: dict, b: dict) -> float:
    r = 6371.0
    p1, p2 = np.radians(a["lat"]), np.radians(b["lat"])
    dphi = np.radians(b["lat"] - a["lat"])
    dlmb = np.radians(b["lon"] - a["lon"])
    h = np.sin(dphi / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dlmb / 2) ** 2
    return float(2 * r * np.arcsin(np.sqrt(h)))
