"""Nominal-voltage symmetrical RMS fault currents on a single-source radial system.

The study covers the 24 kV side up to the distribution transformer HV terminals.
Magnitudes are in amperes, impedances in ohms and distances in kilometres.
"""
import math
import numpy as np

from .fuses import characteristic
from .network import Network, Source, Transformer, Ground, Lateral

HV_KV, MV_KV = 110.0, 24.0
V_LL = MV_KV * 1000
SQRT3 = math.sqrt(3)
FREQUENCY = 50.0


def parts(z):
    """JSON cannot represent a complex number directly."""
    if z is None:
        return None
    return {"r": float(z.real), "x": float(z.imag), "mag": float(abs(z))}


def source_impedance(source: Source) -> complex:
    """Return source R + jX on the 110 kV side before referring it to 24 kV."""
    if source.mode == "mva":
        magnitude = HV_KV**2 / source.value
        r = magnitude / math.hypot(1, source.xr)
        x = r * source.xr
    else:
        x = source.value
        r = x / source.xr
    return complex(r, x)


def transformer_impedance(tr: Transformer) -> complex:
    """The three-phase load loss in kW is converted to MW."""
    z_base = MV_KV**2 / tr.mva
    magnitude = tr.uk_pct / 100 * z_base
    resistance = tr.loss_kw / (1000 * tr.mva) * z_base
    # Validation rejects physically inconsistent losses before this point.
    reactance = math.sqrt(max(0.0, magnitude**2 - resistance**2))
    return complex(resistance, reactance)


def zero_sequence_bus(ground: Ground) -> complex | None:
    """No upstream source Z0 crosses the delta in the supported vector groups.

    For YNd, the bank is external. For Dyn, the LV star winding supplies Z0.
    An isolated network may optionally use lumped capacitance at the 24 kV bus.
    """
    if ground.mode == "isolated":
        if ground.capacitance_uf == 0:
            return None
        return 1 / (2j * math.pi * FREQUENCY * ground.capacitance_uf * 1e-6)
    bank = complex(ground.r0, ground.x0)
    neutral = complex(ground.rn, ground.xn) if ground.mode == "impedance" else 0j
    return bank + 3 * neutral


def fault_currents(z1: complex, z2: complex, z0: complex | None, rf: float) -> dict:
    """Faulted-phase RMS, with Rf per phase (3P), between phases (2P), or to earth."""
    return {
        "3P": V_LL / (SQRT3 * abs(z1 + rf)),
        "2P": V_LL / abs(z1 + z2 + rf),
        "1P-G": None if z0 is None else SQRT3 * V_LL / abs(z1 + z2 + z0 + 3 * rf),
    }


def line_z(line: Lateral, sequence: int) -> complex:
    if sequence == 0:
        return line.km * complex(line.r0, line.x0)
    return line.km * complex(line.r1, line.x1)


def calculate(net: Network) -> dict:
    """Walk the trunk once. Each lateral starts from its own tap's path impedance."""
    z_hv = source_impedance(net.source)
    z_source = z_hv * (MV_KV / HV_KV) ** 2
    z_tr = transformer_impedance(net.transformer)
    bus1 = z_source + z_tr
    bus0 = zero_sequence_bus(net.ground)
    # The external network and passive branch model use Z2 = Z1.
    cumulative = np.cumsum([[0.0, 0j, 0j]] + [
        [s.km, line_z(s, 1), line_z(s, 0)] for s in net.segments
    ], axis=0)
    warnings = []
    if bus0 is None:
        warnings.append("No ground path or capacitance is defined. The 1P-G result is unavailable.")
    elif net.ground.mode == "isolated":
        warnings.append("The isolated case uses lumped per-phase capacitance at 50 Hz. Earth-fault results are approximate.")

    def point(node, load_number=None):
        distance, pos, zero = cumulative[node]
        name = f"N{node}"
        if load_number is not None:
            load = net.loads[load_number - 1]
            distance += load.lateral.km
            pos += line_z(load.lateral, 1)
            zero += line_z(load.lateral, 0)
            name = f"T{load_number}"
        z1 = complex(bus1 + pos)
        z0 = None if bus0 is None else complex(bus0 + zero)
        currents = fault_currents(z1, z1, z0, net.fault_r)
        # N0 is the bus before CB-F01. Branches and N1...Nn sit after the node's AR.
        bus_fault = node == 0 and load_number is None
        result = {
            "id": name, "node": node, "km": float(distance.real),
            "line1": parts(pos), "line0": parts(zero),
            "z1": parts(z1), "z2": parts(z1), "z0": parts(z0),
            "amps": currents, "ar_sees": not bus_fault and node >= net.ar_node,
            "relay_sees": not bus_fault,
        }
        if load_number is not None:
            primary = load.kva * 1000 / (SQRT3 * V_LL)
            result.update({"primary_a": primary, "fuse": load.fuse,
                           "tcc": characteristic(load, currents)})
            if primary > int(load.fuse[:-1]):
                warnings.append(f"{name} full-load current exceeds the {load.fuse} nominal link rating. Check the selected link.")
        return result

    trunk = [point(k) for k in range(len(net.segments) + 1)]
    taps = [point(load.node, k) for k, load in enumerate(net.loads, 1)]
    return {
        "basis": {"kv": MV_KV, "hz": FREQUENCY, "fault_r": net.fault_r},
        "source_hv": parts(z_hv), "source_mv": parts(z_source),
        "source_mva": HV_KV**2 / abs(z_hv), "transformer": parts(z_tr),
        "bus1": parts(bus1), "bus0": parts(bus0),
        "length_km": trunk[-1]["km"], "total_kva": sum(b.kva for b in net.loads),
        "rated_a": net.transformer.mva * 1e6 / (SQRT3 * V_LL),
        "points": trunk + taps, "warnings": warnings,
    }
