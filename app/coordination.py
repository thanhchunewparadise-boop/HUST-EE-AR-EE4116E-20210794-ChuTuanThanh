"""Time-current overlays, exact fault checks and the validated Tab 7 handoff."""
import hashlib
import json
import math

import numpy as np

from .protection import decision, race
from .settings import Study
from .short_circuit import calculate

FAULTS = ("3P", "2P", "1P-G")


def timing(study, amps, earth):
    """In the single-source model a 1P-G fault has |3I0| = |Iphase|."""
    residual = amps if earth else 0.
    ar, g = study.recloser, study.margins
    return {
        "relay": race(study.relay, amps, residual, g.breaker_open_s),
        "fast": race(ar.fast, amps, residual, g.fast_open_s, ar.logic.actions),
        "slow": race(ar.slow, amps, residual, g.slow_open_s, ar.logic.actions),
    }


def curves(study, earth, max_fault):
    """Sample the operating envelopes. Include both sides of pickup steps."""
    stages = [s for group in (study.relay, study.recloser.fast, study.recloser.slow)
              for key, s in group.elements().items()
              if s.enabled and (earth or key.endswith("P"))]
    low = min([10.] + [s.pickup_a for s in stages])
    high = max([1e4, max_fault * 1.15] + [s.pickup_a*1.2 for s in stages])
    lower = 10. ** math.floor(math.log10(low))
    upper = 10. ** math.ceil(math.log10(high))
    samples = set(np.geomspace(lower, upper, 301).tolist())
    for stage in stages:
        samples.update([stage.pickup_a, stage.pickup_a*(1+1e-8),
                        stage.pickup_a*1.0001, stage.pickup_a*1.001,
                        stage.pickup_a*1.005, stage.pickup_a*1.01])
    paths = {name: [] for name in ("fast", "slow", "relay")}
    for amps in sorted(samples):
        times = timing(study, amps, earth)
        for name in paths:
            t = times[name]["clear" if name == "fast" else "op"]
            if t is not None:
                paths[name].append([float(f"{amps:.14g}"), float(f"{t:.10g}")])
    return paths


def comparisons(study, point, results, melt, clear):
    """Evaluate differences at the exact current, independent of plot sampling."""
    margins = study.margins
    checks = []
    fast, slow, relay = [results[k] for k in ("fast", "slow", "relay")]
    gap = margins.min_gap_s
    seq = study.recloser.sequence
    active = seq.speeds[:seq.shots]

    def compare(label, later, earlier, target, formula, outside=False):
        value = None if later is None or earlier is None else later-earlier
        if value is None:
            state = "No data" if outside else "No pickup"
        else:
            state = "Pass" if value + 1e-12 >= target else "Fail"
        checks.append(dict(label=label, value=value, limit=target,
                           status=state, formula=formula))

    fused = "fuse" in point
    if point["ar_sees"]:
        if "fast" in active:
            if fused:
                weighted = None if fast["clear"] is None else margins.fast_factor*fast["clear"]
                compare("Fast reserve", melt, weighted, 0,
                        "Minimum melt − k × fast clearing", melt is None)
            compare("Fast AR → relay", relay["op"], fast["clear"], gap,
                    "Relay trip − fast clearing")
        if "slow" in active:
            if fused:
                compare("Fuse → slow AR", slow["op"], clear, gap,
                        "Slow trip − total fuse clearing", clear is None)
            compare("Slow AR → relay", relay["op"], slow["clear"], gap,
                    "Relay trip − slow clearing")
    elif fused:
        compare("Fuse → relay", relay["op"], clear, gap,
                "Relay trip − total fuse clearing", clear is None)
    return checks


def fault_case(study, point, fault):
    amps = point["amps"][fault]
    ar = study.recloser
    item = dict(amps=amps, melt=None, clear=None, checks=[], times=None, steps=[])
    if amps is None:
        return {**item, "status": "No path"}
    earth = fault == "1P-G"
    times = timing(study, amps, earth)
    if "tcc" in point:
        item["melt"], item["clear"] = point["tcc"]["at_fault_s"][fault]
    if point["ar_sees"]:
        for shot in ar.sequence.plan():
            winner = times[shot["speed"]]["element"]
            outcome = decision(ar, winner, shot["shot"], amps, amps if earth else 0.)
            item["steps"].append({**shot, **outcome})
            if outcome["delay_s"] is None:
                break
    # No device operating times are assigned on a path it cannot see.
    item["times"] = {key: value if point["relay_sees" if key == "relay" else "ar_sees"]
                     else None for key, value in times.items()}
    checks = comparisons(study, point, times, item["melt"], item["clear"])
    item["checks"] = checks
    statuses = {c["status"] for c in checks}
    item["status"] = next((s for s in ["Fail", "No pickup", "No data", "Pass"]
                           if s in statuses), "Relay only" if times["relay"]["op"] is not None
                           else "No pickup")
    return item


def digest(study):
    canonical = json.dumps(study.export(), sort_keys=True, separators=(",", ":"),
                           allow_nan=False).encode()
    return hashlib.sha256(canonical).hexdigest()[:12].upper()


def analyse(study: Study):
    net = calculate(study.network)
    points = net["points"]
    # N0 is before the breaker. A head recloser has a distinct outgoing test point.
    if study.network.ar_node == 0:
        points = [dict(points[0], id="N0+", ar_sees=True, relay_sees=True)] + points[1:]
    else:
        points = points[1:]  # The bus fault cannot be seen by any feeder element.
    ar_id = "N0+" if study.network.ar_node == 0 else f"N{study.network.ar_node}"
    max_fault = max(i for p in points for i in p["amps"].values() if i is not None)
    data = []
    for point in points:
        data.append(dict(id=point["id"], ar=point["ar_sees"], km=point["km"],
                         node=point["node"], fuse=point.get("fuse"), tcc=point.get("tcc"),
                         cases={k: fault_case(study, point, k) for k in FAULTS}))
    return dict(id=digest(study), ar_id=ar_id, points=data, warnings=net["warnings"],
                curves={"phase": curves(study, False, max_fault),
                        "earth": curves(study, True, max_fault)})


def handoff(study: Study):
    """Portable independent snapshot. There is no shared mutable server state."""
    network = calculate(study.network)
    return dict(id=digest(study), settings=study.export(),
                plan=study.recloser.sequence.plan(),
                feeder=dict(km=network["length_km"], kva=network["total_kva"],
                            nodes=len(study.network.segments)+1, loads=len(study.network.loads)))

