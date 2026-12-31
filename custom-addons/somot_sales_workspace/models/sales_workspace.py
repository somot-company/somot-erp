import json
from collections import defaultdict
from datetime import datetime, timedelta

from odoo import _, api, fields, models
from odoo.exceptions import UserError
from odoo.tools import html2plaintext


SO_STATE_LABELS = {
    "draft": "Quotation",
    "sent": "Quotation Sent",
    "sale": "Sales Order",
    "cancel": "Cancelled",
}

DELIVERY_LABELS = {
    "pending": "Not Delivered",
    "started": "In Progress",
    "partial": "Partial",
    "full": "Delivered",
}

INVOICE_LABELS = {
    "no": "Nothing to Invoice",
    "to invoice": "To Invoice",
    "invoiced": "Fully Invoiced",
    "upselling": "Upselling",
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


class SaleOrderWorkspace(models.Model):
    _inherit = "sale.order"

    somot_priority = fields.Selection(
        [("0", "Normal"), ("1", "Urgent")],
        string="Workspace Priority",
        default="0",
        index=True,
        copy=False,
    )

    def _sm_so_format_date(self, val):
        if not val:
            return ""
        if isinstance(val, datetime):
            return fields.Datetime.context_timestamp(self, val).strftime("%Y-%m-%d")
        return str(val)[:10]

    def _sm_so_format_datetime_label(self, val):
        if not val:
            return ""
        if isinstance(val, datetime):
            dt = fields.Datetime.context_timestamp(self, val)
            return dt.strftime("%d %b %Y · %H:%M")
        return str(val)[:10]

    def _sm_so_partner_address_lines(self, partner):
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

    def _sm_so_allowed_domain(self, date_from=None, date_to=None, company_id=None):
        domain = []
        if company_id:
            domain.append(("company_id", "=", int(company_id)))
        if date_from:
            domain.append(("date_order", ">=", f"{date_from} 00:00:00"))
        if date_to:
            domain.append(("date_order", "<=", f"{date_to} 23:59:59"))
        return domain

    def _sm_so_list_saved_views(self):
        IrFilters = self.env["ir.filters"]
        uid = self.env.uid
        if "user_ids" in IrFilters._fields:
            dom = [
                ("model_id", "=", "sale.order"),
                "|",
                ("user_ids", "=", False),
                ("user_ids", "in", [uid]),
            ]
        else:
            dom = [
                ("model_id", "=", "sale.order"),
                "|",
                ("user_id", "=", False),
                ("user_id", "=", uid),
            ]
        recs = IrFilters.search(dom, order="is_default desc, name asc")
        out = []
        for rec in recs:
            raw_ctx = rec.context or ""
            if "somot_so_workspace" not in raw_ctx:
                continue
            try:
                parsed = json.loads(raw_ctx)
            except Exception:
                continue
            if not isinstance(parsed, dict) or not parsed.get("somot_so_workspace"):
                continue
            if "user_ids" in IrFilters._fields:
                is_shared = not bool(rec.user_ids)
                can_delete = (uid in rec.user_ids.ids) or self.env.user.has_group("sales_team.group_sale_manager")
            else:
                is_shared = not bool(rec.user_id)
                can_delete = (rec.user_id.id == uid) or self.env.user.has_group("sales_team.group_sale_manager")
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
    def somot_sales_workspace_overview(self, date_from=None, date_to=None, company_id=None, limit=500):
        domain = self._sm_so_allowed_domain(date_from=date_from, date_to=date_to, company_id=company_id)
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
        customer_map = {}
        salesperson_map = {}
        daily_sales = defaultdict(float)

        total_sales = 0.0
        confirmed_count = 0
        quote_count = 0
        quote_amount = 0.0
        to_deliver_count = 0
        to_deliver_amount = 0.0
        to_invoice_count = 0
        to_invoice_amount = 0.0

        has_draft_inv_field = "somot_has_draft_invoice" in self._fields
        has_auto_po = "auto_purchase_order_id" in self._fields
        has_act_exc = "activity_exception_decoration" in self._fields

        rows = []
        for so in orders:
            st = so.state or "draft"
            is_locked = bool(getattr(so, "locked", False))
            amt_total = float(so.amount_total or 0.0)
            amt_untaxed = float(so.amount_untaxed or 0.0)
            amt_tax = float(so.amount_tax or 0.0)
            del_st = getattr(so, "delivery_status", False) or ""
            inv_st = so.invoice_status or "no"
            order_date = self._sm_so_format_date(so.date_order)
            planned_date = self._sm_so_format_date(so.commitment_date or so.expected_date)
            validity_date = self._sm_so_format_date(so.validity_date)

            is_overdue = bool(
                st == "sale"
                and del_st in ("pending", "started", "partial")
                and planned_date
                and planned_date < today_str
            )
            is_expired_quote = bool(
                st in ("draft", "sent")
                and ((validity_date and validity_date < today_str) or (not validity_date and order_date and order_date < today_str))
            )
            has_draft_inv = bool(has_draft_inv_field and getattr(so, "somot_has_draft_invoice", False))
            is_intercompany = bool(has_auto_po and getattr(so, "auto_purchase_order_id", False))
            has_warning = bool(has_act_exc and getattr(so, "activity_exception_decoration", False))
            starred = bool(so.somot_priority == "1")
            is_mine = bool(so.user_id and so.user_id.id == uid)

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

            if so.partner_id:
                customer_map[so.partner_id.id] = so.partner_id.name
            if so.user_id:
                salesperson_map[so.user_id.id] = so.user_id.name

            if st != "cancel":
                if st == "sale":
                    total_sales += amt_total
                    confirmed_count += 1
                    if order_date:
                        daily_sales[order_date] += amt_total
                if st in ("draft", "sent"):
                    quote_count += 1
                    quote_amount += amt_total
                if st == "sale" and del_st in ("pending", "started", "partial"):
                    to_deliver_count += 1
                    to_deliver_amount += amt_total
                if st == "sale" and inv_st == "to invoice":
                    to_invoice_count += 1
                    to_invoice_amount += amt_total

            prod_lines = [l for l in so.order_line if not l.display_type]
            preview_names = [l.product_id.display_name or l.name or "" for l in prod_lines[:2]]
            product_preview = ", ".join([n for n in preview_names if n])
            if len(prod_lines) > 2:
                product_preview = f"{product_preview} +{len(prod_lines) - 2}"

            rows.append({
                "id": so.id,
                "name": so.name or f"SO #{so.id}",
                "state": st,
                "stateLabel": "Locked" if (st == "sale" and is_locked) else SO_STATE_LABELS.get(st, st),
                "locked": is_locked,
                "starred": starred,
                "isMine": is_mine,
                "isIntercompany": is_intercompany,
                "hasDraftInvoice": has_draft_inv,
                "isExpiredQuote": is_expired_quote,
                "lateDelivery": is_overdue,
                "hasWarning": has_warning,
                "partnerId": so.partner_id.id if so.partner_id else None,
                "partnerName": so.partner_id.name if so.partner_id else "—",
                "clientOrderRef": so.client_order_ref or "",
                "origin": so.origin or "",
                "salespersonId": so.user_id.id if so.user_id else None,
                "salespersonName": so.user_id.name if so.user_id else "Unassigned",
                "companyId": so.company_id.id if so.company_id else None,
                "companyName": so.company_id.name if so.company_id else "",
                "currency": so.currency_id.name if so.currency_id else primary_currency,
                "dateOrder": order_date,
                "orderMonth": order_month,
                "orderMonthLabel": order_month_label,
                "orderQuarter": order_quarter,
                "orderYear": order_year or "No Date",
                "datePlanned": planned_date,
                "validityDate": validity_date,
                "isOverdue": is_overdue,
                "deliveryStatus": del_st if st == "sale" else "",
                "deliveryLabel": DELIVERY_LABELS.get(del_st, "") if st == "sale" else "",
                "invoiceStatus": inv_st if st == "sale" else "",
                "invoiceLabel": INVOICE_LABELS.get(inv_st, "") if st == "sale" else "",
                "amountUntaxed": amt_untaxed,
                "amountTax": amt_tax,
                "amountTotal": amt_total,
                "lineCount": len(prod_lines),
                "pickingCount": len(so.picking_ids.filtered(lambda p: p.state != "cancel")),
                "invoiceCount": len(so.invoice_ids.filtered(lambda m: m.state != "cancel")),
                "productPreview": product_preview,
            })

        spark_days = []
        if daily_sales:
            end_dt = fields.Date.from_string(max(daily_sales.keys()))
            start_dt = end_dt - timedelta(days=13)
            cur = start_dt
            while cur <= end_dt:
                ds = cur.isoformat()
                spark_days.append({"date": ds, "in_amount": round(daily_sales.get(ds, 0.0), 2)})
                cur += timedelta(days=1)

        customers = [{"id": cid, "name": cname} for cid, cname in sorted(customer_map.items(), key=lambda x: x[1].lower())]
        salespeople = [{"id": sid, "name": sname} for sid, sname in sorted(salesperson_map.items(), key=lambda x: x[1].lower())]

        return {
            "currency": primary_currency,
            "multiCompany": len(companies) > 1,
            "companies": companies,
            "customers": customers,
            "salespeople": salespeople,
            "savedViews": self._sm_so_list_saved_views(),
            "hasIntercompanyFeatures": has_auto_po,
            "totalMatching": total_matching,
            "kpis": {
                "totalSales": round(total_sales, 2),
                "confirmedCount": confirmed_count,
                "orderCount": len(rows),
                "quoteCount": quote_count,
                "quoteAmount": round(quote_amount, 2),
                "toDeliverCount": to_deliver_count,
                "toDeliverAmount": round(to_deliver_amount, 2),
                "toInvoiceCount": to_invoice_count,
                "toInvoiceAmount": round(to_invoice_amount, 2),
                "sparkDays": spark_days,
            },
            "orders": rows,
        }

    @api.model
    def somot_sales_workspace_detail(self, order_id):
        so = self.browse(int(order_id)).exists()
        if not so:
            raise UserError(_("Sales order not found."))
        so.check_access("read")

        st = so.state or "draft"
        is_locked = bool(getattr(so, "locked", False))
        del_st = getattr(so, "delivery_status", False) or ""
        inv_st = so.invoice_status or "no"
        cur = so.currency_id.name if so.currency_id else (self.env.company.currency_id.name or "PHP")
        today_date = fields.Date.context_today(self)
        today_str = today_date.isoformat()

        lines = []
        total_ordered = 0.0
        total_delivered = 0.0
        total_invoiced = 0.0
        for line in so.order_line:
            if line.display_type:
                lines.append({
                    "id": line.id,
                    "displayType": line.display_type,
                    "name": line.name or "",
                })
                continue
            qty = float(line.product_uom_qty or 0.0)
            q_del = float(line.qty_delivered or 0.0)
            q_inv = float(line.qty_invoiced or 0.0)
            total_ordered += qty
            total_delivered += q_del
            total_invoiced += q_inv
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
                "qtyDelivered": q_del,
                "qtyInvoiced": q_inv,
                "uom": line.product_uom_id.name if hasattr(line, "product_uom_id") and line.product_uom_id else "",
                "priceUnit": float(line.price_unit or 0.0),
                "discount": float(getattr(line, "discount", 0.0) or 0.0),
                "taxes": taxes,
                "priceSubtotal": float(line.price_subtotal or 0.0),
            })

        pickings = []
        open_pickings = []
        done_pickings = []
        for pk in so.picking_ids.sorted("id", reverse=True):
            if pk.state not in ("done", "cancel"):
                open_pickings.append(pk)
            if pk.state == "done":
                done_pickings.append(pk)
            pickings.append({
                "id": pk.id,
                "name": pk.name,
                "state": pk.state,
                "stateLabel": PICKING_STATE_LABELS.get(pk.state, pk.state),
                "scheduledDate": self._sm_so_format_date(pk.scheduled_date),
                "dateDone": self._sm_so_format_date(pk.date_done),
            })

        invoices = []
        active_invoices = []
        draft_invoices = []
        unpaid_invoices = []
        paid_invoices = []
        total_residual = 0.0
        for inv in so.invoice_ids.sorted("id", reverse=True):
            pstate = inv.payment_state or ""
            if inv.state != "cancel":
                active_invoices.append(inv)
                if inv.state == "draft":
                    draft_invoices.append(inv)
                if pstate in ("paid", "in_payment"):
                    paid_invoices.append(inv)
                else:
                    unpaid_invoices.append(inv)
                    total_residual += float(inv.amount_residual or 0.0)
            invoices.append({
                "id": inv.id,
                "name": inv.name or f"Draft Invoice #{inv.id}",
                "state": inv.state,
                "paymentState": pstate,
                "paymentLabel": PAYMENT_STATE_LABELS.get(pstate, inv.state.capitalize() if inv.state else ""),
                "invoiceDate": self._sm_so_format_date(inv.invoice_date or inv.date),
                "amountTotal": float(inv.amount_total or 0.0),
                "amountResidual": float(inv.amount_residual or 0.0),
                "currency": inv.currency_id.name if inv.currency_id else cur,
            })

        source_purchase = None
        if "auto_purchase_order_id" in so._fields and so.auto_purchase_order_id:
            try:
                src_po = so.auto_purchase_order_id
                src_po.check_access("read")
                source_purchase = {
                    "id": src_po.id,
                    "name": src_po.name,
                    "companyName": src_po.company_id.name if src_po.company_id else "",
                }
            except Exception:
                source_purchase = None

        can_write = True
        try:
            so.check_access("write")
        except Exception:
            can_write = False

        raw_note = getattr(so, "note", None) or ""
        notes_text = html2plaintext(raw_note).strip() if raw_note else ""
        deliver_pct = round((total_delivered / total_ordered) * 100) if total_ordered > 0 else 0

        date_order_str = self._sm_so_format_date(so.date_order)
        date_planned_str = self._sm_so_format_date(so.commitment_date or so.expected_date)
        overdue_days = 0
        if st == "sale" and del_st in ("pending", "started", "partial") and date_planned_str and date_planned_str < today_str:
            try:
                overdue_days = (today_date - fields.Date.from_string(date_planned_str)).days
            except Exception:
                overdue_days = 0

        def _norm_label(val):
            return " ".join(
                (val or "").replace("—", " ").replace("–", " ").replace("-", " ").lower().split()
            )

        # Party details: Sell From (Company / Warehouse / Salesperson) & Deliver To (Customer / Shipping)
        company_label = so.company_id.name if so.company_id else "—"
        warehouse_name = so.warehouse_id.name if (hasattr(so, "warehouse_id") and so.warehouse_id) else ""
        distinct_wh = warehouse_name if (warehouse_name and _norm_label(warehouse_name) != _norm_label(company_label)) else ""
        sell_partner = (
            so.warehouse_id.partner_id
            if (hasattr(so, "warehouse_id") and so.warehouse_id and so.warehouse_id.partner_id)
            else so.company_id.partner_id
        )
        sell_addr = self._sm_so_partner_address_lines(sell_partner)
        sell_from = {
            "name": company_label,
            "warehouse": distinct_wh,
            "addressLines": sell_addr,
            "summary": ", ".join(sell_addr),
            "salesperson": so.user_id.name if so.user_id else "Unassigned",
            "salespersonId": so.user_id.id if so.user_id else None,
            "salespersonAvatarUrl": f"/web/image/res.users/{so.user_id.id}/avatar_128" if so.user_id else "",
        }

        customer = so.partner_id
        ship_partner = getattr(so, "partner_shipping_id", False) or customer
        deliver_addr = self._sm_so_partner_address_lines(ship_partner)
        cust_contact = " · ".join([x for x in (customer.phone if customer else "", customer.email if customer else "") if x])
        deliver_to = {
            "name": customer.name if customer else "—",
            "addressLines": deliver_addr,
            "summary": " · ".join([x for x in (", ".join(deliver_addr), cust_contact) if x]),
            "contact": cust_contact,
            "vat": (customer.vat or "") if customer else "",
        }

        # Build 5-Step Odoo Sales Order Journey + Next Step / Blocker Diagnosis
        is_cancelled = st == "cancel"
        is_confirmed = st == "sale"
        has_draft_invoice = bool(draft_invoices) or bool(getattr(so, "somot_has_draft_invoice", False))
        all_invoices_paid = bool(active_invoices) and len(unpaid_invoices) == 0 and inv_st == "invoiced"

        # Step 1: Quotation Created
        step1_sub = self._sm_so_format_datetime_label(so.create_date or so.date_order)
        if so.user_id:
            step1_sub = f"{step1_sub} · {so.user_id.name}" if step1_sub else so.user_id.name
        step1 = {"key": "created", "label": "Quotation Created", "status": "done", "sub": step1_sub or "Draft created"}

        # Step 2: Order Confirmed
        if is_cancelled:
            step2 = {"key": "confirmed", "label": "Order Cancelled", "status": "blocked", "sub": "Sales order was cancelled"}
        elif is_confirmed:
            step2 = {
                "key": "confirmed",
                "label": "Order Confirmed",
                "status": "done",
                "sub": self._sm_so_format_datetime_label(so.date_order) or "Confirmed",
            }
        else:
            step2 = {
                "key": "confirmed",
                "label": "Confirm Sales Order",
                "status": "current",
                "sub": "Quotation Sent · awaiting confirmation" if st == "sent" else "Draft Quotation · not yet confirmed",
            }

        # Step 3: Delivery
        if is_cancelled:
            step3 = {"key": "delivery", "label": "Delivery", "status": "upcoming", "sub": "Cancelled"}
        elif not is_confirmed:
            step3 = {
                "key": "delivery",
                "label": "Delivery",
                "status": "upcoming",
                "sub": f"Scheduled {date_planned_str}" if date_planned_str else "Scheduled after confirmation",
            }
        elif del_st == "full":
            done_dt = self._sm_so_format_datetime_label(so.effective_date or (done_pickings[0].date_done if done_pickings else None))
            step3 = {
                "key": "delivery",
                "label": "Goods Delivered",
                "status": "done",
                "sub": f"{done_dt} · 100% delivered" if done_dt else "100% delivered",
            }
        elif del_st in ("partial", "started"):
            sub = f"Partially delivered ({deliver_pct}%)" if del_st == "partial" else "Delivery in progress"
            if overdue_days > 0:
                sub += f" · Overdue {overdue_days}d"
            step3 = {
                "key": "delivery",
                "label": "Delivery",
                "status": "blocked" if overdue_days > 0 else "current",
                "sub": sub,
            }
        else:
            if overdue_days > 0:
                sub = f"Overdue by {overdue_days} day(s) · Target {date_planned_str}"
            elif date_planned_str:
                sub = f"Scheduled delivery {date_planned_str}"
            else:
                sub = "Waiting warehouse dispatch"
            step3 = {
                "key": "delivery",
                "label": "Delivery",
                "status": "blocked" if overdue_days > 0 else "current",
                "sub": sub,
            }

        # Step 4: Customer Invoice
        if is_cancelled or not is_confirmed:
            step4 = {"key": "invoice", "label": "Customer Invoice", "status": "upcoming", "sub": "After order confirmation"}
        elif has_draft_invoice:
            first_draft = draft_invoices[0] if draft_invoices else None
            step4 = {
                "key": "invoice",
                "label": "Customer Invoice",
                "status": "current",
                "sub": f"{first_draft.name or 'Draft Invoice'} · needs posting" if first_draft else "Draft invoice needs posting",
            }
        elif inv_st == "invoiced":
            latest_inv = active_invoices[0] if active_invoices else None
            i_sub = (
                f"{latest_inv.name} · {self._sm_so_format_date(latest_inv.invoice_date or latest_inv.date)}"
                if latest_inv
                else f"{len(active_invoices)} invoice(s)"
            )
            step4 = {
                "key": "invoice",
                "label": "Customer Invoice",
                "status": "done",
                "sub": i_sub,
            }
        elif inv_st == "to invoice":
            step4 = {
                "key": "invoice",
                "label": "Customer Invoice",
                "status": "current" if del_st == "full" else "upcoming",
                "sub": "Ready to create customer invoice",
            }
        else:
            step4 = {"key": "invoice", "label": "Customer Invoice", "status": "upcoming", "sub": "Waiting delivery"}

        # Step 5: Payment Settled
        if is_cancelled or not is_confirmed or not active_invoices:
            step5 = {"key": "paid", "label": "Payment Settled", "status": "upcoming", "sub": "Pending customer invoice"}
        elif all_invoices_paid and not has_draft_invoice:
            step5 = {"key": "paid", "label": "Payment Settled", "status": "done", "sub": "Paid in full"}
        elif paid_invoices and unpaid_invoices:
            step5 = {
                "key": "paid",
                "label": "Payment Settled",
                "status": "current",
                "sub": f"{len(paid_invoices)}/{len(active_invoices)} invoices paid",
            }
        else:
            step5 = {
                "key": "paid",
                "label": "Payment Settled",
                "status": "current" if inv_st == "invoiced" and not has_draft_invoice else "upcoming",
                "sub": "Draft invoice not posted yet" if has_draft_invoice else f"{len(unpaid_invoices)} invoice(s) awaiting payment",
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
        elif st in ("draft", "sent"):
            next_step = {
                "tone": "is-neutral",
                "kicker": "NEXT STEP",
                "note": "Confirm this quotation to lock pricing and generate the delivery order.",
                "actionType": "confirm" if can_write else "open_form",
                "actionLabel": "Confirm Order" if can_write else "Open Full Form",
            }
        elif del_st in ("pending", "started", "partial") and open_pickings:
            pk_ref = open_pickings[0].name
            if overdue_days > 0:
                note = f"Delivery {pk_ref} is overdue by {overdue_days} day(s)."
                kicker = "ACTION NEEDED · OVERDUE"
                tone = "is-danger"
            else:
                note = f"Open warehouse delivery {pk_ref} ({deliver_pct}% delivered)."
                kicker = "NEXT STEP"
                tone = "is-neutral"
            next_step = {
                "tone": tone,
                "kicker": kicker,
                "note": note,
                "actionType": "deliver",
                "actionLabel": "Deliver Products",
            }
        elif has_draft_invoice and draft_invoices:
            first_draft = draft_invoices[0]
            next_step = {
                "tone": "is-warn",
                "kicker": "DRAFT INVOICE",
                "note": f"Invoice {first_draft.name or 'Draft'} is ready for review and posting.",
                "actionType": "open_invoice",
                "targetId": first_draft.id,
                "actionLabel": "Open Draft Invoice",
            }
        elif inv_st == "to invoice" and can_write:
            next_step = {
                "tone": "is-neutral",
                "kicker": "NEXT STEP",
                "note": "Delivered items are ready to be invoiced. Create the customer invoice to record receivables.",
                "actionType": "create_invoice",
                "actionLabel": "Create Invoice",
            }
        elif unpaid_invoices:
            first_unpaid = unpaid_invoices[0]
            next_step = {
                "tone": "is-warn",
                "kicker": "WAITING PAYMENT",
                "note": f"Invoice {first_unpaid.name or 'Draft'} is awaiting customer settlement.",
                "actionType": "open_invoice",
                "targetId": first_unpaid.id,
                "actionLabel": "Open Customer Invoice",
            }
        else:
            next_step = {
                "tone": "is-brand",
                "kicker": "COMPLETED",
                "note": "Goods delivered and all customer invoices settled.",
                "actionType": "open_form",
                "actionLabel": "Open Full Form",
            }

        return {
            "id": so.id,
            "name": so.name or f"SO #{so.id}",
            "state": st,
            "stateLabel": "Locked" if (st == "sale" and is_locked) else SO_STATE_LABELS.get(st, st),
            "locked": is_locked,
            "starred": bool(so.somot_priority == "1"),
            "currency": cur,
            "partnerName": customer.name if customer else "—",
            "partnerEmail": (customer.email or "") if customer else "",
            "partnerPhone": (customer.phone or "") if customer else "",
            "clientOrderRef": so.client_order_ref or "",
            "origin": so.origin or "",
            "salespersonName": so.user_id.name if so.user_id else "—",
            "companyName": company_label,
            "warehouse": warehouse_name,
            "paymentTerms": so.payment_term_id.name if so.payment_term_id else "Standard Terms",
            "dateOrder": date_order_str,
            "datePlanned": date_planned_str,
            "overdueDays": overdue_days,
            "deliveryStatus": del_st if st == "sale" else "",
            "deliveryLabel": DELIVERY_LABELS.get(del_st, "—") if st == "sale" else "Not confirmed",
            "invoiceStatus": inv_st if st == "sale" else "",
            "invoiceLabel": INVOICE_LABELS.get(inv_st, "—") if st == "sale" else "Not confirmed",
            "amountUntaxed": float(so.amount_untaxed or 0.0),
            "amountTax": float(so.amount_tax or 0.0),
            "amountTotal": float(so.amount_total or 0.0),
            "amountResidual": round(total_residual, 2),
            "paidInvoiceCount": len(paid_invoices),
            "totalInvoiceCount": len(active_invoices),
            "deliverPct": deliver_pct,
            "totalOrdered": total_ordered,
            "totalDelivered": total_delivered,
            "totalInvoiced": total_invoiced,
            "productLineCount": sum(1 for l in lines if not l.get("displayType")),
            "notes": notes_text,
            "sellFrom": sell_from,
            "deliverTo": deliver_to,
            "journey": journey,
            "nextStep": next_step,
            "lines": lines,
            "pickings": pickings,
            "invoices": invoices,
            "sourcePurchase": source_purchase,
            "capabilities": {
                "canWrite": can_write,
                "canConfirm": can_write and st in ("draft", "sent"),
                "canDeliver": st == "sale" and bool(open_pickings),
                "canOpenDraftInvoice": has_draft_invoice and bool(draft_invoices),
                "canCreateInvoice": can_write and st == "sale" and inv_st == "to invoice" and not has_draft_invoice,
                "canCancel": can_write and st in ("draft", "sent"),
            },
        }

    @api.model
    def somot_sales_workspace_toggle_star(self, order_id):
        so = self.browse(int(order_id)).exists()
        if not so:
            raise UserError(_("Sales order not found."))
        so.check_access("write")
        next_val = "0" if so.somot_priority == "1" else "1"
        so.write({"somot_priority": next_val})
        return {"ok": True, "starred": next_val == "1"}

    @api.model
    def somot_sales_workspace_action(self, order_id, action_name):
        so = self.browse(int(order_id)).exists()
        if not so:
            raise UserError(_("Sales order not found."))

        if action_name == "confirm":
            so.action_confirm()
            return {"ok": True, "reload": True, "message": _("Sales order %s confirmed.", so.name)}
        if action_name == "send_quote":
            return {"ok": True, "action": so.action_quotation_send()}
        if action_name == "cancel":
            so.action_cancel()
            return {"ok": True, "reload": True, "message": _("Sales order %s cancelled.", so.name)}
        if action_name == "deliver":
            return {"ok": True, "action": so.action_view_delivery()}
        if action_name == "open_draft_invoice":
            if hasattr(so, "action_somot_open_draft_invoice"):
                return {"ok": True, "action": so.action_somot_open_draft_invoice()}
            draft = so.invoice_ids.filtered(lambda m: m.state == "draft")[:1]
            if draft:
                return {
                    "ok": True,
                    "action": {
                        "type": "ir.actions.act_window",
                        "res_model": "account.move",
                        "res_id": draft.id,
                        "views": [[False, "form"]],
                        "target": "current",
                    },
                }
            raise UserError(_("No draft invoice found for %s.", so.name))
        if action_name == "create_invoice":
            action = self.env["ir.actions.actions"]._for_xml_id("sale.action_view_sale_advance_payment_inv")
            ctx = dict(self.env.context)
            ctx.update({
                "active_model": "sale.order",
                "active_id": so.id,
                "active_ids": [so.id],
            })
            action["context"] = ctx
            return {"ok": True, "action": action}
        if action_name == "print_pdf":
            return {"ok": True, "action": self.env.ref("sale.action_report_saleorder").report_action(so)}

        raise UserError(_("Unsupported action: %s", action_name))

    @api.model
    def somot_sales_workspace_bulk_action(self, order_ids, action_name):
        ids = [int(i) for i in (order_ids or []) if i]
        if not ids:
            raise UserError(_("Select at least one sales order."))
        orders = self.browse(ids).exists()
        if not orders:
            raise UserError(_("Selected sales orders were not found."))

        if action_name == "confirm":
            eligible = orders.filtered(lambda o: o.state in ("draft", "sent"))
            if not eligible:
                raise UserError(_("None of the selected orders are in Draft or Sent status."))
            eligible.action_confirm()
            return {
                "ok": True,
                "reload": True,
                "message": _("Confirmed %s sales order(s).", len(eligible)),
            }
        if action_name == "print_pdf":
            return {
                "ok": True,
                "action": self.env.ref("sale.action_report_saleorder").report_action(orders),
            }
        raise UserError(_("Unsupported bulk action: %s", action_name))

    @api.model
    def somot_sales_workspace_save_view(self, name, config, is_default=False, shared=False):
        clean_name = (name or "").strip()
        if not clean_name:
            raise UserError(_("Please enter a name for this saved view."))
        IrFilters = self.env["ir.filters"]
        payload = json.dumps({"somot_so_workspace": True, "config": config or {}}, ensure_ascii=False)
        vals = {
            "name": clean_name,
            "model_id": "sale.order",
            "domain": "[]",
            "context": payload,
            "is_default": bool(is_default),
        }
        if "user_ids" in IrFilters._fields:
            vals["user_ids"] = [(6, 0, [])] if shared else [(6, 0, [self.env.uid])]
        else:
            vals["user_id"] = False if shared else self.env.uid
        IrFilters.create(vals)
        return {"ok": True, "savedViews": self._sm_so_list_saved_views()}

    @api.model
    def somot_sales_workspace_delete_view(self, filter_id):
        rec = self.env["ir.filters"].browse(int(filter_id)).exists()
        if rec:
            uid = self.env.uid
            is_mgr = self.env.user.has_group("sales_team.group_sale_manager")
            if "user_ids" in rec._fields:
                allowed = (uid in rec.user_ids.ids) or is_mgr
            else:
                allowed = (rec.user_id.id == uid) or is_mgr
            if not allowed:
                raise UserError(_("You do not have permission to delete this saved view."))
            rec.unlink()
        return {"ok": True, "savedViews": self._sm_so_list_saved_views()}
