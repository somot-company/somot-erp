import json
from collections import defaultdict
from datetime import datetime, timedelta

from odoo import _, api, fields, models
from odoo.exceptions import AccessError, UserError
from odoo.tools import html2plaintext


STATE_LABELS = {
    "draft": "RFQ",
    "sent": "RFQ Sent",
    "to approve": "To Approve",
    "purchase": "Purchase Order",
    "cancel": "Cancelled",
}

RECEIPT_LABELS = {
    "pending": "Not Received",
    "partial": "Partial",
    "full": "Received",
}

INVOICE_LABELS = {
    "no": "Nothing to Bill",
    "to invoice": "Waiting Bills",
    "invoiced": "Fully Billed",
}

PICKING_STATE_LABELS = {
    "draft": "Draft",
    "waiting": "Waiting",
    "confirmed": "Waiting",
    "assigned": "Ready",
    "done": "Done",
    "cancel": "Cancelled",
}

PAYMENT_STATE_LABELS = {
    "not_paid": "Not Paid",
    "in_payment": "In Payment",
    "paid": "Paid",
    "partial": "Partial",
    "reversed": "Reversed",
}

MONTH_NAMES = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


class PurchaseOrderWorkspace(models.Model):
    _inherit = "purchase.order"

    def _sm_format_date(self, val):
        if not val:
            return ""
        if isinstance(val, datetime):
            return fields.Datetime.context_timestamp(self, val).strftime("%Y-%m-%d")
        return str(val)[:10]

    def _sm_allowed_domain(self, date_from=None, date_to=None, company_id=None):
        domain = []
        if company_id:
            domain.append(("company_id", "=", int(company_id)))
        if date_from:
            domain.append(("date_order", ">=", f"{date_from} 00:00:00"))
        if date_to:
            domain.append(("date_order", "<=", f"{date_to} 23:59:59"))
        return domain

    def _sm_list_saved_views(self):
        IrFilters = self.env["ir.filters"]
        uid = self.env.uid
        if "user_ids" in IrFilters._fields:
            dom = [
                ("model_id", "=", "purchase.order"),
                "|",
                ("user_ids", "=", False),
                ("user_ids", "in", [uid]),
            ]
        else:
            dom = [
                ("model_id", "=", "purchase.order"),
                "|",
                ("user_id", "=", False),
                ("user_id", "=", uid),
            ]
        recs = IrFilters.search(dom, order="is_default desc, name asc")
        out = []
        for rec in recs:
            raw_ctx = rec.context or ""
            if "somot_po_workspace" not in raw_ctx:
                continue
            try:
                parsed = json.loads(raw_ctx)
            except Exception:
                continue
            if not isinstance(parsed, dict) or not parsed.get("somot_po_workspace"):
                continue
            if "user_ids" in IrFilters._fields:
                is_shared = not bool(rec.user_ids)
                can_delete = (uid in rec.user_ids.ids) or self.env.user.has_group("purchase.group_purchase_manager")
            else:
                is_shared = not bool(rec.user_id)
                can_delete = (rec.user_id.id == uid) or self.env.user.has_group("purchase.group_purchase_manager")
            out.append({
                "id": rec.id,
                "name": rec.name,
                "isDefault": bool(rec.is_default),
                "shared": is_shared,
                "canDelete": bool(can_delete),
                "config": parsed.get("config") or {},
            })
        return out

    @api.model
    def somot_workspace_overview(self, date_from=None, date_to=None, company_id=None, limit=500):
        domain = self._sm_allowed_domain(date_from=date_from, date_to=date_to, company_id=company_id)
        orders = self.search(domain, order="date_order desc, id desc", limit=int(limit or 500))
        total_matching = self.search_count(domain)

        allowed_companies = self.env.companies
        companies = [{"id": c.id, "name": c.name} for c in allowed_companies.sorted("name")]
        primary_currency = (
            (orders[0].currency_id.name if orders else None)
            or self.env.company.currency_id.name
            or "PHP"
        )

        today_str = fields.Date.context_today(self).isoformat()
        uid = self.env.uid
        vendor_map = {}
        buyer_map = {}
        daily_spend = defaultdict(float)

        total_spend = 0.0
        confirmed_count = 0
        rfq_count = 0
        rfq_amount = 0.0
        to_receive_count = 0
        to_receive_amount = 0.0
        to_bill_count = 0
        to_bill_amount = 0.0

        has_cwh_stage = "somot_cwh_receipt_stage" in self._fields
        has_ack = "acknowledged" in self._fields
        has_is_late = "is_late" in self._fields
        has_act_exc = "activity_exception_decoration" in self._fields

        rows = []
        for po in orders:
            st = po.state or "draft"
            is_locked = bool(getattr(po, "locked", False))
            amt_total = float(po.amount_total or 0.0)
            amt_untaxed = float(po.amount_untaxed or 0.0)
            amt_tax = float(po.amount_tax or 0.0)
            rec_st = getattr(po, "receipt_status", False) or ""
            inv_st = po.invoice_status or "no"
            order_date = self._sm_format_date(po.date_order)
            planned_date = self._sm_format_date(po.date_planned)
            is_overdue = bool(
                st == "purchase"
                and rec_st in ("pending", "partial")
                and planned_date
                and planned_date < today_str
            )

            cwh_stage = (getattr(po, "somot_cwh_receipt_stage", False) or "") if has_cwh_stage else ""
            cwh_ready = cwh_stage in ("dispatched", "backorder_dispatched")
            open_backorder = cwh_stage in ("backorder_wait", "backorder_dispatched")
            is_late_rfq = bool(st in ("draft", "sent", "to approve") and order_date and order_date < today_str)
            not_ack = bool(st == "purchase" and has_ack and not bool(getattr(po, "acknowledged", False)))
            late_receipt = bool(
                st == "purchase" and ((has_is_late and bool(getattr(po, "is_late", False))) or is_overdue)
            )
            has_warning = bool(has_act_exc and getattr(po, "activity_exception_decoration", False))
            starred = bool(po.priority == "1")
            is_mine = bool(po.user_id and po.user_id.id == uid)

            order_month = order_date[:7] if len(order_date) >= 7 else ""
            order_year = order_date[:4] if len(order_date) >= 4 else ""
            order_month_label = "No Date"
            order_quarter = "No Date"
            if len(order_date) >= 7:
                try:
                    yr = int(order_date[:4])
                    mo = int(order_date[5:7])
                    order_month_label = f"{MONTH_NAMES[mo]} {yr}"
                    order_quarter = f"Q{(mo - 1) // 3 + 1} {yr}"
                except Exception:
                    pass

            if po.partner_id:
                vendor_map[po.partner_id.id] = po.partner_id.name
            if po.user_id:
                buyer_map[po.user_id.id] = po.user_id.name

            if st != "cancel":
                if st == "purchase":
                    total_spend += amt_total
                    confirmed_count += 1
                    if order_date:
                        daily_spend[order_date] += amt_total
                if st in ("draft", "sent", "to approve"):
                    rfq_count += 1
                    rfq_amount += amt_total
                if st == "purchase" and rec_st in ("pending", "partial"):
                    to_receive_count += 1
                    to_receive_amount += amt_total
                if st == "purchase" and inv_st == "to invoice":
                    to_bill_count += 1
                    to_bill_amount += amt_total

            prod_lines = [l for l in po.order_line if not l.display_type]
            preview_names = [l.product_id.display_name or l.name or "" for l in prod_lines[:2]]
            product_preview = ", ".join([n for n in preview_names if n])
            if len(prod_lines) > 2:
                product_preview = f"{product_preview} +{len(prod_lines) - 2}"

            rows.append({
                "id": po.id,
                "name": po.name or f"PO #{po.id}",
                "state": st,
                "stateLabel": "Locked" if (st == "purchase" and is_locked) else STATE_LABELS.get(st, st),
                "locked": is_locked,
                "starred": starred,
                "isMine": is_mine,
                "cwhStage": cwh_stage,
                "cwhReady": cwh_ready,
                "openBackorder": open_backorder,
                "isLateRfq": is_late_rfq,
                "notAcknowledged": not_ack,
                "lateReceipt": late_receipt,
                "hasWarning": has_warning,
                "partnerId": po.partner_id.id if po.partner_id else None,
                "partnerName": po.partner_id.name if po.partner_id else "—",
                "partnerRef": po.partner_ref or "",
                "origin": po.origin or "",
                "buyerId": po.user_id.id if po.user_id else None,
                "buyerName": po.user_id.name if po.user_id else "Unassigned",
                "companyId": po.company_id.id if po.company_id else None,
                "companyName": po.company_id.name if po.company_id else "",
                "currency": po.currency_id.name if po.currency_id else primary_currency,
                "dateOrder": order_date,
                "orderMonth": order_month,
                "orderMonthLabel": order_month_label,
                "orderQuarter": order_quarter,
                "orderYear": order_year or "No Date",
                "datePlanned": planned_date,
                "isOverdue": is_overdue,
                "receiptStatus": rec_st if st == "purchase" else "",
                "receiptLabel": RECEIPT_LABELS.get(rec_st, "") if st == "purchase" else "",
                "invoiceStatus": inv_st if st == "purchase" else "",
                "invoiceLabel": INVOICE_LABELS.get(inv_st, "") if st == "purchase" else "",
                "amountUntaxed": amt_untaxed,
                "amountTax": amt_tax,
                "amountTotal": amt_total,
                "lineCount": len(prod_lines),
                "pickingCount": len(po.picking_ids.filtered(lambda p: p.state != "cancel")),
                "invoiceCount": len(po.invoice_ids.filtered(lambda m: m.state != "cancel")),
                "productPreview": product_preview,
            })

        spark_days = []
        if daily_spend:
            end_dt = fields.Date.from_string(max(daily_spend.keys()))
            start_dt = end_dt - timedelta(days=13)
            cur = start_dt
            while cur <= end_dt:
                ds = cur.isoformat()
                spark_days.append({"date": ds, "in_amount": round(daily_spend.get(ds, 0.0), 2)})
                cur += timedelta(days=1)

        vendors = [{"id": vid, "name": vname} for vid, vname in sorted(vendor_map.items(), key=lambda x: x[1].lower())]
        buyers = [{"id": bid, "name": bname} for bid, bname in sorted(buyer_map.items(), key=lambda x: x[1].lower())]

        return {
            "currency": primary_currency,
            "multiCompany": len(companies) > 1,
            "companies": companies,
            "vendors": vendors,
            "buyers": buyers,
            "savedViews": self._sm_list_saved_views(),
            "hasCwhFeatures": has_cwh_stage,
            "totalMatching": total_matching,
            "kpis": {
                "totalSpend": round(total_spend, 2),
                "confirmedCount": confirmed_count,
                "orderCount": len(rows),
                "rfqCount": rfq_count,
                "rfqAmount": round(rfq_amount, 2),
                "toReceiveCount": to_receive_count,
                "toReceiveAmount": round(to_receive_amount, 2),
                "toBillCount": to_bill_count,
                "toBillAmount": round(to_bill_amount, 2),
                "sparkDays": spark_days,
            },
            "orders": rows,
        }

    def _sm_format_datetime_label(self, val):
        if not val:
            return ""
        if isinstance(val, datetime):
            dt = fields.Datetime.context_timestamp(self, val)
            return dt.strftime("%d %b %Y · %H:%M")
        return str(val)[:10]

    def _sm_partner_address_lines(self, partner):
        if not partner:
            return []
        lines = []
        if getattr(partner, "street", False):
            lines.append(partner.street)
        if getattr(partner, "street2", False):
            lines.append(partner.street2)
        city_parts = [p for p in (getattr(partner, "city", False), getattr(partner, "zip", False)) if p]
        if city_parts:
            lines.append(", ".join(city_parts))
        if getattr(partner, "country_id", False) and partner.country_id:
            lines.append(partner.country_id.name)
        return lines

    @api.model
    def somot_workspace_detail(self, order_id):
        po = self.browse(int(order_id)).exists()
        if not po:
            raise UserError(_("Purchase order not found."))
        po.check_access("read")

        st = po.state or "draft"
        is_locked = bool(getattr(po, "locked", False))
        rec_st = getattr(po, "receipt_status", False) or ""
        inv_st = po.invoice_status or "no"
        cur = po.currency_id.name if po.currency_id else (self.env.company.currency_id.name or "PHP")
        today_date = fields.Date.context_today(self)
        today_str = today_date.isoformat()

        lines = []
        total_ordered = 0.0
        total_received = 0.0
        total_billed = 0.0
        for line in po.order_line:
            if line.display_type:
                lines.append({
                    "id": line.id,
                    "displayType": line.display_type,
                    "name": line.name or "",
                })
                continue
            qty = float(line.product_qty or 0.0)
            q_rec = float(line.qty_received or 0.0)
            q_inv = float(line.qty_invoiced or 0.0)
            total_ordered += qty
            total_received += q_rec
            total_billed += q_inv
            taxes = ", ".join(line.tax_ids.mapped("name")) if hasattr(line, "tax_ids") else ""
            prod = line.product_id
            has_img = bool(prod and getattr(prod, "image_128", False))
            lines.append({
                "id": line.id,
                "displayType": False,
                "productId": prod.id if prod else None,
                "imageUrl": f"/web/image/product.product/{prod.id}/image_128" if has_img else "",
                "categoryName": prod.categ_id.name if (prod and prod.categ_id) else "",
                "productName": prod.name if prod else (line.name or "Item"),
                "defaultCode": prod.default_code if prod else "",
                "description": line.name or "",
                "qty": qty,
                "qtyReceived": q_rec,
                "qtyInvoiced": q_inv,
                "uom": line.product_uom_id.name if hasattr(line, "product_uom_id") and line.product_uom_id else (
                    line.product_uom.name if hasattr(line, "product_uom") and line.product_uom else ""
                ),
                "priceUnit": float(line.price_unit or 0.0),
                "discount": float(getattr(line, "discount", 0.0) or 0.0),
                "taxes": taxes,
                "priceSubtotal": float(line.price_subtotal or 0.0),
            })

        pickings = []
        open_pickings = []
        done_pickings = []
        for pk in po.picking_ids.sorted("id", reverse=True):
            if pk.state not in ("done", "cancel"):
                open_pickings.append(pk)
            if pk.state == "done":
                done_pickings.append(pk)
            pickings.append({
                "id": pk.id,
                "name": pk.name,
                "state": pk.state,
                "stateLabel": PICKING_STATE_LABELS.get(pk.state, pk.state),
                "scheduledDate": self._sm_format_date(pk.scheduled_date),
                "dateDone": self._sm_format_date(pk.date_done),
            })

        invoices = []
        active_bills = []
        unpaid_bills = []
        paid_bills = []
        total_residual = 0.0
        for inv in po.invoice_ids.sorted("id", reverse=True):
            pstate = inv.payment_state or ""
            if inv.state != "cancel":
                active_bills.append(inv)
                if pstate in ("paid", "in_payment"):
                    paid_bills.append(inv)
                else:
                    unpaid_bills.append(inv)
                    total_residual += float(inv.amount_residual or 0.0)
            invoices.append({
                "id": inv.id,
                "name": inv.name or f"Draft Bill #{inv.id}",
                "state": inv.state,
                "paymentState": pstate,
                "paymentLabel": PAYMENT_STATE_LABELS.get(pstate, inv.state.capitalize() if inv.state else ""),
                "invoiceDate": self._sm_format_date(inv.invoice_date or inv.date),
                "amountTotal": float(inv.amount_total or 0.0),
                "amountResidual": float(inv.amount_residual or 0.0),
                "currency": inv.currency_id.name if inv.currency_id else cur,
            })

        can_write = True
        try:
            po.check_access("write")
        except Exception:
            can_write = False

        raw_note = getattr(po, "note", None) or getattr(po, "notes", None) or ""
        notes_text = html2plaintext(raw_note).strip() if raw_note else ""
        receive_pct = round((total_received / total_ordered) * 100) if total_ordered > 0 else 0

        date_order_str = self._sm_format_date(po.date_order)
        date_planned_str = self._sm_format_date(po.date_planned)
        overdue_days = 0
        if st == "purchase" and rec_st in ("pending", "partial") and date_planned_str and date_planned_str < today_str:
            try:
                overdue_days = (today_date - fields.Date.from_string(date_planned_str)).days
            except Exception:
                overdue_days = 0

        cwh_stage = getattr(po, "somot_cwh_receipt_stage", False) or ""

        # Party details: Buy From (Vendor) & Deliver To (Company / Branch / Warehouse)
        def _norm_label(val):
            return " ".join(
                (val or "").replace("—", " ").replace("–", " ").replace("-", " ").lower().split()
            )

        vendor = po.partner_id
        buy_addr = self._sm_partner_address_lines(vendor)
        buy_contact = " · ".join([x for x in (vendor.phone if vendor else "", vendor.email if vendor else "") if x])
        buy_from = {
            "name": vendor.name if vendor else "—",
            "addressLines": buy_addr,
            "summary": " · ".join([x for x in (", ".join(buy_addr), buy_contact) if x]),
            "contact": buy_contact,
            "vat": (vendor.vat or "") if vendor else "",
        }

        dest_partner = getattr(po, "dest_address_id", False) or (
            po.picking_type_id.warehouse_id.partner_id
            if (hasattr(po, "picking_type_id") and po.picking_type_id and po.picking_type_id.warehouse_id)
            else po.company_id.partner_id
        )
        company_label = po.company_id.name if po.company_id else "—"
        warehouse_name = (
            po.picking_type_id.warehouse_id.name
            if (hasattr(po, "picking_type_id") and po.picking_type_id and po.picking_type_id.warehouse_id)
            else ""
        )
        raw_wh = warehouse_name or (
            po.picking_type_id.display_name if hasattr(po, "picking_type_id") and po.picking_type_id else ""
        )
        distinct_wh = raw_wh if (raw_wh and _norm_label(raw_wh) != _norm_label(company_label)) else ""
        deliver_addr = self._sm_partner_address_lines(dest_partner)
        deliver_to = {
            "name": company_label,
            "warehouse": distinct_wh,
            "addressLines": deliver_addr,
            "summary": ", ".join(deliver_addr),
            "buyer": po.user_id.name if po.user_id else "Unassigned",
            "buyerId": po.user_id.id if po.user_id else None,
            "buyerAvatarUrl": f"/web/image/res.users/{po.user_id.id}/avatar_128" if po.user_id else "",
        }

        # Build 5-Step Odoo Purchase Order Journey + Next Step / Blocker Diagnosis
        is_cancelled = st == "cancel"
        is_confirmed = st == "purchase"
        all_bills_paid = bool(active_bills) and len(unpaid_bills) == 0 and inv_st == "invoiced"
        has_draft_bill = any(b.state == "draft" for b in active_bills)

        # Step 1: RFQ Created
        step1_sub = self._sm_format_datetime_label(po.create_date or po.date_order)
        if po.user_id:
            step1_sub = f"{step1_sub} · {po.user_id.name}" if step1_sub else po.user_id.name
        step1 = {"key": "created", "label": "RFQ Created", "status": "done", "sub": step1_sub or "Draft created"}

        # Step 2: Order Confirmed
        if is_cancelled:
            step2 = {"key": "confirmed", "label": "Order Cancelled", "status": "blocked", "sub": "Purchase order was cancelled"}
        elif is_confirmed:
            step2 = {
                "key": "confirmed",
                "label": "Order Confirmed",
                "status": "done",
                "sub": self._sm_format_datetime_label(po.date_approve or po.date_order) or "Confirmed",
            }
        elif st == "to approve":
            step2 = {"key": "confirmed", "label": "Manager Approval", "status": "current", "sub": "Waiting for approval"}
        else:
            step2 = {
                "key": "confirmed",
                "label": "Confirm Purchase Order",
                "status": "current",
                "sub": "RFQ Sent · awaiting confirmation" if st == "sent" else "Draft RFQ · not yet confirmed",
            }

        # Step 3: Warehouse Receipt
        if is_cancelled:
            step3 = {"key": "receipt", "label": "Warehouse Receipt", "status": "upcoming", "sub": "Cancelled"}
        elif not is_confirmed:
            step3 = {
                "key": "receipt",
                "label": "Warehouse Receipt",
                "status": "upcoming",
                "sub": f"Expected {date_planned_str}" if date_planned_str else "Scheduled after confirmation",
            }
        elif rec_st == "full":
            done_dt = self._sm_format_datetime_label(po.effective_date or (done_pickings[0].date_done if done_pickings else None))
            step3 = {
                "key": "receipt",
                "label": "Goods Received",
                "status": "done",
                "sub": f"{done_dt} · 100% received" if done_dt else "100% received",
            }
        elif rec_st == "partial":
            sub = f"Partially received ({receive_pct}%)"
            if cwh_stage == "backorder_dispatched":
                sub += " · Backorder dispatched"
            elif overdue_days > 0:
                sub += f" · Overdue {overdue_days}d"
            step3 = {
                "key": "receipt",
                "label": "Warehouse Receipt",
                "status": "blocked" if overdue_days > 0 else "current",
                "sub": sub,
            }
        else:
            if cwh_stage in ("dispatched", "backorder_dispatched"):
                sub = "CWH dispatched · Ready to receive"
            elif overdue_days > 0:
                sub = f"Overdue by {overdue_days} day(s) · ETA {date_planned_str}"
            elif date_planned_str:
                sub = f"Expected arrival {date_planned_str}"
            else:
                sub = "Waiting supplier delivery"
            step3 = {
                "key": "receipt",
                "label": "Warehouse Receipt",
                "status": "blocked" if overdue_days > 0 else "current",
                "sub": sub,
            }

        # Step 4: Vendor Bill
        if is_cancelled or not is_confirmed:
            step4 = {"key": "bill", "label": "Vendor Bill", "status": "upcoming", "sub": "After order confirmation"}
        elif inv_st == "invoiced":
            latest_bill = active_bills[0] if active_bills else None
            b_sub = f"{len(active_bills)} bill(s)"
            if has_draft_bill:
                b_sub += " · Draft bill needs posting"
            elif latest_bill:
                b_sub = f"{latest_bill.name} · {self._sm_format_date(latest_bill.invoice_date or latest_bill.date)}"
            step4 = {
                "key": "bill",
                "label": "Vendor Bill",
                "status": "current" if has_draft_bill else "done",
                "sub": b_sub,
            }
        elif inv_st == "to invoice":
            step4 = {
                "key": "bill",
                "label": "Vendor Bill",
                "status": "current" if rec_st == "full" else "upcoming",
                "sub": "Ready to create vendor bill",
            }
        else:
            step4 = {"key": "bill", "label": "Vendor Bill", "status": "upcoming", "sub": "Waiting goods receipt"}

        # Step 5: Payment Settled
        if is_cancelled or not is_confirmed or not active_bills:
            step5 = {"key": "paid", "label": "Payment Settled", "status": "upcoming", "sub": "Pending vendor bill"}
        elif all_bills_paid and not has_draft_bill:
            step5 = {"key": "paid", "label": "Payment Settled", "status": "done", "sub": "Paid in full"}
        elif paid_bills and unpaid_bills:
            step5 = {
                "key": "paid",
                "label": "Payment Settled",
                "status": "current",
                "sub": f"{len(paid_bills)}/{len(active_bills)} bills paid",
            }
        else:
            step5 = {
                "key": "paid",
                "label": "Payment Settled",
                "status": "current" if inv_st == "invoiced" and not has_draft_bill else "upcoming",
                "sub": "Draft bill not posted yet" if has_draft_bill else f"{len(unpaid_bills)} bill(s) awaiting payment",
            }

        journey = [step1, step2, step3, step4, step5]

        # Determine clear Next Step / Blocker Callout
        if is_cancelled:
            next_step = {
                "tone": "is-danger",
                "kicker": "ORDER CANCELLED",
                "note": "This order is cancelled. Open full form to reset to draft or duplicate.",
                "actionType": "open_form",
                "actionLabel": "Open Full Form",
            }
        elif st == "to approve":
            can_approve = bool(can_write and po.env.user.has_group("purchase.group_purchase_manager"))
            next_step = {
                "tone": "is-warn",
                "kicker": "WAITING APPROVAL",
                "note": "Manager approval required before supplier fulfillment can proceed.",
                "actionType": "approve" if can_approve else "open_form",
                "actionLabel": "Approve Order" if can_approve else "Awaiting Manager Approval",
            }
        elif st in ("draft", "sent"):
            next_step = {
                "tone": "is-neutral",
                "kicker": "NEXT STEP",
                "note": "Confirm this RFQ to lock pricing and generate the warehouse receipt.",
                "actionType": "confirm" if can_write else "open_form",
                "actionLabel": "Confirm Order" if can_write else "Open Full Form",
            }
        elif rec_st in ("pending", "partial") and open_pickings:
            pk_ref = open_pickings[0].name
            if overdue_days > 0:
                note = f"Receipt {pk_ref} is overdue by {overdue_days} day(s)."
                kicker = "ACTION NEEDED · OVERDUE"
                tone = "is-danger"
            elif cwh_stage in ("dispatched", "backorder_dispatched"):
                note = f"CWH has dispatched stock ({pk_ref}). Ready to validate receipt."
                kicker = "READY TO RECEIVE"
                tone = "is-brand"
            else:
                note = f"Open warehouse receipt {pk_ref} ({receive_pct}% received)."
                kicker = "NEXT STEP"
                tone = "is-neutral"
            next_step = {
                "tone": tone,
                "kicker": kicker,
                "note": note,
                "actionType": "receive",
                "actionLabel": "Receive Products",
            }
        elif inv_st == "to invoice" and can_write:
            next_step = {
                "tone": "is-neutral",
                "kicker": "NEXT STEP",
                "note": "Items are ready to be billed. Create the vendor bill to record payables.",
                "actionType": "create_bill",
                "actionLabel": "Create Vendor Bill",
            }
        elif unpaid_bills:
            first_unpaid = unpaid_bills[0]
            next_step = {
                "tone": "is-warn",
                "kicker": "WAITING PAYMENT" if not has_draft_bill else "DRAFT BILL",
                "note": f"Bill {first_unpaid.name or 'Draft'} needs {'posting' if first_unpaid.state == 'draft' else 'settlement'}.",
                "actionType": "open_bill",
                "targetId": first_unpaid.id,
                "actionLabel": "Open Vendor Bill",
            }
        else:
            next_step = {
                "tone": "is-brand",
                "kicker": "COMPLETED",
                "note": "Goods received and all vendor bills settled.",
                "actionType": "open_form",
                "actionLabel": "Open Full Form",
            }

        return {
            "id": po.id,
            "name": po.name or f"PO #{po.id}",
            "state": st,
            "stateLabel": "Locked" if (st == "purchase" and is_locked) else STATE_LABELS.get(st, st),
            "locked": is_locked,
            "starred": bool(po.priority == "1"),
            "currency": cur,
            "partnerName": vendor.name if vendor else "—",
            "partnerEmail": (vendor.email or "") if vendor else "",
            "partnerPhone": (vendor.phone or "") if vendor else "",
            "partnerRef": po.partner_ref or "",
            "origin": po.origin or "",
            "buyerName": po.user_id.name if po.user_id else "—",
            "companyName": po.company_id.name if po.company_id else "",
            "destination": po.picking_type_id.display_name if hasattr(po, "picking_type_id") and po.picking_type_id else "",
            "paymentTerms": po.payment_term_id.name if po.payment_term_id else "Standard Terms",
            "dateOrder": date_order_str,
            "datePlanned": date_planned_str,
            "overdueDays": overdue_days,
            "receiptStatus": rec_st if st == "purchase" else "",
            "receiptLabel": RECEIPT_LABELS.get(rec_st, "—") if st == "purchase" else "Not confirmed",
            "invoiceStatus": inv_st if st == "purchase" else "",
            "invoiceLabel": INVOICE_LABELS.get(inv_st, "—") if st == "purchase" else "Not confirmed",
            "amountUntaxed": float(po.amount_untaxed or 0.0),
            "amountTax": float(po.amount_tax or 0.0),
            "amountTotal": float(po.amount_total or 0.0),
            "amountResidual": round(total_residual, 2),
            "paidBillCount": len(paid_bills),
            "totalBillCount": len(active_bills),
            "receivePct": receive_pct,
            "totalOrdered": total_ordered,
            "totalReceived": total_received,
            "totalBilled": total_billed,
            "productLineCount": sum(1 for l in lines if not l.get("displayType")),
            "notes": notes_text,
            "buyFrom": buy_from,
            "deliverTo": deliver_to,
            "journey": journey,
            "nextStep": next_step,
            "lines": lines,
            "pickings": pickings,
            "invoices": invoices,
            "capabilities": {
                "canWrite": can_write,
                "canConfirm": can_write and st in ("draft", "sent"),
                "canApprove": bool(can_write and st == "to approve" and po.env.user.has_group("purchase.group_purchase_manager")),
                "canReceive": st == "purchase" and bool(open_pickings),
                "canCreateBill": can_write and st == "purchase" and inv_st == "to invoice",
                "canCancel": can_write and st in ("draft", "sent", "to approve"),
            },
        }

    @api.model
    def somot_workspace_toggle_star(self, order_id):
        po = self.browse(int(order_id)).exists()
        if not po:
            raise UserError(_("Purchase order not found."))
        po.check_access("write")
        next_val = "0" if po.priority == "1" else "1"
        po.write({"priority": next_val})
        return {"ok": True, "starred": next_val == "1"}

    @api.model
    def somot_workspace_action(self, order_id, action_name):
        po = self.browse(int(order_id)).exists()
        if not po:
            raise UserError(_("Purchase order not found."))

        if action_name == "confirm":
            po.button_confirm()
            if po.state == "to approve":
                return {"ok": True, "reload": True, "message": _("Purchase order %s submitted for manager approval.", po.name)}
            return {"ok": True, "reload": True, "message": _("Purchase order %s confirmed.", po.name)}
        if action_name == "send_rfq":
            return {"ok": True, "action": po.action_rfq_send()}
        if action_name == "approve":
            if not self.env.user.has_group("purchase.group_purchase_manager"):
                raise AccessError(_("Only a Purchase Manager can approve orders above the approval limit."))
            po.button_approve()
            return {"ok": True, "reload": True, "message": _("Purchase order %s approved.", po.name)}
        if action_name == "cancel":
            po.button_cancel()
            return {"ok": True, "reload": True, "message": _("Purchase order %s cancelled.", po.name)}
        if action_name == "receive":
            return {"ok": True, "action": po.action_view_picking()}
        if action_name == "create_bill":
            return {"ok": True, "action": po.action_create_invoice()}
        if action_name == "print_pdf":
            xmlid = (
                "purchase.action_report_purchase_order"
                if po.state == "purchase"
                else "purchase.report_purchase_quotation"
            )
            return {"ok": True, "action": self.env.ref(xmlid).report_action(po)}

        raise UserError(_("Unsupported action: %s", action_name))

    def button_cancel(self):
        if not self.env.su:
            for po in self:
                done_picks = po.picking_ids.filtered(lambda p: p.state == "done")
                if done_picks:
                    raise UserError(_(
                        "Cannot cancel %s because goods have already been received (%s). Process a stock return first.",
                        po.name, ", ".join(done_picks.mapped("name")[:3]),
                    ))
                active_bills = po.invoice_ids.filtered(lambda m: m.state in ("draft", "posted"))
                if active_bills:
                    raise UserError(_(
                        "Cannot cancel %s because vendor bill(s) exist (%s). Cancel or credit the bill(s) first.",
                        po.name, ", ".join(active_bills.mapped("name")[:3]),
                    ))
        return super().button_cancel()

    @api.model
    def somot_workspace_bulk_action(self, order_ids, action_name):
        ids = [int(i) for i in (order_ids or []) if i]
        if not ids:
            raise UserError(_("Select at least one purchase order."))
        pos = self.browse(ids).exists()
        if not pos:
            raise UserError(_("Selected purchase orders were not found."))

        if action_name == "confirm":
            eligible = pos.filtered(lambda p: p.state in ("draft", "sent"))
            if not eligible:
                raise UserError(_("None of the selected orders are in Draft or Sent status."))
            eligible.button_confirm()
            return {
                "ok": True,
                "reload": True,
                "message": _("Confirmed %s purchase order(s).", len(eligible)),
            }
        if action_name == "print_pdf":
            return {
                "ok": True,
                "action": self.env.ref("purchase.action_report_purchase_order").report_action(pos),
            }
        raise UserError(_("Unsupported bulk action: %s", action_name))

    @api.model
    def somot_workspace_save_view(self, name, config, is_default=False, shared=False):
        clean_name = (name or "").strip()
        if not clean_name:
            raise UserError(_("Please enter a name for this saved view."))
        IrFilters = self.env["ir.filters"]
        payload = json.dumps({"somot_po_workspace": True, "config": config or {}}, ensure_ascii=False)
        vals = {
            "name": clean_name,
            "model_id": "purchase.order",
            "domain": "[]",
            "context": payload,
            "is_default": bool(is_default),
        }
        if "user_ids" in IrFilters._fields:
            vals["user_ids"] = [(6, 0, [])] if shared else [(6, 0, [self.env.uid])]
        else:
            vals["user_id"] = False if shared else self.env.uid
        IrFilters.create(vals)
        return {"ok": True, "savedViews": self._sm_list_saved_views()}

    @api.model
    def somot_workspace_delete_view(self, filter_id):
        rec = self.env["ir.filters"].browse(int(filter_id)).exists()
        if rec:
            rec.unlink()
        return {"ok": True, "savedViews": self._sm_list_saved_views()}
