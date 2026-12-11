from unittest import TestCase

from ..ledger import allocate, replay


class TestLedger(TestCase):
    def test_sell_before_price_drop(self):
        events = [(1, 0, "buy", 10, 500), (2, 0, "move", -6, 0), (3, 0, "buy", 4, 400)]
        self.assertEqual(replay(events[::-1], 100)["base"], 450)
        self.assertEqual(replay(events + [(4, 0, "move", -8, 0)], 100)["base"], 400)
        self.assertEqual(replay(events + [(4, 0, "buy", 8, 600)], 100)["base"], 600)

    def test_opening_and_monthly_count(self):
        events = [(1, 0, "count", 2, 500), (2, 0, "buy", 8, 400),
                  (3, 0, "count", 4, 380)]
        data = replay(events, 0)
        self.assertEqual((data["qty"], data["avg"], data["last"]), (4, 420, 400))
        self.assertEqual(replay([], 45)["base"], 45)

    def test_partial_bill_split_receipts(self):
        parts = [[5, 550]]
        self.assertEqual(allocate(parts, 2, 500), 550)
        self.assertEqual(allocate(parts, 10, 500), 515)
        self.assertEqual(allocate(parts, 10, 500), 500)
