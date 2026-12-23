"""Independent timing, coordination, interlock and settings tests."""
import json
import math
from pathlib import Path
import unittest

from pydantic import ValidationError

from app.coordination import analyse, digest, handoff, timing
from app.examples import examples
from app.fuses import LINKS, MELT, interpolate
from app.protection import LogicTest, check_logic, decision, race, trip_time
from app.settings import Stage, Study, defaults

ROOT = Path(__file__).resolve().parents[1]


def study():
    return defaults(examples()["Base feeder"])


class TimingTests(unittest.TestCase):
    def test_iec_reference_at_five_times_pickup(self):
        # Independent evaluation at I=1200 A, Is=240 A, TMS=0.24.
        for name, expected in [("SI", 1.02713281702689), ("VI", .81), ("EI", .80), ("DT", .075)]:
            stage = Stage(curve=name, enabled=True, pickup_a=240, tms=.24, delay_s=.075)
            self.assertAlmostEqual(trip_time(stage, 1200), expected, places=11)
            self.assertIsNone(trip_time(stage, 240))
            self.assertIsNone(trip_time(stage, 200))

    def test_near_pickup_and_off(self):
        stage = study().relay.p51
        self.assertTrue(math.isfinite(trip_time(stage, math.nextafter(240., math.inf))))
        stage.enabled = False
        self.assertIsNone(trip_time(stage, 8000))

    def test_high_set_and_breaker_time(self):
        relay = study().relay
        self.assertEqual(race(relay, 5200., 0, .05)["element"], "51P")
        fast = race(relay, 5201., 0, .05)
        self.assertEqual(fast["element"], "50P")
        self.assertAlmostEqual(fast["op"], .035)
        self.assertAlmostEqual(fast["clear"], .085)

    def test_residual_competes_only_for_earth_fault(self):
        s = study()
        self.assertIsNone(timing(s, 110, False)["fast"]["element"])
        self.assertEqual(timing(s, 110, True)["fast"]["element"], "51N")
        self.assertEqual(timing(s, 16, True)["fast"]["element"], "SEF")
        self.assertEqual(timing(s, 900, True)["relay"]["element"], "50N")
        self.assertEqual(timing(s, 450, True)["fast"]["element"], "51P")

    def test_equal_time_lockout_precedence(self):
        ar = study().recloser
        ar.fast.sef.delay_s = .045
        self.assertEqual(race(ar.fast, 200, 200, .03, ar.logic.actions)["element"], "SEF")

    def test_disabled_everywhere(self):
        s = study()
        for group in (s.relay, s.recloser.fast, s.recloser.slow):
            for stage in group.elements().values():
                stage.enabled = False
        r = analyse(s)
        self.assertTrue(all(not line for line in r["curves"]["earth"].values()))
        self.assertEqual(r["points"][-1]["cases"]["3P"]["status"], "No pickup")


