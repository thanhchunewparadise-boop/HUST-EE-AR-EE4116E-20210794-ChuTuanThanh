"""Classroom fuse-link reference bands or user-supplied complete TCCs."""
import numpy as np

from .network import Load

# Lower / upper current limits at 300 s, 10 s and 0.1 s (primary A).
# IEC TS 60871-3:2015, Tables 1-2, reproducing ANSI C37.42-1989.
# Both limits concern melting. Neither is a total-clearing characteristic.
MELT = {
    "10K": [(19.5, 23.4), (22.5, 34), (128, 154)],
    "15K": [(31, 37.2), (37, 55), (215, 258)],
    "25K": [(50, 60), (60, 90), (350, 420)],
    "40K": [(80, 96), (98, 148), (565, 680)],
    "65K": [(128, 153), (159, 237), (918, 1100)],
    "100K": [(200, 240), (258, 388), (1520, 1820)],
    "10T": [(19.5, 23.4), (26.5, 40), (224, 269)],
    "15T": [(31, 37.2), (44.5, 67), (388, 466)],
    "25T": [(50, 60), (73.5, 109), (635, 762)],
    "40T": [(80, 96), (120, 178), (1040, 1240)],
    "65T": [(128, 153), (195, 291), (1650, 1975)],
    "100T": [(200, 240), (319, 475), (2620, 3150)],
}


def interpolate(points, current):
    """Interpolate time in log-log coordinates inside the given domain only."""
    if current is None or current < points[0][0] or current > points[-1][0]:
        return None
    amps, seconds = np.asarray(points, dtype=float).T
    return float(np.exp(np.interp(np.log(current), np.log(amps), np.log(seconds))))


def characteristic(load: Load, currents: dict) -> dict:
    if load.curve:
        first = [[p.current_a, p.min_melt_s] for p in load.curve]
        second = [[p.current_a, p.total_clear_s] for p in load.curve]
        labels = ["Minimum melting", "Total clearing"]
    else:
        limits = MELT[load.fuse]
        first = [[a, t] for (a, _), t in zip(limits, [300, 10, 0.1])]
        second = [[b, t] for (_, b), t in zip(limits, [300, 10, 0.1])]
        labels = ["Lower current limit", "Upper current limit"]
    return {
        "custom": bool(load.curve), "labels": labels, "lines": [first, second],
        "at_fault_s": {key: [interpolate(first, i), interpolate(second, i)]
                       for key, i in currents.items()},
    }
