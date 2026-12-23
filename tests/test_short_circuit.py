"""Independent electrical, topology and validation checks for Milestone 2."""
import cmath
import json
import math
import unittest
from copy import deepcopy
from pathlib import Path

import numpy as np
from pydantic import ValidationError

from app.examples import examples, catalog
from app.fuses import MELT, interpolate
from app.network import Network
from app.short_circuit import calculate

ROOT = Path(__file__).resolve().parents[1]


def solve(data):
    return calculate(Network.model_validate(data))


def points(data):
    return {p["id"]: p for p in solve(data)["points"]}


def phase_reference(rf):
    """Build a phase impedance matrix from the example nameplates and routes.

    This reference does not use the solver's line, impedance or fault helpers.
    Each entry in routes specifies total km of ACSR-95, ACSR-70 and XLPE-150.
    """
    routes = {
        "N0": (0, 0, 0), "N1": (2.4, 0, 0), "N2": (6, 0, 0),
        "N3": (6, 2.2, 0), "N4": (6, 2.2, 1.8),
        "T1": (2.4, .35, 0), "T2": (6, 2.8, 0), "T3": (6, 2.2, 2.05),
    }
    phase_v = 24000 / math.sqrt(3)
    a = cmath.exp(2j * math.pi / 3)
    e = phase_v * np.array([1, a**2, a])
    grid = cmath.rect(4.84, math.atan(10)) * (24 / 110)**2
    rated_i = 40e6 / (3 * phase_v)
    resistance = 180000 / (3 * rated_i**2)
    z_mag = 0.105 * phase_v / rated_i
    tr = complex(resistance, math.sqrt(z_mag**2 - resistance**2))
    expected = {}
    for key, (l95, l70, cable) in routes.items():
        z1 = grid + tr + l95*(.32+.36j) + l70*(.44+.38j) + cable*(.21+.11j)
        z0 = 60.2+1.2j + l95*(.5+1.14j) + l70*(.62+1.23j) + cable*(.62+.33j)
        # Symmetric three-phase impedance matrix with equal mutual terms.
        z = np.eye(3)*z1 + np.ones((3, 3))*(z0 - z1)/3
        i_abc = np.linalg.solve(z + np.eye(3)*rf, e)
        i_bc = (e[1]-e[2]) / (z[1, 1] + z[2, 2] - z[1, 2] - z[2, 1] + rf)
        i_ag = e[0] / (z[0, 0]+rf)
        expected[key] = {"3P": abs(i_abc[0]), "2P": abs(i_bc), "1P-G": abs(i_ag)}
    return expected


