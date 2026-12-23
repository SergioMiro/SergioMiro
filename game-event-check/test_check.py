from dataclasses import replace
import unittest

from check import Event, audit

paid = Event("p", "42", "ann", "paid", 100)
grant = replace(paid, event_id="g", stage="granted")
track = replace(paid, event_id="t", stage="tracked")


class PurchaseTests(unittest.TestCase):
    def test_out_of_order_retry(self):
        self.assertEqual(audit([grant, track, grant, paid]), {})

    def test_second_grant(self):
        second = replace(grant, event_id="g2")
        self.assertEqual(audit([paid, grant, second, track]),
                         {"42": ["granted: expected 1, found 2"]})

    def test_missing_analytics(self):
        self.assertEqual(audit([paid, grant]), {"42": ["tracked: expected 1, found 0"]})

    def test_wrong_player_and_amount(self):
        bad = replace(grant, player="bob", coins=10)
        self.assertEqual(audit([paid, bad, track]),
                         {"42": ["g: wrong player", "g: expected 100 coins, got 10"]})

    def test_conflicting_retry(self):
        with self.assertRaisesRegex(ValueError, "conflicting"):
            audit([grant, replace(grant, coins=50)])

    def test_grant_without_payment(self):
        self.assertIn("paid: expected 1, found 0", audit([track, grant])["42"])

    def test_orders_are_isolated(self):
        other = replace(paid, order="43", event_id="p2")
        self.assertEqual(set(audit([paid, grant, other, track])), {"43"})

    def test_malformed_events(self):
        for change in (dict(coins=True), dict(coins=0), dict(player=" "), dict(stage="typo")):
            with self.subTest(change=change), self.assertRaises(ValueError):
                replace(paid, **change)