class LogicTests(unittest.TestCase):
    def setUp(self):
        self.ar = study().recloser

    def check(self, origin="51P", shot=1, phase=800, neutral=0):
        return decision(self.ar, origin, shot, phase, neutral)

    def test_shots_and_dead_time(self):
        for n in range(1, 5):
            self.ar.sequence.shots = n
            plan = self.ar.sequence.plan()
            self.assertEqual(len(plan), n)
            self.assertEqual([row["dead_s"] for row in plan], [.5, 5, 15][:n-1] + [None])
            self.assertEqual(self.check(shot=n)["state"], "Lockout")
            for i in range(1, n):
                self.assertEqual(self.check(shot=i)["delay_s"], [.5, 5, 15][i-1])

    def test_automatic_injection(self):
        cfg = dict(shot=1, recloser=self.ar, origin="automatic", phase_a=12, residual_a=12)
        result = check_logic(LogicTest(**cfg))
        self.assertEqual(result["origin"], "SEF")
        self.assertEqual(result["state"], "Lockout")
        self.ar.logic.actions["SEF"] = "initiate"
        self.assertEqual(check_logic(LogicTest(**cfg))["delay_s"], .5)
        self.ar.sequence.shots = 1
        cfg["shot"] = 2
        with self.assertRaises(ValueError):
            check_logic(LogicTest(**cfg))

    def test_hcl_qualifiers(self):
        self.ar.logic.phase.from_shot = 2
        self.assertEqual(self.check(phase=4000)["delay_s"], .5)
        self.assertIsNone(self.check(phase=3500, shot=2)["delay_s"])
        self.assertEqual(self.check(phase=3499, shot=2)["delay_s"], 5)
        self.assertEqual(self.check(origin=None, phase=4500, shot=3)["state"], "No trip")
        self.assertIn("Neutral HCL", self.check(neutral=750)["reason"])
        self.ar.logic.neutral.enabled = False
        self.assertEqual(self.check(neutral=900)["delay_s"], .5)

    def test_operator_open_never_starts_ar(self):
        for origin in ("manual", "scada"):
            self.assertEqual(self.check(origin=origin)["state"], "Lockout")
            setattr(self.ar.logic, origin+"_lock", False)
            self.assertEqual(self.check(origin=origin)["state"], "Held open")
            self.assertIsNone(self.check(origin=origin)["delay_s"])

    def test_ar_off_and_generic_blocks(self):
        for name in ["hot_line_tag", "low_gas", "spring_unready"]:
            setattr(self.ar.logic, name, True)
            self.assertEqual(self.check()["state"], "Close blocked")
            setattr(self.ar.logic, name, False)
        self.ar.logic.enabled = False
        self.assertEqual(self.check()["state"], "Held open")


class CoordinationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = analyse(study())
        cls.points = {p["id"]: p for p in cls.result["points"]}

    def test_all_fuse_pairs_are_ordered_and_bounded(self):
        self.assertEqual(set(LINKS), set(MELT))
        for melt, clear in LINKS.values():
            for line in [melt, clear]:
                self.assertTrue(all(b[0] > a[0] and b[1] <= a[1] for a, b in zip(line, line[1:])))
                self.assertIsNone(interpolate(line, line[0][0] * .99))
                self.assertIsNone(interpolate(line, line[-1][0] * 1.01))
            for x, _ in melt + clear:
                a, b = interpolate(melt, x), interpolate(clear, x)
                if a is not None and b is not None:
                    self.assertLessEqual(a, b)

    def test_t3_hand_calculation(self):
        t = self.points["T3"]["cases"]["3P"]
        i = 2302.454965023331
        # Independent power-law interpolation between the four bounding knots.
        def power(a, u, b, v):
            return u*(i/a)**(math.log(v/u)/math.log(b/a))
        melt = power(2242.49, .0214256, 3269.334, .01)
        clear = power(2267.29, .039472, 2564.04, .033838)
        self.assertAlmostEqual(t["melt"], melt)
        self.assertAlmostEqual(t["clear"], clear)
        relay = .24*.14/((i/240)**.02-1)
        slow = .32*13.5/(i/140-1)
        expected = [melt-1.35*.08, relay-.08, slow-clear, relay-slow-.04]
        for result, value in zip(t["checks"], expected):
            self.assertAlmostEqual(result["value"], value, places=10)
        self.assertEqual([v["status"] for v in t["checks"]], ["Fail", "Pass", "Pass", "Pass"])

    def test_upstream_branch_has_no_ar_check(self):
        up = self.points["T1"]["cases"]["3P"]
        self.assertIsNone(up["times"]["fast"])
        self.assertEqual(up["steps"], [])
        self.assertEqual([k["label"] for k in up["checks"]], ["Fuse → relay"])

    def test_melting_domain_is_independent_of_clearing(self):
        c = self.points["T2"]["cases"]["3P"]
        self.assertIsNone(c["melt"])
        self.assertGreater(c["clear"], .01)
        self.assertEqual(c["checks"][0]["status"], "No data")

    def test_slow_only_removes_fast_reserve(self):
        s = study()
        s.recloser.sequence.speeds = ["slow"]*4
        case = analyse(s)["points"][-1]["cases"]["3P"]
        self.assertEqual(case["status"], "Pass")
        self.assertEqual(len(case["checks"]), 2)

    def test_custom_fuse_controls_grading(self):
        doc = study().export()
        doc["network"]["loads"][-1]["curve"] = [
            dict(current_a=50, min_melt_s=1, total_clear_s=2),
            dict(current_a=6000, min_melt_s=.6, total_clear_s=1.2)]
        case = analyse(Study.model_validate(doc))["points"][-1]["cases"]["3P"]
        self.assertEqual(case["checks"][0]["status"], "Pass")
        self.assertEqual(case["checks"][2]["status"], "Fail")

    def test_head_recloser_without_loads(self):
        s = study()
        s.network.ar_node = 0
        s.network.loads = []
        data = analyse(s)
        self.assertEqual(data["ar_id"], "N0+")
        self.assertEqual(data["points"][0]["id"], "N0+")
        self.assertTrue(all(p["ar"] for p in data["points"]))
        self.assertNotIn("N0", [p["id"] for p in data["points"]])

    def test_isolated_without_capacitance_does_not_invent_margins(self):
        s = study()
        s.network.ground.mode = "isolated"
        for point in analyse(s)["points"]:
            case = point["cases"]["1P-G"]
            self.assertEqual(case["status"], "No path")
            self.assertIsNone(case["times"])
            self.assertFalse(case["checks"])

    def test_profiles_match_exact_evaluation(self):
        s = study()
        for kind, lines in self.result["curves"].items():
            for key, line in lines.items():
                for i, t in line[::17]:
                    val = timing(s, i, kind == "earth")[key]["clear" if key == "fast" else "op"]
                    self.assertTrue(math.isclose(t, val, rel_tol=.001), (key, i, val, t))


