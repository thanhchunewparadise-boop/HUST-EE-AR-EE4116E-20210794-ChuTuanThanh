"""Fuse data for Tabs 3 and 6. Currents in primary amperes, times in seconds."""
import json
from pathlib import Path

import numpy as np

from .network import Load

LINKS = json.loads(Path(__file__).with_name("links.json").read_text(encoding="utf-8"))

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
        lines = [[[p.current_a, getattr(p, attr)] for p in load.curve]
                 for attr in ("min_melt_s", "total_clear_s")]
        source = "Imported CSV"
    else:
        lines = LINKS[load.fuse]
        source = "S&C Positrol · " + ("165-6 / 165-6-2" if load.fuse.endswith("K")
                                      else "170-6 / 170-6-2")
    return {
        "custom": bool(load.curve), "source": source,
        "band": [[time, a, b] for time, (a, b) in zip([300, 10, .1], MELT[load.fuse])],
        "labels": ["Minimum melting", "Total clearing"], "lines": lines,
        "at_fault_s": {key: [interpolate(line, i) for line in lines]
                       for key, i in currents.items()},
    }
