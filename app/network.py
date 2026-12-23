"""Validated JSON contract for the EE4116E radial feeder.

All resistances and reactances are in ohms unless a line is being described,
in which case they are in ohms per kilometre. Voltages are line-to-line.
"""
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


Positive = Annotated[float, Field(ge=0.000001, le=1e7)]
Nonnegative = Annotated[float, Field(ge=0, le=1e7)]
Node = Annotated[int, Field(ge=0, le=40)]


class Source(Record):
    mode: Literal["mva", "xs"]
    value: Positive  # MVA or 110 kV-side Xs in ohms
    xr: Annotated[float, Field(ge=0.001, le=10000)]


class Transformer(Record):
    mva: Positive
    uk_pct: Annotated[float, Field(gt=0, le=100)]
    loss_kw: Nonnegative
    group: Literal["YNd11", "YNd1", "Dyn11"]

    @model_validator(mode="after")
    def check_copper_loss(self):
        # The resistance component in per unit cannot exceed |Z| in per unit.
        if self.loss_kw / (1000 * self.mva) > self.uk_pct / 100:
            raise ValueError("Load loss makes R greater than |Z|. Check kW, MVA and uk%.")
        return self


class Ground(Record):
    mode: Literal["impedance", "solid", "isolated"]
    r0: Nonnegative  # per-phase grounding bank or LV star winding, EXCLUDING neutral
    x0: Nonnegative
    rn: Nonnegative
    xn: Nonnegative
    capacitance_uf: Nonnegative  # total phase-to-ground capacitance per phase

    @model_validator(mode="after")
    def valid_path(self):
        if self.mode != "isolated" and self.r0 == self.x0 == 0:
            raise ValueError("Specify a nonzero grounding bank or winding impedance.")
        if self.mode == "impedance" and self.rn == self.xn == 0:
            raise ValueError("Enter neutral impedance or choose solid grounding.")
        return self


class Lateral(Record):
    conductor: Literal["ACSR-70", "ACSR-95", "XLPE-150", "Custom"]
    km: Annotated[float, Field(ge=0, le=1000)]
    r1: Nonnegative
    x1: Nonnegative
    r0: Nonnegative
    x0: Nonnegative

    @model_validator(mode="after")
    def nonzero_impedance(self):
        if self.km and (self.r1 + self.x1 == 0 or self.r0 + self.x0 == 0):
            raise ValueError("Each energized line needs Z1 and Z0 per km.")
        return self


class Segment(Lateral):
    km: Annotated[float, Field(gt=0, le=1000)]


class CurvePoint(Record):
    current_a: Positive
    min_melt_s: Positive
    total_clear_s: Positive


class Load(Record):
    node: Node
    kva: Positive
    fuse: Literal["10K", "15K", "25K", "40K", "65K", "100K",
                  "10T", "15T", "25T", "40T", "65T", "100T"]
    lateral: Lateral
    curve: list[CurvePoint] | None = Field(default=None, min_length=2, max_length=500)

    @model_validator(mode="after")
    def validate_tcc(self):
        if not self.curve:
            return self
        previous = None
        for point in self.curve:
            if point.total_clear_s < point.min_melt_s:
                raise ValueError("Total clearing cannot precede minimum melting.")
            if previous and (point.current_a <= previous.current_a or
                             point.min_melt_s > previous.min_melt_s or
                             point.total_clear_s > previous.total_clear_s):
                raise ValueError("Use increasing currents and non-increasing times.")
            previous = point
        return self


class Network(Record):
    version: Literal["EE4116E-M2"]
    source: Source
    transformer: Transformer
    ground: Ground
    fault_r: Nonnegative
    ar_node: Node
    segments: list[Segment] = Field(min_length=1, max_length=40)
    loads: list[Load] = Field(max_length=40)

    @model_validator(mode="after")
    def locations_exist(self):
        if self.ar_node > len(self.segments):
            raise ValueError("The recloser node does not exist.")
        for index, load in enumerate(self.loads, 1):
            if load.node > len(self.segments):
                raise ValueError(f"T{index} must connect to an existing feeder node.")
        return self
