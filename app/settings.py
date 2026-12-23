"""Versioned, strict settings exchanged between the editors and Tab 7."""
from typing import Annotated, Literal

from pydantic import Field, model_validator

from .network import Network, Record

Amp = Annotated[float, Field(ge=.001, le=1e6)]
Second = Annotated[float, Field(ge=.0001, le=3600)]
Shot = Annotated[int, Field(ge=1, le=4)]
Speed = Literal["fast", "slow"]
Action = Literal["initiate", "lockout"]
ElementName = Literal["50P", "51P", "50N", "51N", "SEF"]
ELEMENTS = ("50P", "51P", "50N", "51N", "SEF")


class Stage(Record):
    enabled: bool
    pickup_a: Amp
    curve: Literal["SI", "VI", "EI", "DT"]
    tms: Annotated[float, Field(ge=.0001, le=100)]
    delay_s: Second


class Group(Record):
    # Field aliases keep the exported JSON familiar to protection students.
    p50: Stage = Field(alias="50P")
    p51: Stage = Field(alias="51P")
    n50: Stage = Field(alias="50N")
    n51: Stage = Field(alias="51N")

    @model_validator(mode="after")
    def high_set(self):
        if self.p50.curve != "DT" or self.n50.curve != "DT":
            raise ValueError("50P and 50N use the high-set definite response time.")
        return self

    def elements(self):
        return {"50P": self.p50, "51P": self.p51, "50N": self.n50, "51N": self.n51}


class RecloserGroup(Group):
    sef: Stage = Field(alias="SEF")

    def elements(self):
        return {**super().elements(), "SEF": self.sef}


class Sequence(Record):
    shots: Shot
    speeds: list[Speed] = Field(min_length=4, max_length=4)
    dead_s: list[Second] = Field(min_length=3, max_length=3)
    reclaim_s: Second

    def plan(self):
        # Dormant settings remain editable when the shot count is raised again.
        return [dict(shot=i+1, speed=self.speeds[i],
                     dead_s=self.dead_s[i] if i+1 < self.shots else None)
                for i in range(self.shots)]


class Lockout(Record):
    enabled: bool
    threshold_a: Amp
    from_shot: Shot


class Logic(Record):
    enabled: bool
    actions: dict[ElementName, Action]
    phase: Lockout
    neutral: Lockout
    manual_lock: bool
    scada_lock: bool
    hot_line_tag: bool
    low_gas: bool
    spring_unready: bool

    @model_validator(mode="after")
    def complete_matrix(self):
        if set(self.actions) != set(ELEMENTS):
            raise ValueError("Every trip function needs exactly one action.")
        return self


class Recloser(Record):
    fast: RecloserGroup
    slow: RecloserGroup
    sequence: Sequence
    logic: Logic


class Margins(Record):
    fast_open_s: Second
    slow_open_s: Second
    breaker_open_s: Second
    min_gap_s: Annotated[float, Field(ge=0, le=60)]
    fast_factor: Annotated[float, Field(ge=1, le=20)]


class Study(Record):
    version: Literal["EE4116E-M3"]
    student_id: Literal["20210794"]
    network: Network
    relay: Group
    recloser: Recloser
    margins: Margins

    def export(self):
        return self.model_dump(mode="json", by_alias=True)


def defaults(network):
    """Primary A and seconds. Illustrative settings for the classroom feeder."""
    def stage(pickup, delay, curve="DT", tms=.1, enabled=True):
        return dict(enabled=enabled, pickup_a=pickup, curve=curve,
                    tms=tms, delay_s=delay)

    relay = {"50P": stage(5200, .035), "51P": stage(240, .8, "SI", .24),
             "50N": stage(850, .04), "51N": stage(100, .7, "SI", .18)}
    fast = {"50P": stage(3200, .018), "51P": stage(140, .045),
            "50N": stage(750, .02), "51N": stage(65, .06),
            "SEF": stage(10, .8)}
    slow = {"50P": stage(4200, .025), "51P": stage(140, .4, "VI", .32),
            "50N": stage(800, .03), "51N": stage(65, .45, "VI", .22),
            "SEF": stage(10, 1.5)}
    sequence = dict(shots=4, speeds=["fast", "fast", "slow", "slow"],
                    dead_s=[.5, 5, 15], reclaim_s=30)
    logic = dict(enabled=True, actions={k: "lockout" if k == "SEF" else "initiate"
                                        for k in ELEMENTS},
                 phase=dict(enabled=True, threshold_a=3500, from_shot=1),
                 neutral=dict(enabled=True, threshold_a=750, from_shot=1),
                 manual_lock=True, scada_lock=True, hot_line_tag=False,
                 low_gas=False, spring_unready=False)
    margins = dict(fast_open_s=.035, slow_open_s=.04, breaker_open_s=.05,
                   min_gap_s=.2, fast_factor=1.35)
    return Study.model_validate(dict(version="EE4116E-M3", student_id="20210794",
                 network=network, relay=relay, margins=margins,
                 recloser=dict(fast=fast, slow=slow, sequence=sequence, logic=logic)))