class FileTests(unittest.TestCase):
    def test_downloaded_file_and_round_trip(self):
        doc = json.loads((ROOT/"examples/settings_20210794.json").read_text())
        saved = Study.model_validate(doc)
        self.assertEqual(saved.export(), study().export())
        self.assertEqual(handoff(saved)["id"], digest(study()))
        self.assertEqual(json.loads(json.dumps(saved.export())), doc)

    def test_handoff_is_detached(self):
        s = study()
        old = handoff(s)
        s.recloser.sequence.shots = 1
        s.recloser.logic.actions["51P"] = "lockout"
        self.assertNotEqual(old["id"], digest(s))
        self.assertEqual(old["settings"]["recloser"]["logic"]["actions"]["51P"], "initiate")
        self.assertEqual(len(old["plan"]), 4)

    def test_reject_invalid_device_inputs(self):
        for path, val in [
            ("version", "unknown"), ("student_id", "111"),
            ("relay.50N.curve", "SI"), ("relay.51N.pickup_a", -1),
            ("relay.51P.curve", "BAD"), ("relay.51P.enabled", "yes"),
            ("recloser.sequence.shots", 5), ("recloser.sequence.dead_s", [0, 2, 3]),
            ("recloser.sequence.speeds", ["slow"]), ("recloser.logic.actions", {"50P":"initiate"}),
            ("recloser.logic.phase.from_shot", 0), ("margins.fast_factor", .7),
            ("margins.min_gap_s", float("inf")), ("extra", 3),
        ]:
            doc = study().export()
            keys = path.split(".")
            d = doc
            for key in keys[:-1]:
                d = d[key]
            d[keys[-1]] = val
            with self.subTest(path=path), self.assertRaises(ValidationError):
                Study.model_validate(doc)


if __name__ == "__main__":
    unittest.main()
