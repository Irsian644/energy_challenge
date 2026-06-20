"""In-memory application state for the VoltGuard AI prototype.

Holds the generated dataset, the trained risk engine, derived alerts and the
mutable inspection workflow. For a hackathon prototype this avoids a database
while still exposing a realistic, stateful API surface.
"""
from __future__ import annotations

import hashlib
import itertools
import secrets
import threading
from datetime import datetime, timezone

from .data_gen import generate_dataset
from .engine import RiskEngine

# Risk bands used across the API and UI.
RISK_BANDS = [
    ("critical", 75, 101),
    ("high", 55, 75),
    ("medium", 35, 55),
    ("low", 0, 35),
]


def band_for(score: float) -> str:
    for name, lo, hi in RISK_BANDS:
        if lo <= score < hi:
            return name
    return "low"


class AppState:
    def __init__(self, n_customers: int = 600, n_days: int = 180, seed: int = 42):
        self._lock = threading.RLock()
        self.dataset = generate_dataset(
            n_customers=n_customers, n_days=n_days, seed=seed
        )
        self.engine = RiskEngine(self.dataset, seed=seed)

        self.data_source = {
            "mode": "synthetic",
            "label": "Synthetic smart-meter dataset",
            "description": (
                "Deterministic simulated population (Albanian districts). "
                "Risk scores computed by IsolationForest + GradientBoosting on real series."
            ),
            "dataset": "internal_generator",
            "production_ready": False,
        }

        self.customers_by_id = {c["id"]: c for c in self.dataset.customers}
        self.result_by_id = {r["id"]: r for r in self.engine.results}
        self.series_by_id = {
            c["id"]: self.dataset.consumption[i]
            for i, c in enumerate(self.dataset.customers)
        }

        self.inspections: list[dict] = []
        self._insp_counter = itertools.count(1)
        self.alerts: list[dict] = []
        self._build_alerts()

        # Citizen-submitted theft reports.
        self.reports: list[dict] = []
        self._report_counter = itertools.count(1)
        self._seed_reports()

        # A default "logged-in" citizen for the citizen mobile app: pick a
        # stable low/medium-risk residential customer.
        self.default_citizen_id = self._pick_default_citizen()

        # Auth: in-memory users + active sessions (prototype only).
        self.users: dict[str, dict] = {}
        self.sessions: dict[str, str] = {}  # token -> email
        self._citizen_pool = self._build_citizen_pool()
        self._seed_users()

    def _pick_default_citizen(self) -> str:
        for c in self.dataset.customers:
            if c["segment"] == "residential" and not c["is_theft"]:
                return c["id"]
        return self.dataset.customers[0]["id"]

    def _seed_reports(self) -> None:
        """Pre-populate a few citizen reports so the admin views are not empty."""
        from .report_media import seed_demo_png

        samples = [
            ("Meter tampering suspected at neighbour", "tampering", "investigating"),
            ("Illegal wire connection on the pole", "illegal_connection", "new"),
            ("Meter running backwards", "meter_fault", "resolved"),
        ]
        ranked = sorted(self.engine.results, key=lambda r: r["risk_score"], reverse=True)
        for i, (desc, kind, status) in enumerate(samples):
            r = ranked[i * 3]
            cust = self.customers_by_id[r["id"]]
            rep_id = f"REP-{next(self._report_counter):04d}"
            media: list[str] = []
            if i == 1:
                demo_url = seed_demo_png(rep_id)
                if demo_url:
                    media = [demo_url]
            self.reports.append(
                {
                    "id": rep_id,
                    "reporter": "Anonymous citizen",
                    "type": kind,
                    "description": desc,
                    "customer_id": r["id"],
                    "district": cust["district"],
                    "lat": cust["lat"] + 0.002,
                    "lon": cust["lon"] + 0.002,
                    "media": media,
                    "status": status,
                    "assigned_to": None,
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "updated_at": datetime.now(timezone.utc).isoformat(),
                }
            )

    # ----------------------------------------------------------------- reports
    def create_report(self, payload: dict) -> dict:
        from .report_media import persist_report_media

        with self._lock:
            cust = self.customers_by_id.get(payload.get("customer_id"))
            rep_id = f"REP-{next(self._report_counter):04d}"
            media_urls = persist_report_media(rep_id, payload.get("media") or [])
            rep = {
                "id": rep_id,
                "reporter": payload.get("reporter", "Anonymous citizen"),
                "type": payload.get("type", "other"),
                "description": payload.get("description", ""),
                "customer_id": payload.get("customer_id"),
                "district": cust["district"] if cust else payload.get("district"),
                "lat": payload.get("lat"),
                "lon": payload.get("lon"),
                "media": media_urls,
                "status": "new",
                "assigned_to": None,
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            self.reports.append(rep)
            return rep

    # -------------------------------------------------------------------- auth
    def _build_citizen_pool(self) -> "itertools.cycle":
        pool = [
            c["id"]
            for c in self.dataset.customers
            if c["segment"] == "residential"
        ]
        return itertools.cycle(pool or [self.default_citizen_id])

    @staticmethod
    def _hash(password: str, salt: str) -> str:
        return hashlib.sha256((salt + password).encode()).hexdigest()

    def _seed_users(self) -> None:
        """Two demo accounts so the app can be tried instantly."""
        self._register("Citizen Demo", "citizen@voltguard.al", "demo1234", "citizen")
        self._register("Inspector Demo", "inspector@voltguard.al", "demo1234", "inspector")
        self._register("Distribution Operator", "operator@voltguard.al", "demo1234", "operator")
        self._register("Field Team Lead", "field@voltguard.al", "demo1234", "field_team")

    def _register(self, name: str, email: str, password: str, role: str) -> dict:
        email = email.strip().lower()
        salt = secrets.token_hex(8)
        customer_id = next(self._citizen_pool) if role == "citizen" else None
        user = {
            "name": name.strip() or "User",
            "email": email,
            "salt": salt,
            "pw": self._hash(password, salt),
            "role": role if role in ("citizen", "inspector", "operator", "field_team") else "citizen",
            "customer_id": customer_id,
            "created_at": datetime.now(timezone.utc).isoformat(),
        }
        self.users[email] = user
        return user

    @staticmethod
    def _public(user: dict) -> dict:
        return {
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "customer_id": user["customer_id"],
        }

    def signup(self, name: str, email: str, password: str, role: str) -> tuple[dict | None, str]:
        with self._lock:
            email_n = email.strip().lower()
            if not email_n or "@" not in email_n:
                return None, "invalid_email"
            if len(password) < 6:
                return None, "weak_password"
            if email_n in self.users:
                return None, "email_taken"
            user = self._register(name, email_n, password, role)
            token = secrets.token_hex(16)
            self.sessions[token] = email_n
            return {"token": token, "user": self._public(user)}, "ok"

    def login(self, email: str, password: str) -> tuple[dict | None, str]:
        with self._lock:
            email_n = email.strip().lower()
            user = self.users.get(email_n)
            if not user or user["pw"] != self._hash(password, user["salt"]):
                return None, "invalid_credentials"
            token = secrets.token_hex(16)
            self.sessions[token] = email_n
            return {"token": token, "user": self._public(user)}, "ok"

    def user_for_token(self, token: str) -> dict | None:
        email = self.sessions.get(token)
        return self._public(self.users[email]) if email and email in self.users else None

    def logout(self, token: str) -> None:
        self.sessions.pop(token, None)

    def update_report(self, report_id: str, payload: dict) -> dict | None:
        with self._lock:
            rep = next((x for x in self.reports if x["id"] == report_id), None)
            if not rep:
                return None
            for k in ("status", "assigned_to"):
                if payload.get(k) is not None:
                    rep[k] = payload[k]
            rep["updated_at"] = datetime.now(timezone.utc).isoformat()
            return rep

    # ------------------------------------------------------------------ alerts
    def _build_alerts(self) -> None:
        from .analysis import build_explanations

        with self._lock:
            self.alerts = []
            ranked = sorted(
                self.engine.results, key=lambda r: r["risk_score"], reverse=True
            )
            for r in ranked:
                if r["risk_score"] < 35:
                    continue
                cust = self.customers_by_id[r["id"]]
                top = r["factors"][0]["label"] if r["factors"] else "Anomalous usage"
                explanations = build_explanations(self, r["id"])
                self.alerts.append(
                    {
                        "id": f"ALR-{r['id'][-6:]}",
                        "customer_id": r["id"],
                        "customer_name": cust["name"],
                        "district": cust["district"],
                        "segment": cust["segment"],
                        "lat": cust["lat"],
                        "lon": cust["lon"],
                        "risk_score": r["risk_score"],
                        "risk_band": band_for(r["risk_score"]),
                        "primary_factor": top,
                        "explanations": explanations,
                        "factors": r["factors"][:5],
                        "status": "open",
                        "created_at": datetime.now(timezone.utc).isoformat(),
                    }
                )

    # -------------------------------------------------------------- inspections
    def create_inspection(self, payload: dict) -> dict:
        with self._lock:
            cust = self.customers_by_id.get(payload["customer_id"])
            insp = {
                "id": f"INS-{next(self._insp_counter):04d}",
                "customer_id": payload["customer_id"],
                "customer_name": cust["name"] if cust else "Unknown",
                "district": cust["district"] if cust else None,
                "assigned_to": payload.get("assigned_to", "Unassigned"),
                "status": payload.get("status", "scheduled"),
                "scheduled_for": payload.get("scheduled_for"),
                "notes": payload.get("notes", ""),
                "outcome": payload.get("outcome"),  # confirmed | cleared | None
                "photos": list(payload.get("photos") or []),
                "gps_lat": payload.get("gps_lat"),
                "gps_lon": payload.get("gps_lon"),
                "created_at": datetime.now(timezone.utc).isoformat(),
                "updated_at": datetime.now(timezone.utc).isoformat(),
            }
            self.inspections.append(insp)
            return insp

    def update_inspection(self, insp_id: str, payload: dict) -> dict | None:
        with self._lock:
            insp = next((x for x in self.inspections if x["id"] == insp_id), None)
            if not insp:
                return None
            # Normalize extended outcome labels from field apps.
            outcome = payload.get("outcome")
            if outcome == "confirmed_fraud":
                payload = {**payload, "outcome": "confirmed"}
            elif outcome == "false_positive":
                payload = {**payload, "outcome": "cleared"}

            for k in ("status", "notes", "outcome", "assigned_to", "scheduled_for"):
                if k in payload and payload[k] is not None:
                    insp[k] = payload[k]
            if payload.get("photos"):
                insp["photos"].extend(payload["photos"])
            insp["updated_at"] = datetime.now(timezone.utc).isoformat()

            # Feed confirmed/cleared outcomes back into the model.
            if payload.get("outcome") in ("confirmed", "cleared"):
                self.engine.apply_feedback(
                    insp["customer_id"], payload["outcome"] == "confirmed"
                )
                self.result_by_id = {r["id"]: r for r in self.engine.results}
                self._build_alerts()
            return insp

    def reload_dataset(self, dataset, source_meta: dict) -> None:
        """Replace dataset and retrain models — used after CSV upload."""
        with self._lock:
            self.dataset = dataset
            self.data_source = source_meta
            self.engine = RiskEngine(self.dataset, seed=dataset.seed)
            self.customers_by_id = {c["id"]: c for c in self.dataset.customers}
            self.result_by_id = {r["id"]: r for r in self.engine.results}
            self.series_by_id = {
                c["id"]: self.dataset.consumption[i]
                for i, c in enumerate(self.dataset.customers)
            }
            self._build_alerts()


_state: AppState | None = None


def get_state() -> AppState:
    global _state
    if _state is None:
        _state = AppState()
    return _state