class ShortCircuit(unittest.TestCase):
    def setUp(self):
        self.data = examples()["Base feeder"]

    def test_phase_domain_at_all_points(self):
        for rf in [0, 2, 12.5]:
            self.data["fault_r"] = rf
            actual = points(self.data)
            reference = phase_reference(rf)
            self.assertEqual(set(actual), set(reference))
            for point, triplet in reference.items():
                for kind, value in triplet.items():
                    with self.subTest(rf=rf, point=point, fault=kind):
                        self.assertAlmostEqual(actual[point]["amps"][kind], value, delta=1e-8)

    def test_worked_node_n2(self):
        p = points(self.data)["N2"]
        self.assertAlmostEqual(p["z1"]["r"], 2.00772565686)
        self.assertAlmostEqual(p["z1"]["x"], 3.899867359)
        self.assertAlmostEqual(p["z0"]["r"], 63.2)
        self.assertAlmostEqual(p["z0"]["x"], 8.04)
        for name, expected in [("3P", 3158.995), ("2P", 2735.770), ("1P-G", 601.959)]:
            self.assertAlmostEqual(p["amps"][name], expected, delta=.0005)

    def test_equivalent_grid_inputs(self):
        first = solve(self.data)
        xs = 4.84 * math.sin(math.atan(10))
        self.data["source"].update(mode="xs", value=xs)
        second = solve(self.data)
        self.assertAlmostEqual(second["source_mva"], 2500)
        for p, q in zip(first["points"], second["points"]):
            for fault in p["amps"]:
                self.assertAlmostEqual(p["amps"][fault], q["amps"][fault])

    def test_ground_path_only_changes_earth_fault(self):
        base = points(self.data)
        self.data["ground"].update(mode="solid")
        solid = points(self.data)
        self.assertAlmostEqual(solid["N0"]["z0"]["r"], .2)
        for key, point in base.items():
            for fault in ["3P", "2P"]:
                self.assertEqual(solid[key]["amps"][fault], point["amps"][fault])
            self.assertGreater(solid[key]["amps"]["1P-G"], point["amps"]["1P-G"])

    def test_star_winding_and_neutral_once(self):
        self.data["transformer"]["group"] = "Dyn11"
        self.data["ground"].update(r0=.1, x0=1.5, rn=5, xn=.3)
        bus = solve(self.data)["bus0"]
        self.assertAlmostEqual(bus["r"], 15.1)
        self.assertAlmostEqual(bus["x"], 2.4)
        self.data["source"]["value"] = 600
        self.assertEqual(bus, solve(self.data)["bus0"])

    def test_isolated_without_charging_data(self):
        self.data["ground"].update(mode="isolated", capacitance_uf=0)
        study = solve(self.data)
        self.assertTrue(study["warnings"])
        for p in study["points"]:
            self.assertIsNone(p["amps"]["1P-G"])
            self.assertIsNone(p["z0"])
            self.assertGreater(p["amps"]["2P"], 0)

    def test_isolated_with_charging_data(self):
        self.data["ground"].update(mode="isolated", capacitance_uf=1.5)
        p = points(self.data)["N0"]
        self.assertAlmostEqual(p["z0"]["x"], -2122.06590789)
        self.assertAlmostEqual(p["amps"]["1P-G"], 19.621207655)

    def test_radial_monotonicity_and_bolted_ratio(self):
        line = solve(self.data)["points"][:5]
        for p, q in zip(line, line[1:]):
            self.assertGreater(p["amps"]["3P"], q["amps"]["3P"])
            self.assertAlmostEqual(p["amps"]["2P"]/p["amps"]["3P"], math.sqrt(3)/2)

    def test_lateral_changes_do_not_affect_other_points(self):
        before = points(self.data)
        self.data["loads"][0]["lateral"]["km"] = 0
        after = points(self.data)
        self.assertEqual(after["T1"]["amps"], after["N1"]["amps"])
        self.assertNotEqual(before.pop("T1"), after.pop("T1"))
        self.assertEqual(before, after)

    def test_before_and_after_devices(self):
        data = points(self.data)
        self.assertEqual({k for k, p in data.items() if p["ar_sees"]},
                         {"N2", "N3", "N4", "T2", "T3"})
        self.assertFalse(data["N0"]["relay_sees"])
        self.assertTrue(data["T1"]["relay_sees"])
        self.data["ar_node"] = 0
        self.data["loads"][0]["node"] = 0
        head = points(self.data)
        self.assertFalse(head["N0"]["ar_sees"])
        self.assertTrue(head["T1"]["ar_sees"])
        self.assertTrue(head["T1"]["relay_sees"])

    def test_load_current_and_warning(self):
        self.data["loads"][2].update(fuse="10K")
        out = solve(self.data)
        self.assertAlmostEqual(out["points"][-1]["primary_a"], 24.056261216)
        self.assertIn("T3", out["warnings"][0])
        self.assertEqual(out["total_kva"], 2030)
        self.assertEqual(out["length_km"], 10)

    def test_single_segment_and_large_network(self):
        self.data.update(ar_node=1, loads=[], segments=self.data["segments"][:1])
        self.assertEqual(len(points(self.data)), 2)
        self.data["loads"] = [examples()["Base feeder"]["loads"][0]] * 40
        self.data["segments"] *= 40
        self.assertEqual(len(points(self.data)), 81)

    def test_invalid_networks(self):
        for path, bad in [
            (["source", "value"], 0), (["source", "xr"], -1),
            (["source", "xr"], "10"), (["transformer", "loss_kw"], 5000),
            (["transformer", "mva"], 0), (["segments", 0, "km"], -1),
            (["ar_node"], 9), (["loads", 0, "node"], 6),
            (["ground", "rn"], 0), (["segments"], []),
            (["loads", 1, "fuse"], "18M"), (["fault_r"], float('nan')),
            (["extra_field"], 1), (["version"], "wrong"),
        ]:
            sample = deepcopy(self.data)
            obj = sample
            for key in path[:-1]:
                obj = obj[key]
            obj[path[-1]] = bad
            with self.subTest(path=path), self.assertRaises(ValidationError):
                solve(sample)

    def test_all_examples_serialize_and_round_trip(self):
        snapshots = catalog(snapshots=True)
        self.assertEqual(len(snapshots["snapshots"]), 5)
        for key, study in snapshots["examples"].items():
            self.assertEqual(solve(json.loads(json.dumps(study))), snapshots["snapshots"][key])
        json.dumps(snapshots, allow_nan=False)
        sample = json.loads((ROOT/"examples/network_20210794.json").read_text())
        self.assertEqual(sample, self.data)


class FuseTests(unittest.TestCase):
    def test_reference_bands(self):
        self.assertEqual(len(MELT), 12)
        self.assertEqual(MELT["15K"][1], (37, 55))
        self.assertEqual(MELT["25T"][2], (635, 762))
        for values in MELT.values():
            for low, high in values:
                self.assertLess(low, high)
            for series in zip(*values):
                self.assertTrue(all(x < y for x, y in zip(series, series[1:])))

    def test_log_interpolation_and_limits(self):
        line = [(10, 100), (1000, .01)]
        self.assertAlmostEqual(interpolate(line, 100), 1)
        self.assertAlmostEqual(interpolate(line, 1000), .01)
        for current in (9, 1001, None):
            self.assertIsNone(interpolate(line, current))

    def test_custom_tcc_does_not_change_prospective_current(self):
        data = examples()["Base feeder"]
        before = points(data)["T1"]
        data["loads"][0]["curve"] = [
            dict(current_a=50, min_melt_s=10, total_clear_s=20),
            dict(current_a=5000, min_melt_s=.01, total_clear_s=.02),
        ]
        after = points(data)["T1"]
        self.assertEqual(before["amps"], after["amps"])
        self.assertTrue(after["tcc"]["custom"])
        melt, clear = after["tcc"]["at_fault_s"]["3P"]
        self.assertAlmostEqual(clear / melt, 2)

    def test_reject_inconsistent_curve_values(self):
        data = examples()["Base feeder"]
        for amp, melt, clear in [(100, .1, .2), (200, 3, 4), (200, .2, .1), (200, 0, 1)]:
            data["loads"][0]["curve"] = [
                dict(current_a=100, min_melt_s=1, total_clear_s=2),
                dict(current_a=amp, min_melt_s=melt, total_clear_s=clear),
            ]
            with self.assertRaises(ValidationError):
                solve(data)


if __name__ == "__main__":
    unittest.main()
