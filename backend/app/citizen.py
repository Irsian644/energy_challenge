"""Citizen-facing analytics: consumption aggregation, bill prediction,
period comparison, personalised recommendations and an AI assistant.

Operates on the same synthetic dataset as the admin platform, but presents it
from the perspective of a single household (a "citizen").
"""
from __future__ import annotations

from datetime import date, datetime

import numpy as np

# Approx. residential tariff in Albanian Lekë per kWh.
TARIFF_ALL = 14.0

# Normalised 24-hour residential load curve (sums to ~1.0 over the day).
HOURLY_LOAD = [
    0.022, 0.018, 0.016, 0.015, 0.016, 0.022, 0.035, 0.050,
    0.052, 0.045, 0.040, 0.042, 0.048, 0.044, 0.038, 0.040,
    0.050, 0.068, 0.082, 0.085, 0.072, 0.058, 0.042, 0.030,
]


def _series(state, customer_id: str) -> tuple[np.ndarray, list[str]]:
    s = state.series_by_id.get(customer_id)
    if s is None:
        raise KeyError(customer_id)
    return np.asarray(s, dtype=float), state.dataset.dates


def _live_kw(customer_id: str, today_kwh: float) -> float:
    """Deterministic, realistic instantaneous power for the current hour.

    Derived from the day's energy spread over a diurnal load curve, with a small
    stable per-customer offset (no random jitter so the value is consistent)."""
    hour = datetime.now().hour
    frac = HOURLY_LOAD[hour] / (sum(HOURLY_LOAD) / 24.0)  # relative to flat avg
    base = (today_kwh / 24.0) * frac
    offset = 0.9 + 0.2 * ((hash(customer_id) % 100) / 100.0)
    return round(max(0.05, base * offset), 2)


def overview(state, customer_id: str, lang: str = "en") -> dict:
    s, dates = _series(state, customer_id)
    cust = state.customers_by_id[customer_id]
    result = state.result_by_id.get(customer_id, {})

    today_kwh = float(s[-1])
    live_kw = _live_kw(customer_id, today_kwh)

    month = s[-30:]
    prev_month = s[-60:-30] if len(s) >= 60 else s[:30]
    month_kwh = float(month.sum())
    prev_kwh = float(prev_month.sum())

    # Predict full-month bill by projecting the current daily average.
    daily_avg = float(month.mean())
    predicted_month_kwh = daily_avg * 30
    predicted_bill = predicted_month_kwh * TARIFF_ALL

    change_pct = round(((month_kwh - prev_kwh) / prev_kwh) * 100, 1) if prev_kwh else 0.0

    risk = float(result.get("risk_score", 0))
    anomaly = risk >= 55 or change_pct > 45

    return {
        "customer_id": customer_id,
        "name": cust["name"],
        "district": cust["district"],
        "segment": cust["segment"],
        "live_kw": live_kw,
        "today_kwh": round(today_kwh, 1),
        "month_kwh": round(month_kwh, 1),
        "prev_month_kwh": round(prev_kwh, 1),
        "change_pct": change_pct,
        "predicted_month_kwh": round(predicted_month_kwh, 1),
        "predicted_bill": round(predicted_bill, 0),
        "currency": "ALL",
        "co2_kg": round(predicted_month_kwh * 0.42, 1),  # grid emission factor
        "risk_score": round(risk, 1),
        "anomaly": anomaly,
        "recommendations": recommendations(s, cust, lang),
    }


def series(state, customer_id: str, period: str) -> list[dict]:
    s, dates = _series(state, customer_id)
    pairs = list(zip(dates, s.tolist()))

    if period == "daily":
        last = pairs[-14:]
        return [{"label": d[5:], "kwh": round(v, 1)} for d, v in last]

    if period == "weekly":
        out = []
        chunk = pairs[-56:]
        for i in range(0, len(chunk), 7):
            week = chunk[i : i + 7]
            if not week:
                continue
            total = sum(v for _, v in week)
            out.append({"label": f"W{i // 7 + 1}", "kwh": round(total, 1)})
        return out

    if period == "monthly":
        out = []
        for i in range(0, len(pairs), 30):
            month = pairs[i : i + 30]
            if not month:
                continue
            total = sum(v for _, v in month)
            label = date.fromisoformat(month[0][0]).strftime("%b")
            out.append({"label": label, "kwh": round(total, 1)})
        return out

    if period == "yearly":
        # Only ~6 months of data: extrapolate to a representative year.
        monthly_avg = float(s.sum()) / max(1, (len(s) / 30))
        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        rng = np.random.default_rng(hash(customer_id) % 2**32)
        return [
            {"label": m, "kwh": round(monthly_avg * float(rng.uniform(0.8, 1.25)), 1)}
            for m in months
        ]

    return []


