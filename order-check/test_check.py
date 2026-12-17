import unittest
from datetime import date
from check import audit, money

today = date(2026, 12, 17)
order = dict(id="A1", product="Агар", qty="3", unit_rub="0.10",
             total_rub="0,30", due=today.isoformat(), status="open")


class AuditTests(unittest.TestCase):
    def test_due_today_and_exact_kopecks(self):
        self.assertEqual(audit([order], today), (1, []))

    def test_duplicate_not_counted_twice(self):
        old = dict(order, due="2026-12-15")
        count, problems = audit([old, old], today)
        self.assertEqual((count, len(problems)), (1, 2))

    def test_completed(self):
        self.assertEqual(audit([dict(order, due="2026-12-15", status="done")], today), (1, []))

    def test_conflict(self):
        self.assertIn("версии", audit([order, dict(order, qty="4")], today)[1][0][1])

    def test_invalid(self):
        for value in ["NaN", "-1", "0.005", "Infinity"]:
            with self.assertRaises(ValueError):
                money(value)

    def test_bad_date(self):
        self.assertIn("Некорректные", audit([dict(order, due="")], today)[1][0][1])

    def test_missing_id(self):
        with self.assertRaises(ValueError):
            audit([dict(order, id="")], today)

    def test_mismatch(self):
        self.assertIn("0,30 ₽", audit([dict(order, total_rub="0")], today)[1][0][1])
