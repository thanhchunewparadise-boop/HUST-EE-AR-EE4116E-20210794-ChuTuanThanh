"""Editable example networks. Values here are teaching inputs, not asset data."""
from copy import deepcopy

from .fuses import MELT
from .network import Network
from .short_circuit import calculate

# Representative classroom impedances. Change them to the provided line data.
CONDUCTORS = {
    "ACSR-70":  {"r1": .44, "x1": .38, "r0": .62, "x0": 1.23},
    "ACSR-95":  {"r1": .32, "x1": .36, "r0": .50, "x0": 1.14},
    "XLPE-150": {"r1": .21, "x1": .11, "r0": .62, "x0": .33},
}


def line(km, conductor):
    return dict(km=km, conductor=conductor, **CONDUCTORS[conductor])


def examples():
    base = dict(
        version="EE4116E-M2",
        source=dict(mode="mva", value=2500, xr=10),
        transformer=dict(mva=40, uk_pct=10.5, loss_kw=180, group="YNd11"),
        ground=dict(mode="impedance", r0=.20, x0=1.2, rn=20, xn=0, capacitance_uf=0),
        fault_r=0, ar_node=2,
        segments=[line(2.4, "ACSR-95"), line(3.6, "ACSR-95"),
                  line(2.2, "ACSR-70"), line(1.8, "XLPE-150")],
        loads=[
            dict(node=1, kva=400, fuse="15K", lateral=line(.35, "ACSR-70")),
            dict(node=3, kva=630, fuse="25K", lateral=line(.60, "ACSR-70")),
            dict(node=4, kva=1000, fuse="40T", lateral=line(.25, "XLPE-150")),
        ],
    )
    solid, isolated, remote, reactive = [deepcopy(base) for _ in range(4)]
    solid["ground"].update(mode="solid", rn=0)
    isolated["ground"].update(mode="isolated", rn=0, capacitance_uf=1.5)
    remote["segments"].append(line(6, "ACSR-70"))
    remote["loads"][-1].update(node=5)
    remote.update(fault_r=2, ar_node=3)
    reactive.update(source=dict(mode="xs", value=9, xr=8))
    return {
        "Base feeder": base, "Solid neutral": solid, "Isolated · 1.5 µF": isolated,
        "Long feeder · 2 Ω fault": remote, "Weaker grid · Xs = 9 Ω": reactive,
    }


def catalog(snapshots=False):
    models = examples()
    result = {"conductors": CONDUCTORS, "links": list(MELT), "examples": models}
    if snapshots:
        result["snapshots"] = {name: calculate(Network.model_validate(net))
                               for name, net in models.items()}
    return result