def compare(state, customer_id: str) -> dict:
    s, _ = _series(state, customer_id)
    cur = float(s[-30:].sum())
    prev = float(s[-60:-30].sum()) if len(s) >= 60 else float(s[:30].sum())
    pct = round(((cur - prev) / prev) * 100, 1) if prev else 0.0
    return {
        "current_kwh": round(cur, 1),
        "previous_kwh": round(prev, 1),
        "change_pct": pct,
        "current_bill": round(cur * TARIFF_ALL, 0),
        "previous_bill": round(prev * TARIFF_ALL, 0),
        "currency": "ALL",
    }


# Bilingual recommendation catalogue (icon, en title/detail, sq title/detail, factor).
_REC_CATALOG = [
    {
        "icon": "bulb",
        "en": ("Switch to LED lighting", "Replacing halogen bulbs can cut lighting energy by up to 80%."),
        "sq": ("Kalo në ndriçim LED", "Zëvendësimi i llambave halogjene ul deri në 80% energjinë e ndriçimit."),
        "factor": 1.2,
        "always": True,
    },
    {
        "icon": "moon",
        "en": ("Shift heavy appliances off-peak", "Your usage is spiky. Running the washer at night smooths demand."),
        "sq": ("Përdor pajisjet jashtë orëve të pikut", "Konsumi yt ka kulme. Lavatriçen përdore natën për ta zbutur ngarkesën."),
        "factor": 0.8,
        "spiky": True,
    },
    {
        "icon": "thermometer",
        "en": ("Optimise heating/cooling", "Each 1°C closer to outdoor temperature saves ~6% energy."),
        "sq": ("Optimizo ngrohjen/ftohjen", "Çdo 1°C më afër temperaturës së jashtme kursen ~6% energji."),
        "factor": 1.5,
        "residential": True,
    },
    {
        "icon": "leaf",
        "en": ("Standby power audit", "Unplugging idle electronics can save 5-10% of your bill."),
        "sq": ("Kontrollo konsumin në gatishmëri", "Shkëputja e pajisjeve në pritje kursen 5-10% të faturës."),
        "factor": 0.6,
        "always": True,
    },
]


def recommendations(s: np.ndarray, cust: dict, lang: str = "en") -> list[dict]:
    recent = s[-30:]
    mean = float(recent.mean())
    night_factor = float(recent.std() / (mean + 1e-6))
    L = "sq" if lang == "sq" else "en"

    recs: list[dict] = []
    for item in _REC_CATALOG:
        if item.get("spiky") and night_factor <= 0.4:
            continue
        if item.get("residential") and cust["segment"] != "residential":
            continue
        title, detail = item[L]
        recs.append(
            {
                "icon": item["icon"],
                "title": title,
                "detail": detail,
                "saving_kwh": round(mean * item["factor"], 1),
            }
        )
    return recs[:4]


# ------------------------------------------------------------------ assistant
_SUGGESTIONS = {
    "en": [
        "What will my bill be?",
        "How can I save energy?",
        "Is my usage normal?",
        "How do I report theft?",
    ],
    "sq": [
        "Sa do të jetë fatura ime?",
        "Si mund të kursej energji?",
        "A është konsumi im normal?",
        "Si raportoj një vjedhje?",
    ],
}


