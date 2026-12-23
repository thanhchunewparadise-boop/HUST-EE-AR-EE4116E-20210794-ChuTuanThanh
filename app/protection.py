"""Primary overcurrent timing and post-open logic for the classroom model.

Operating time ends at the trip command. Clearing includes contact opening.
An initiating element is chosen by earliest command, never by pickup order.
"""
import math
from typing import Literal


from .network import Record, Nonnegative
from .settings import Group, Recloser, Shot, Stage
from .theory import IEC


def trip_time(stage: Stage, current: float):
    if not stage.enabled or current <= stage.pickup_a:
        return None
    if stage.curve == "DT":
        return stage.delay_s
    k, a = IEC[stage.curve]
    # expm1 avoids loss of significance near pickup on the SI curve.
    m = (current - stage.pickup_a) / stage.pickup_a
    return stage.tms * k / math.expm1(a * math.log1p(m))


def race(group: Group, phase: float, neutral: float, opening: float, actions=None):
    """All phases compete with residual elements for an A-earth fault.

    Resolve a true tie in favour of a lockout mapping, then in listed order.
    """
    candidates = {}
    for name, stage in group.elements().items():
        current = phase if name.endswith("P") else neutral
        candidates[name] = trip_time(stage, current)
    possible = [k for k in candidates if candidates[k] is not None]
    if not possible:
        return dict(element=None, op=None, clear=None, stages=candidates)
    winner = min(possible, key=lambda k: (candidates[k],
                 0 if actions and actions[k] == "lockout" else 1))
    command = candidates[winner]
    return dict(element=winner, op=command, clear=command+opening, stages=candidates)


def decision(ar: Recloser, origin: str | None, shot: int, phase: float, neutral: float):
    """Assess one opening. Reclose permissives are sampled for this check only."""
    logic, sequence = ar.logic, ar.sequence

    def result(status, reason, wait=None):
        return dict(state=status, reason=reason, delay_s=wait, origin=origin)

    if origin in ("manual", "scada"):
        latch = logic.manual_lock if origin == "manual" else logic.scada_lock
        return result("Lockout" if latch else "Held open",
                      "An operator opening never initiates autoreclosing.")
    if origin is None:
        return result("No trip", "No enabled element picked up for this shot.")
    if logic.hot_line_tag:
        return result("Close blocked", "Hot Line Tag inhibits closing after the trip.")
    if not logic.enabled:
        return result("Held open", "Automatic reclosing is switched off.")
    if logic.actions[origin] == "lockout":
        return result("Lockout", f"{origin} is assigned to trip to lockout.")
    for channel, value, label in [(logic.phase, phase, "Phase"),
                                  (logic.neutral, neutral, "Neutral")]:
        if channel.enabled and shot >= channel.from_shot and value >= channel.threshold_a:
            return result("Lockout", f"{label} HCL qualified at shot {shot}.")
    if shot >= sequence.shots:
        return result("Lockout", "The last permitted shot has tripped.")
    if logic.low_gas or logic.spring_unready:
        causes = [label for flag, label in [(logic.low_gas, "low SF₆ pressure"),
                  (logic.spring_unready, "spring uncharged")] if flag]
        return result("Close blocked", "Interlock active · " + " and ".join(causes))
    return result("Reclose permitted", f"{origin} initiates the next close after dead time.",
                  sequence.dead_s[shot-1])


class LogicTest(Record):
    recloser: Recloser
    shot: Shot
    origin: Literal["automatic", "manual", "scada", "50P", "51P", "50N", "51N", "SEF"]
    phase_a: Nonnegative
    residual_a: Nonnegative


def check_logic(test: LogicTest):
    ar = test.recloser
    if test.shot > ar.sequence.shots:
        raise ValueError("Select an active shot.")
    speed = ar.sequence.speeds[test.shot-1]
    origin = test.origin
    if origin == "automatic":
        origin = race(getattr(ar, speed), test.phase_a, test.residual_a,
                      0, ar.logic.actions)["element"]
    return decision(ar, origin, test.shot, test.phase_a, test.residual_a)

