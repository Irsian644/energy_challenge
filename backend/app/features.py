"""Feature engineering for consumption time-series.

Turns a raw daily-kWh vector into a fixed-length feature vector that captures
the behavioural fingerprints that distinguish honest customers from tampering,
bypass and illegal-connection patterns.
"""
from __future__ import annotations

import numpy as np

# Human-readable feature names (order matters: must match build_features).
FEATURE_NAMES = [
    "mean_kwh",
    "std_kwh",
    "cv",                 # coefficient of variation
    "recent_drop_ratio",  # recent mean vs baseline mean
    "zero_day_frac",      # fraction of near-zero days
    "low_day_frac",       # fraction of days far below own median
    "trend_slope",        # normalised linear trend
    "max_drop_step",      # largest single-step relative drop
    "spikiness",          # share of abnormally high days
    "autocorr_break",     # loss of weekly regularity recently
]

# Friendly labels for the dashboard explainability panel.
FEATURE_LABELS = {
    "mean_kwh": "Average consumption",
    "std_kwh": "Consumption volatility",
    "cv": "Relative variability",
    "recent_drop_ratio": "Recent vs. historical drop",
    "zero_day_frac": "Near-zero reading days",
    "low_day_frac": "Abnormally low days",
    "trend_slope": "Downward trend",
    "max_drop_step": "Sudden drop event",
    "spikiness": "Irregular spikes",
    "autocorr_break": "Lost weekly rhythm",
}


def _safe_div(a: float, b: float) -> float:
    return float(a / b) if b else 0.0


def build_features(series: np.ndarray) -> np.ndarray:
    """Compute the feature vector for a single consumption series."""
    s = np.asarray(series, dtype=float)
    n = len(s)
    mean = float(s.mean())
    std = float(s.std())
    median = float(np.median(s)) or 1e-6

    baseline = s[: n // 2]
    recent = s[n // 2:]
    base_mean = float(baseline.mean()) or 1e-6
    recent_mean = float(recent.mean())

    # Fraction of near-zero days (relative to the customer's own median).
    zero_day_frac = float(np.mean(s < 0.05 * median))
    low_day_frac = float(np.mean(s < 0.35 * median))

    # Normalised linear trend slope.
    x = np.arange(n)
    if std > 0:
        slope = float(np.polyfit(x, s, 1)[0])
        trend_slope = _safe_div(slope * n, mean)  # total change over window / mean
    else:
        trend_slope = 0.0

    # Largest single-step relative drop.
    diffs = np.diff(s)
    max_drop_step = _safe_div(float(-diffs.min()) if len(diffs) else 0.0, median)

    # Spikiness: share of days above 2x median.
    spikiness = float(np.mean(s > 2.0 * median))

    # Weekly autocorrelation break: compare lag-7 autocorr early vs late.
    autocorr_break = _weekly_break(s)

    recent_drop_ratio = 1.0 - _safe_div(recent_mean, base_mean)  # >0 means dropped

    return np.array(
        [
            mean,
            std,
            _safe_div(std, mean),
            max(0.0, recent_drop_ratio),
            zero_day_frac,
            low_day_frac,
            max(0.0, -trend_slope),  # only downward trend is suspicious
            max(0.0, max_drop_step),
            spikiness,
            autocorr_break,
        ],
        dtype=float,
    )


def _weekly_break(s: np.ndarray) -> float:
    if len(s) < 28:
        return 0.0

    def lag7(arr: np.ndarray) -> float:
        a, b = arr[:-7], arr[7:]
        if a.std() == 0 or b.std() == 0:
            return 0.0
        return float(np.corrcoef(a, b)[0, 1])

    half = len(s) // 2
    early = lag7(s[:half])
    late = lag7(s[half:])
    return max(0.0, early - late)  # regularity lost in the recent half


def build_matrix(consumption: list[np.ndarray]) -> np.ndarray:
    """Stack feature vectors for the whole population."""
    return np.vstack([build_features(c) for c in consumption])