def assistant_reply(state, message: str, customer_id: str | None, lang: str = "en") -> dict:
    text = message.lower().strip()
    L = "sq" if lang == "sq" else "en"
    ov = overview(state, customer_id, L) if customer_id else None

    def s(*words: str) -> bool:
        return any(w in text for w in words)

    if s("hello", "hi", "hey", "përshëndetje", "tung", "ckemi", "ç'kemi"):
        reply = {
            "en": "Hi! I'm your VoltGuard energy assistant. Ask me about your bill, usage, savings, or reporting suspected theft.",
            "sq": "Tung! Jam asistenti yt i energjisë VoltGuard. Më pyet për faturën, konsumin, kursimet ose raportimin e një vjedhjeje.",
        }[L]
    elif s("bill", "cost", "pay", "fatura", "kosto", "pages"):
        if ov:
            reply = {
                "en": f"Based on your current usage, your projected bill this month is ~{int(ov['predicted_bill']):,} {ov['currency']} ({ov['predicted_month_kwh']} kWh). That's {ov['change_pct']:+.0f}% vs last month.",
                "sq": f"Bazuar në konsumin tënd, fatura e parashikuar këtë muaj është ~{int(ov['predicted_bill']):,} {ov['currency']} ({ov['predicted_month_kwh']} kWh). Kjo është {ov['change_pct']:+.0f}% krahasuar me muajin e kaluar.",
            }[L]
        else:
            reply = {
                "en": "I can estimate your monthly bill from your smart-meter data once your account is linked.",
                "sq": "Mund ta vlerësoj faturën tënde mujore nga të dhënat e matësit sapo llogaria të lidhet.",
            }[L]
    elif s("save", "saving", "reduce", "lower", "kursej", "kursim", "ul"):
        tips = ", ".join(r["title"] for r in (ov["recommendations"] if ov else []))
        reply = {
            "en": f"Here are personalised ways to save: {tips}. Small habit changes can cut 10-20% off your bill.",
            "sq": f"Ja disa mënyra të personalizuara për të kursyer: {tips}. Ndryshime të vogla mund të ulin 10-20% të faturës.",
        }[L]
    elif s("normal", "high", "usage", "anomaly", "spike", "konsum", "larte", "lartë"):
        if ov:
            if ov["anomaly"]:
                reply = {
                    "en": f"Your usage looks unusually high — {ov['change_pct']:+.0f}% vs last month. Check for always-on appliances or possible meter issues.",
                    "sq": f"Konsumi yt duket jashtëzakonisht i lartë — {ov['change_pct']:+.0f}% kundrejt muajit të kaluar. Kontrollo pajisjet që rrinë gjithmonë ndezur ose probleme të mundshme me matësin.",
                }[L]
            else:
                reply = {
                    "en": f"Your usage looks normal ({ov['change_pct']:+.0f}% vs last month). Nothing to worry about.",
                    "sq": f"Konsumi yt duket normal ({ov['change_pct']:+.0f}% kundrejt muajit të kaluar). S'ka pse të shqetësohesh.",
                }[L]
        else:
            reply = {
                "en": "I can check whether your usage is normal once your meter is linked.",
                "sq": "Mund të kontrolloj nëse konsumi yt është normal sapo matësi të lidhet.",
            }[L]
    elif s("theft", "steal", "report", "tampering", "vjedhje", "raporto", "manipulim"):
        reply = {
            "en": "To report suspected energy theft, open the Report tab, describe what you saw, add photos as evidence, and submit. You can track the status anytime.",
            "sq": "Për të raportuar një vjedhje të dyshuar, hap skedën Raporto, përshkruaj çfarë pe, shto foto si provë dhe dërgo. Mund ta ndjekësh statusin në çdo kohë.",
        }[L]
    elif s("co2", "carbon", "environment", "green", "mjedis", "karbon"):
        if ov:
            reply = {
                "en": f"Your projected footprint is ~{ov['co2_kg']} kg CO₂ this month.",
                "sq": f"Gjurma jote e parashikuar është ~{ov['co2_kg']} kg CO₂ këtë muaj.",
            }[L]
        else:
            reply = {
                "en": "I can estimate your carbon footprint from your consumption.",
                "sq": "Mund ta vlerësoj gjurmën tënde të karbonit nga konsumi yt.",
            }[L]
    else:
        reply = {
            "en": "I can help with your bill, energy-saving tips, checking if your usage is normal, or reporting theft. What would you like to know?",
            "sq": "Mund të të ndihmoj me faturën, këshilla kursimi, të kontrolloj nëse konsumi është normal, ose me raportimin e vjedhjes. Çfarë do të dish?",
        }[L]

    return {"reply": reply, "suggestions": _SUGGESTIONS[L]}


# --------------------------------------------------------------- neighborhoods
def neighborhoods(state) -> list[dict]:
    """Dynamic Neighborhood Risk Score (0-100) per district combining AI
    anomalies, citizen reports and historical investigation results."""
    agg: dict[str, dict] = {}
    for r in state.engine.results:
        cust = state.customers_by_id[r["id"]]
        d = cust["district"]
        a = agg.setdefault(
            d,
            {"district": d, "lat": 0.0, "lon": 0.0, "n": 0, "risk_sum": 0.0, "high": 0},
        )
        a["n"] += 1
        a["risk_sum"] += r["risk_score"]
        a["lat"] += cust["lat"]
        a["lon"] += cust["lon"]
        if r["risk_score"] >= 55:
            a["high"] += 1

    # Reports per district.
    reports_by_d: dict[str, int] = {}
    for rep in state.reports:
        if rep.get("district"):
            reports_by_d[rep["district"]] = reports_by_d.get(rep["district"], 0) + 1

    # Confirmed investigations per district.
    confirmed_by_d: dict[str, int] = {}
    for insp in state.inspections:
        if insp.get("outcome") == "confirmed" and insp.get("district"):
            confirmed_by_d[insp["district"]] = confirmed_by_d.get(insp["district"], 0) + 1

    out = []
    for d, a in agg.items():
        n = a["n"]
        avg_risk = a["risk_sum"] / n
        high_ratio = a["high"] / n
        reports = reports_by_d.get(d, 0)
        confirmed = confirmed_by_d.get(d, 0)

        # Weighted, amplified 0-100 score so districts span low/medium/high.
        score = (
            2.2 * avg_risk
            + 0.8 * (high_ratio * 100)
            + min(reports * 12, 30)
            + min(confirmed * 18, 30)
        )
        score = max(0.0, min(100.0, score))
        level = "high" if score >= 60 else "medium" if score >= 40 else "low"
        out.append(
            {
                "district": d,
                "lat": round(a["lat"] / n, 5),
                "lon": round(a["lon"] / n, 5),
                "customers": n,
                "score": round(score, 1),
                "level": level,
                "factors": {
                    "avg_ai_risk": round(avg_risk, 1),
                    "high_risk_ratio": round(high_ratio, 3),
                    "citizen_reports": reports,
                    "confirmed_cases": confirmed,
                },
            }
        )
    out.sort(key=lambda x: x["score"], reverse=True)
    return out
