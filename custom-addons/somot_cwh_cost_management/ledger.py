"""Pricing only. Never update stock valuation, quantities or accounting."""
from collections import defaultdict
from datetime import date

from odoo import fields


def day(record, dt):
    return fields.Datetime.context_timestamp(record.with_context(tz="Asia/Manila"), dt).date()


def po_cost(line):
    qty = line.product_uom_id._compute_quantity(line.product_qty, line.product_id.uom_id, round=False)
    if qty <= 0:
        return 0
    return line.currency_id._convert(line.price_subtotal / qty, line.company_id.currency_id,
                                     line.company_id, day(line, line.order_id.date_order), round=False)


def bill_parts(line):
    parts = []
    for row in line.invoice_lines.sorted("id"):
        bill = row.move_id
        if (bill.state != "posted" or bill.move_type != "in_invoice"
                or row.company_id != line.company_id or row.product_id != line.product_id
                or row.display_type != "product" or row.quantity <= 0):
            continue
        qty = row.product_uom_id._compute_quantity(row.quantity, line.product_id.uom_id, round=False)
        if qty > 0:
            parts.append([qty, row.balance / qty])
    return parts


def allocate(parts, qty, provisional):
    total, left = 0, qty
    while parts and left > 0:
        take = min(left, parts[0][0])
        total += take * parts[0][1]
        left -= take
        parts[0][0] -= take
        if parts[0][0] <= 0:
            parts.pop(0)
    return (total + left * provisional) / qty


def replay(events, default):
    qty = average = last = previous = 0
    last_day = False
    for date, _, kind, amount, cost in sorted(events):
        if kind == "count":
            if qty <= 0 or not average:
                average = cost or default
            qty = amount
        elif amount > 0:
            if kind == "buy" and cost > 0:
                previous, last, last_day = last, cost, date
            unit = cost or average or last or default
            available = max(0, qty)
            average = (available * average + amount * unit) / (available + amount)
            qty += amount
        else:
            qty += amount
        if qty < 1e-8:
            average = 0
    base = max(last, average) or max(default, 0)
    return dict(last=last, date=last_day, avg=average, qty=qty, base=base,
                delta=(last / previous - 1) * 100 if previous else 0)


def costs(products):
    env, company = products.env, products.env.company
    today = day(company, fields.Datetime.now())
    domain = [("company_id", "=", company.id), ("product_id", "in", products.ids)]
    counts = env["somot.inventory.closing.line"].search(domain + [
        ("closing_id.state", "=", "posted"), ("closing_id.date", "<=", today)])
    events = defaultdict(list)
    sheets = set()
    for row in counts:
        closing = row.closing_id
        if closing.move_id and closing.move_id.state != "posted":
            continue
        pid = row.product_id.id
        if closing.inventory_sheet_id:
            sheets.add((pid, closing.inventory_sheet_id.id))
        events[pid].append((closing.date, (1, closing.id), "count", row.quantity, row.unit_cost))
    moves = env["stock.move"].search(domain + [("state", "=", "done")], order="date,id")
    bills = {}
    for move in moves:
        pid, line = move.product_id.id, move.purchase_line_id
        if (pid, move.somot_inventory_sheet_id.id) in sheets:
            continue
        src, dst = move.location_id.usage, move.location_dest_id.usage
        sign = int(dst == "internal") - int(src == "internal")
        if not sign or move.quantity <= 0:
            continue
        qty = move.product_uom._compute_quantity(move.quantity, move.product_id.uom_id, round=False)
        when, kind, price = day(move, move.date), "move", 0
        if src == "supplier" and line and line.company_id == company and line.product_id == move.product_id:
            if line.id not in bills:
                bills[line.id] = bill_parts(line)
            price = allocate(bills[line.id], qty, po_cost(line))
            kind = "buy"
            # CWH imported December demo receipts in batches against dated POs.
            # Subsequent receipts use the actual completion date, including split deliveries.
            ordered = day(line, line.order_id.date_order)
            if date(2026, 12, 1) <= ordered <= when <= date(2026, 12, 11):
                when = ordered
        if when <= today:
            events[pid].append((when, (0, move.date, move.id), kind, sign * qty, max(0, price)))
    return {p.id: replay(events[p.id], p.standard_price) for p in products}
