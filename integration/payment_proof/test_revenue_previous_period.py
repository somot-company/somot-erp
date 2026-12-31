import ast
import calendar
import unittest
from datetime import date, timedelta
from pathlib import Path

SOURCE = Path(__file__).resolve().parents[2] / 'custom-addons/somot_revenue_control/models/journal_revenue_card.py'


class Months:
    """Stand-in for relativedelta(months=n); the code only subtracts it from the first of a month."""

    def __init__(self, months):
        self.months = months

    def __rsub__(self, day):
        assert day.day == 1
        index = day.year * 12 + day.month - 1 - self.months
        return date(index // 12, index % 12 + 1, 1)


def load(name):
    tree = ast.parse(SOURCE.read_text(encoding='utf-8'))
    node = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == name)
    node.decorator_list = []
    scope = {'calendar': calendar, 'timedelta': timedelta, 'relativedelta': Months}
    exec(compile(ast.Module([node], []), str(SOURCE), 'exec'), scope)
    return scope[name]


class PreviousPeriod(unittest.TestCase):
    def test_periods(self):
        previous = load('_somot_previous_period')
        for start, end, expected in [
            (date(2026, 12, 1), date(2026, 12, 31), (date(2026, 11, 1), date(2026, 11, 30))),
            (date(2026, 10, 1), date(2026, 12, 31), (date(2026, 7, 1), date(2026, 9, 30))),
            (date(2026, 12, 1), date(2026, 12, 20), (date(2026, 11, 11), date(2026, 11, 30))),
            (date(2026, 1, 1), date(2026, 1, 1), (date(2025, 12, 31), date(2025, 12, 31))),
        ]:
            with self.subTest(start=start, end=end):
                self.assertEqual(previous(None, start, end), expected)


if __name__ == '__main__':
    unittest.main()
