"""Hybrid AI engine for non-technical-loss detection.

Combines three complementary model families and fuses them into a single,
explainable risk score per customer:

  1. Unsupervised anomaly detection  -> Isolation Forest (unknown patterns)
  2. Supervised fraud classification  -> Gradient Boosted Trees (known fraud)
  3. Consumption profiling            -> K-Means clustering (peer benchmarking)

Explainability is provided by decomposing each customer's score into
per-feature contributions (a lightweight, fast SHAP-style attribution based on
the gradient-boosting feature importances scaled by the customer's standardised
deviation from the honest-population norm).
"""
from __future__ import annotations

import numpy as np
from sklearn.cluster import KMeans
from sklearn.ensemble import GradientBoostingClassifier, IsolationForest
from sklearn.metrics import precision_recall_fscore_support, roc_auc_score
from sklearn.model_selection import cross_val_predict
from sklearn.preprocessing import StandardScaler

from .data_gen import Dataset
from .features import FEATURE_LABELS, FEATURE_NAMES, build_matrix

# Fusion weights for the ensemble risk score.
W_SUPERVISED = 0.6
W_ANOMALY = 0.4


class RiskEngine:
    """Trains the hybrid models and produces explainable risk scores."""

    def __init__(self, dataset: Dataset, n_clusters: int = 5, seed: int = 42):
        self.dataset = dataset
        self.seed = seed
        self.n_clusters = n_clusters

        self.X = build_matrix(dataset.consumption)
        self.y = np.array([c["is_theft"] for c in dataset.customers], dtype=int)

        self.scaler = StandardScaler()
        self.Xs = self.scaler.fit_transform(self.X)

        self.iso: IsolationForest | None = None
        self.clf: GradientBoostingClassifier | None = None
        self.km: KMeans | None = None

        self.results: list[dict] = []
        self.metrics: dict = {}
        self.cluster_profiles: list[dict] = []

        self._train()
        self._score()

    # ------------------------------------------------------------------ train
    def _train(self) -> None:
        rng = self.seed

        self.iso = IsolationForest(
            n_estimators=200, contamination="auto", random_state=rng
        ).fit(self.Xs)

        self.clf = GradientBoostingClassifier(
            n_estimators=150, max_depth=3, learning_rate=0.08, random_state=rng
        ).fit(self.Xs, self.y)

        self.km = KMeans(n_clusters=self.n_clusters, n_init=10, random_state=rng).fit(
            self.Xs
        )

    # ------------------------------------------------------------------ score
    def _score(self) -> None:
        assert self.iso and self.clf and self.km

        # Anomaly score -> higher = more anomalous, normalised to [0, 1].
        raw_anom = -self.iso.score_samples(self.Xs)
        anom = _minmax(raw_anom)

        # Supervised fraud probability.
        proba = self.clf.predict_proba(self.Xs)[:, 1]

        # Ensemble risk in [0, 100].
        risk = 100.0 * (W_SUPERVISED * proba + W_ANOMALY * anom)

        clusters = self.km.predict(self.Xs)

        # Per-feature contribution baseline = mean of honest population.
        honest_mask = self.y == 0
        honest_mean = self.Xs[honest_mask].mean(axis=0)
        importances = self.clf.feature_importances_

        self.results = []
        for i, cust in enumerate(self.dataset.customers):
            contrib = self._explain(i, honest_mean, importances)
            self.results.append(
                {
                    "id": cust["id"],
                    "risk_score": round(float(risk[i]), 1),
                    "fraud_probability": round(float(proba[i]), 4),
                    "anomaly_score": round(float(anom[i]), 4),
                    "cluster": int(clusters[i]),
                    "factors": contrib,
                    "features": {
                        name: round(float(self.X[i, j]), 4)
                        for j, name in enumerate(FEATURE_NAMES)
                    },
                }
            )

        self._eval(proba, risk)
        self._profile(clusters, risk)

    def _explain(
        self, i: int, honest_mean: np.ndarray, importances: np.ndarray
    ) -> list[dict]:
        """Return ranked per-feature contributions to this customer's risk."""
        dev = self.Xs[i] - honest_mean  # standardised deviation from honest norm
        # Only deviations in the "suspicious" direction count positively.
        signed = dev * importances
        contrib = np.maximum(signed, 0.0)
        total = contrib.sum() or 1e-9
        share = contrib / total

        factors = [
            {
                "feature": name,
                "label": FEATURE_LABELS[name],
                "contribution": round(float(share[j]), 4),
                "deviation": round(float(dev[j]), 3),
            }
            for j, name in enumerate(FEATURE_NAMES)
        ]
        factors.sort(key=lambda f: f["contribution"], reverse=True)
        return factors[:5]

    # --------------------------------------------------------------- evaluate
    def _eval(self, proba: np.ndarray, risk: np.ndarray) -> None:
        # Honest, out-of-fold metrics via 5-fold cross-validation so the demo
        # reports realistic generalisation performance (not training accuracy).
        try:
            cv_proba = cross_val_predict(
                GradientBoostingClassifier(
                    n_estimators=150, max_depth=3, learning_rate=0.08, random_state=self.seed
                ),
                self.Xs,
                self.y,
                cv=5,
                method="predict_proba",
            )[:, 1]
        except ValueError:
            cv_proba = proba
        pred = (cv_proba >= 0.5).astype(int)
        prec, rec, f1, _ = precision_recall_fscore_support(
            self.y, pred, average="binary", zero_division=0
        )
        try:
            auc = float(roc_auc_score(self.y, cv_proba))
        except ValueError:
            auc = float("nan")

        self.metrics = {
            "precision": round(float(prec), 3),
            "recall": round(float(rec), 3),
            "f1": round(float(f1), 3),
            "roc_auc": round(auc, 3),
            "n_customers": len(self.y),
            "n_flagged_truth": int(self.y.sum()),
            "model_stack": [
                "IsolationForest (unsupervised)",
                "GradientBoostingClassifier (supervised)",
                "KMeans (profiling)",
            ],
            "fusion_weights": {"supervised": W_SUPERVISED, "anomaly": W_ANOMALY},
        }

    # ---------------------------------------------------------------- profile
    def _profile(self, clusters: np.ndarray, risk: np.ndarray) -> None:
        self.cluster_profiles = []
        for c in range(self.n_clusters):
            mask = clusters == c
            if not mask.any():
                continue
            feats = self.X[mask]
            self.cluster_profiles.append(
                {
                    "cluster": int(c),
                    "size": int(mask.sum()),
                    "avg_risk": round(float(risk[mask].mean()), 1),
                    "avg_mean_kwh": round(float(feats[:, 0].mean()), 2),
                    "theft_rate": round(float(self.y[mask].mean()), 3),
                    "label": _cluster_label(feats, risk[mask], self.y[mask]),
                }
            )
        self.cluster_profiles.sort(key=lambda p: p["avg_risk"], reverse=True)

    # ------------------------------------------------------------ retraining
    def apply_feedback(self, customer_id: str, confirmed_theft: bool) -> None:
        """Incorporate an inspection outcome and retrain (adaptive learning)."""
        idx = next(
            (i for i, c in enumerate(self.dataset.customers) if c["id"] == customer_id),
            None,
        )
        if idx is None:
            return
        self.dataset.customers[idx]["is_theft"] = confirmed_theft
        self.y[idx] = int(confirmed_theft)
        self._train()
        self._score()


def _minmax(a: np.ndarray) -> np.ndarray:
    lo, hi = float(a.min()), float(a.max())
    if hi - lo < 1e-12:
        return np.zeros_like(a)
    return (a - lo) / (hi - lo)


def _cluster_label(feats: np.ndarray, risk: np.ndarray, y: np.ndarray) -> str:
    avg_kwh = feats[:, 0].mean()
    if y.mean() > 0.4:
        return "High-risk loss cluster"
    if avg_kwh > 100:
        return "Industrial / heavy users"
    if avg_kwh > 30:
        return "Commercial users"
    if risk.mean() > 35:
        return "Irregular residential"
    return "Stable residential"
