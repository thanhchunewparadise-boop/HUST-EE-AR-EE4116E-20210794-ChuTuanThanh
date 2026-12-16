"""Small, reproducible examples for Tab 1. All times are in seconds.

These curves explain the grading problem. They do not describe a production
fuse, relay or protection group. No hardware is connected to this program.
"""
from itertools import product

# The first two examples of protection trips are fast. Trips 3 and 4 are slow.
DEAD = (0.5, 5.0, 15.0)
RECLAIM = 30.0
MIN_GAP = 0.2
FAST_FACTOR = 1.35  # Illustrative 2-fast example from Eaton TD132010EN.
IEC = {"SI": (0.14, 0.02), "VI": (13.5, 1.0), "EI": (80.0, 2.0)}


def inverse_time(current, pickup, tms, curve="VI"):
    """IEC operating time. None denotes no operation at or below pickup."""
    if pickup <= 0 or tms <= 0 or current < 0:
        raise ValueError("Check the primary current, pickup and time multiplier.")
    k, alpha = IEC[curve]
    if current <= pickup:
        return None
    return tms * k / ((current / pickup) ** alpha - 1)


def operating_times(current):
    """One timing coordinate for each device assuming it sees this current."""
    slow = inverse_time(current, 100, 0.35)
    relay = inverse_time(current, 125, 0.56)
    if slow is None or relay is None:
        raise ValueError("The example curve domain is above both pickups.")
    melt = 0.25 * (800 / current) ** 1.7
    return {
        "i": current, "melt": melt, "clear": 1.45 * melt + 0.010,
        "fast": 0.045 + 0.035,    # Definite-time element + mechanical clearing
        "slow": slow, "relay": relay,
    }


def compare(current, dg=0):
    """Two-stage selectivity. DG enters downstream of the AR and upstream of FCO.

    The demonstration uses in-phase contributions. The upstream devices see
    the source contribution only. DG disconnection dynamics are outside Tab 1.
    """
    ar = operating_times(current)
    fuse = operating_times(current + dg)
    saving = fuse["melt"] - FAST_FACTOR * ar["fast"]
    branch = ar["slow"] - fuse["clear"]
    backup = ar["relay"] - (ar["slow"] + 0.040)
    return {
        "fuse": {key: fuse[key] for key in ("i", "melt", "clear")},
        "saving": saving, "branch": branch, "backup": backup,
        "gaps": [
            ["Fast reserve", saving, 0, saving >= 0],
            ["FCO → slow AR", branch, MIN_GAP, branch >= MIN_GAP],
            ["AR → relay", backup, MIN_GAP, backup >= MIN_GAP],
        ],
    }


def sequence(shots, fault):
    """Return a chronological contact trace. The temporary fault clears while open."""
    if shots not in range(1, 5) or fault not in ("temporary", "permanent", "returning"):
        raise ValueError("Choose a supported fault and 1 to 4 shots.")
    events = []
    t = 0.0

    def add(name, contact, detail, count):
        events.append(dict(t=round(t, 3), name=name, contact=contact, detail=detail, count=count))

    add("Fault detected", "closed", "The phase element picks up. The first fast timer starts.", 0)
    for n in range(1, shots + 1):
        speed = "Fast" if n <= 2 else "Slow"
        # Contact clear times at the 800 A example current.
        t += 0.080 if n <= 2 else operating_times(800)["slow"] + 0.040
        if n == shots:
            add(f"Trip {n} · {speed}", "lockout",
                "The trip limit has been reached. The contacts stay open. No automatic close follows.", n)
            break
        wait = DEAD[n - 1]
        add(f"Trip {n} · {speed}", "open",
            f"Current is interrupted. Dead time {n} lasts {wait:g} s before the next close.", n)
        t += wait
        if fault == "permanent":
            add(f"Reclose {n}", "closed", "The fault persists. Protection picks up again, so the reclaim timer cannot run.", n)
            continue
        add(f"Reclose {n}", "closed", "The fault cleared during dead time. The healthy closed interval starts.", n)
        if fault == "returning" and n == 1:
            t += 10.0
            add("Fault returns", "closed", "Only 10 of 30 healthy seconds elapsed. Reset is cancelled. The next trip is shot 2.", n)
            continue
        t += RECLAIM
        add("Sequence reset", "restored", "The feeder stayed healthy for 30 s. The counter returns to zero and the next fault starts at shot 1.", 0)
        break
    return events


def decide(origin, ar_off, tag, high, final, blocked):
    """Resolve one post-open example. Each outcome contains the decision step.

    HCL is a prequalified phase or neutral flag, not a separate trip element.
    'blocked' is a generic close interlock, sampled before a close is issued.
    """
    if origin in ("manual", "scada"):
        return [0, "Open by command", "An operator opening does not initiate an automatic cycle."]
    if tag:
        return [1, "Closing blocked", "Hot Line Tag inhibits local, remote and automatic closing. It does not prevent the trip."]
    if ar_off:
        return [1, "AR disabled", "The trip still opens the contacts. Automatic reclosing is disabled."]
    if origin == "sef_lock":
        return [2, "Trip to lockout", "In this example SEF is mapped directly to lockout. No dead-time timer starts."]
    if high:
        return [3, "High current lockout", "The applicable HCL current and active-trip checks are both satisfied at the trip."]
    if final:
        return [3, "Trip limit reached", "This was the last allowed shot. The sequence ends in lockout."]
    if blocked:
        return [4, "Close inhibited", "The permissive is absent at the close check. No closing command is issued in this example."]
    return [5, "Reclose permitted", "After dead time the controller can issue a close. Recheck for a fault after contact closure."]


def lesson_data():
    """One JSON payload for both FastAPI and the portable HTML lesson."""
    traces = {f"{fault}-{n}": sequence(n, fault)
              for fault in ("temporary", "permanent", "returning") for n in range(1, 5)}
    choices = {}
    for origin in ("phase", "earth", "sef_lock", "sef_ar", "manual", "scada"):
        for flags in product((0, 1), repeat=5):
            choices[origin + "".join(map(str, flags))] = decide(origin, *flags)

    # Both the slider and the DG offset land on the 20 A sampling grid.
    curves = [operating_times(i) for i in range(160, 4001, 20)]
    readings = [{str(dg): compare(i, dg) for dg in (0, 600)} for i in range(160, 3201, 20)]
    return dict(traces=traces, choices=choices, curves=curves, readings=readings,
                minGap=MIN_GAP, fastFactor=FAST_FACTOR)
