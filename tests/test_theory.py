"""Run with python -m unittest discover -s tests -v. No additional test package needed."""
import json
import unittest

from app.theory import inverse_time, compare, sequence, decide, lesson_data


class TimingTests(unittest.TestCase):
    def test_iec_inverse_families(self):
        self.assertAlmostEqual(inverse_time(800, 100, .35), .675)
        self.assertAlmostEqual(inverse_time(800, 125, .56), 1.4)
        self.assertAlmostEqual(inverse_time(1000, 100, .1, "SI"), .014 / (10**.02 - 1))
        self.assertAlmostEqual(inverse_time(300, 100, .1, "EI"), 1.0)

    def test_low_current_and_invalid_settings(self):
        for i in (0, 99, 100):
            self.assertIsNone(inverse_time(i, 100, .35))
        for args in [(-20, 100, 1), (200, 0, 1), (200, 100, 0)]:
            with self.assertRaises(ValueError):
                inverse_time(*args)
        with self.assertRaises(ValueError):
            sequence(5, "temporary")

    def test_default_curve_margins(self):
        values = compare(800)
        self.assertAlmostEqual(values["saving"], .142)
        self.assertAlmostEqual(values["branch"], .3025)
        self.assertAlmostEqual(values["backup"], .685)
        self.assertTrue(all(row[3] for row in values["gaps"]))

    def test_local_generation(self):
        downstream = compare(800, 600)
        self.assertEqual(downstream["fuse"]["i"], 1400)
        self.assertLess(downstream["saving"], 0)
        self.assertFalse(downstream["gaps"][0][3])
        self.assertEqual(downstream["backup"], compare(800)["backup"])

    def test_high_current(self):
        self.assertLess(compare(3200)["saving"], 0)
        self.assertLess(compare(3200)["backup"], .2)


class CycleTests(unittest.TestCase):
    def test_four_shots(self):
        rows = sequence(4, "permanent")
        self.assertEqual([r["t"] for r in rows], [0, .08, .58, .66, 5.66, 6.375, 21.375, 22.09])
        self.assertEqual(rows[-1]["contact"], "lockout")

    def test_limit(self):
        for n in range(1, 5):
            rows = sequence(n, "permanent")
            self.assertEqual(sum(r["name"].startswith("Reclose") for r in rows), n-1)
            self.assertEqual(rows[-1]["count"], n)
        self.assertEqual(sequence(1, "temporary")[-1]["contact"], "lockout")

    def test_reclaim(self):
        rows = sequence(4, "temporary")
        self.assertEqual(rows[-1]["count"], 0)
        self.assertEqual(rows[-1]["t"], 30.58)
        self.assertEqual(rows[-1]["contact"], "restored")

    def test_recurrence(self):
        rows = sequence(4, "returning")
        self.assertEqual(rows[3]["name"], "Fault returns")
        self.assertEqual(rows[4]["count"], 2)
        self.assertEqual(rows[-1]["t"], 45.66)
        self.assertEqual(sequence(2, "returning")[-1]["contact"], "lockout")


class LogicTests(unittest.TestCase):
    def test_sef_matrix(self):
        self.assertEqual(decide("sef_lock",0,0,0,0,0)[0], 2)
        self.assertEqual(decide("sef_ar",0,0,0,0,0)[0], 5)

    def test_interlocks(self):
        for idx, step in enumerate([1, 1, 3, 3, 4]):
            flags = [0]*5
            flags[idx] = 1
            self.assertEqual(decide("phase", *flags)[0], step)
        self.assertEqual(decide("phase",0,1,1,1,1)[1], "Closing blocked")
        for key in ("manual", "scada"):
            self.assertEqual(decide(key,0,0,0,0,0)[0], 0)

    def test_complete_finite_json(self):
        data = json.loads(json.dumps(lesson_data(), allow_nan=False))
        self.assertEqual(len(data["traces"]), 12)
        self.assertEqual(len(data["choices"]), 192)
        self.assertEqual(len(data["readings"]), 153)
        for j, row in enumerate(data["readings"]):
            self.assertEqual(row["0"]["fuse"]["i"], data["curves"][j]["i"])
            self.assertEqual(row["600"]["fuse"]["i"], data["curves"][j+30]["i"])
            self.assertGreater(row["0"]["fuse"]["clear"], row["0"]["fuse"]["melt"])


if __name__ == "__main__":
    unittest.main()
