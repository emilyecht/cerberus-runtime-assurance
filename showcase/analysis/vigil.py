"""Passive offline monitor. Inputs are measured channels only, in sample order."""
from statistics import NormalDist
import numpy as np


def correlation(x, y, window):
    """Trailing Pearson correlation. Reject gaps and constant channels."""
    valid = np.isfinite(x) & np.isfinite(y)
    x, y = np.where(valid, x, 0.), np.where(valid, y, 0.)

    def total(values):
        s = np.cumsum(np.r_[0., values])
        return s[window:] - s[:-window]

    a, b = total(x), total(y)
    vx = total(x*x) - a*a/window
    vy = total(y*y) - b*b/window
    usable = (total(valid) == window) & (vx > 1e-10) & (vy > 1e-10)
    result = np.full(len(x), np.nan)
    denom = np.sqrt(np.maximum(vx, 0) * np.maximum(vy, 0))
    np.divide(total(x*y) - a*b/window, denom, out=result[window-1:], where=usable)
    return np.clip(result, -1, 1)


def monitor(environment, left, right, commissioning=500, window=120, alpha=.05):
    env, x, y = map(lambda v: np.asarray(v, dtype=float), (environment, left, right))
    if env.ndim != 1 or env.shape != x.shape or x.shape != y.shape:
        raise ValueError("Expected three aligned vectors")
    if not 3 < window <= commissioning <= len(env) or not 0 < alpha < .5:
        raise ValueError("Invalid monitoring configuration")
    design = np.column_stack((np.ones(len(env)), env))
    channels = np.column_stack((x, y))
    raw = correlation(x, y, window)
    unknown = np.full(len(env), np.nan)
    if not np.isfinite(np.column_stack((env, channels))[:commissioning]).all():
        return raw, unknown, unknown
    beta, _, rank, _ = np.linalg.lstsq(design[:commissioning], channels[:commissioning], rcond=None)
    if rank < 2:
        return raw, unknown, unknown
    with np.errstate(invalid="ignore"):
        residual = channels - design @ beta
    r = correlation(residual[:, 0], residual[:, 1], window)
    z = NormalDist().inv_cdf(1-alpha)
    upper = np.tanh(np.arctanh(np.minimum(np.abs(r), .999999)) + z/np.sqrt(window-3))
    r[:commissioning] = upper[:commissioning] = np.nan
    return raw, r, upper


def confirmation(values, threshold, persistence=10):
    """First actionable sample. A gap breaks the streak."""
    if persistence < 1 or not np.isfinite(threshold):
        raise ValueError("Invalid alarm configuration")
    if len(values) < persistence:
        return None
    above = np.isfinite(values) & (values > threshold)
    streaks = np.convolve(above.astype(int), np.ones(persistence, dtype=int), mode="valid")
    hits = np.flatnonzero(streaks == persistence)
    return int(hits[0] + persistence - 1) if hits.size else None
