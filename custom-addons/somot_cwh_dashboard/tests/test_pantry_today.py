from datetime import datetime, time, timedelta
import pytz
from odoo import Command, fields
from odoo.exceptions import AccessError, ValidationError
from odoo.tests import TransactionCase, tagged, new_test_user


@tagged("post_install", "-at_install")
class TestPantryToday(TransactionCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.company=cls.env["res.company"].create({"name":"Pantry Today Central Warehouse Test","currency_id":cls.env.ref("base.PHP").id})
        cls.other_company=cls.env["res.company"].create({"name":"Pantry Today Other Test","currency_id":cls.company.currency_id.id})
        cls.warehouse=cls.env["stock.warehouse"].search([("company_id","=",cls.company.id)],limit=1)
        cls.other_warehouse=cls.env["stock.warehouse"].search([("company_id","=",cls.other_company.id)],limit=1)
        cls.buyer=new_test_user(cls.env,"pantry_today_buyer",groups="base.group_user,purchase.group_purchase_user",company_id=cls.company.id,company_ids=[Command.set(cls.company.ids)])
        cls.stock_user=new_test_user(cls.env,"pantry_today_stock",groups="base.group_user,stock.group_stock_user",company_id=cls.company.id,company_ids=[Command.set(cls.company.ids)])
        cls.outsider=new_test_user(cls.env,"pantry_today_outside",groups="base.group_user,purchase.group_purchase_user",company_id=cls.other_company.id,company_ids=[Command.set(cls.other_company.ids)])
        cls.vendor=cls.env["res.partner"].create({"name":"Pantry Today Test Supplier"})
        cls.product=cls.env["product.product"].create({"name":"Pantry Today Test Service","type":"service","purchase_method":"purchase","supplier_taxes_id":[Command.clear()]})
        cls.day=fields.Date.today()
        cls.api=cls.env["somot.pantry.today"].with_user(cls.buyer).with_context(tz="Asia/Manila",allowed_company_ids=cls.company.ids)

    def make_po(self,suffix,day=None,owner=None,company=None):
        company=company or self.company
        warehouse=self.warehouse if company==self.company else self.other_warehouse
        # Explicit Manila noon avoids UTC-midnight ambiguity.
        local=pytz.timezone("Asia/Manila").localize(datetime.combine(day or self.day,time(12)))
        due=local.astimezone(pytz.UTC).replace(tzinfo=None)
        return self.env["purchase.order"].with_company(company).create({"name":"PT-TODAY-"+suffix,"company_id":company.id,"partner_id":self.vendor.id,"currency_id":company.currency_id.id,"user_id":(owner or self.buyer).id,"picking_type_id":warehouse.in_type_id.id,"order_line":[Command.create({"product_id":self.product.id,"name":self.product.name,"product_qty":1,"product_uom_id":self.product.uom_id.id,"price_unit":10,"tax_ids":[Command.clear()],"date_planned":due})]})

    def overview(self,**kwargs):
        return self.api.overview(company_id=self.company.id,day=str(self.day),query="PT-TODAY-",**kwargs)

    def test_count_rows_search_and_pagination_use_same_scope(self):
        a=self.make_po("A");b=self.make_po("B")
        data=self.overview(bucket="buying",limit=1)
        self.assertEqual(data["total"],2)
        self.assertEqual(next(c for c in data["cards"] if c["key"]=="buying")["count"],2)
        second=self.overview(bucket="buying",limit=1,page=1)
        self.assertNotEqual(data["rows"][0]["id"],second["rows"][0]["id"])
        action=self.api.open_record("buying",a.id,company_id=self.company.id,warehouse_id=self.warehouse.id)
        self.assertEqual(action["res_model"],"purchase.order")
        self.assertEqual(action["res_id"],a.id)
        self.assertEqual(a.state,"draft")

    def test_future_excluded_overdue_retained_and_ownership_real(self):
        old=self.make_po("OLD",self.day-timedelta(days=1))
        self.make_po("FUTURE",self.day+timedelta(days=1))
        self.make_po("OTHER",owner=self.stock_user)
        rows=self.overview(bucket="buying",mode="mine")["rows"]
        self.assertEqual([r["id"] for r in rows],[old.id])
        self.assertTrue(rows[0]["overdue"])
        self.assertEqual(len(self.overview(bucket="buying")["rows"]),2)

    def test_cross_company_and_warehouse_rejected(self):
        po=self.make_po("FOREIGN",company=self.other_company,owner=self.outsider)
        with self.assertRaises(AccessError):
            self.overview(warehouse_id=self.other_warehouse.id)
        with self.assertRaises(AccessError):
            self.api.open_record("buying",po.id,company_id=self.company.id)
        with self.assertRaises(AccessError):
            self.api.with_user(self.outsider).overview(company_id=self.company.id)

    def test_stock_operator_does_not_receive_purchase_or_request_data(self):
        self.make_po("PRIVATE")
        data=self.api.with_user(self.stock_user).overview(company_id=self.company.id,day=str(self.day),query="PT-TODAY-")
        self.assertFalse(next(c for c in data["cards"] if c["key"]=="buying")["available"])
        self.assertFalse(next(c for c in data["cards"] if c["key"]=="requests")["available"])
        self.assertFalse(any(r["kind"] in ("buying","requests") for r in data["rows"]))

    def test_inputs_cannot_select_arbitrary_models_or_views(self):
        for kwargs in [{"page":-1},{"limit":500},{"bucket":"account.move"},{"mode":"sudo"},{"department":"finance"}]:
            with self.assertRaises(ValidationError):
                self.overview(**kwargs)
        with self.assertRaises(ValidationError):
            self.api.open_record("account.move",1,company_id=self.company.id)

    def test_manila_day_boundaries(self):
        day,lower,upper=self.api._selection("2026-12-15","all","all","team",0,20)
        self.assertEqual(str(lower),"2026-12-14 16:00:00")
        self.assertEqual(str(upper),"2026-12-15 16:00:00")

    def test_completed_orders_use_confirmation_date_without_posting_money(self):
        po=self.make_po("ORDERED")
        before_moves=self.env["account.move"].search_count([])
        po.button_confirm()
        data=self.overview(bucket="buying",mode="completed")
        self.assertEqual([r["id"] for r in data["rows"]],[po.id])
        self.assertEqual(self.overview(bucket="buying")["total"],0)
        self.api.open_record("buying",po.id,company_id=self.company.id)
        self.assertEqual(self.env["account.move"].search_count([]),before_moves)

    def test_pantry_menu_is_hidden_for_branch_only_users(self):
        menu=self.env.ref("somot_cwh_dashboard.menu_pantry_today_root")
        self.assertIn(menu.id,self.env["ir.ui.menu"].with_user(self.buyer)._visible_menu_ids())
        self.assertNotIn(menu.id,self.env["ir.ui.menu"].with_user(self.outsider)._visible_menu_ids())

    def test_receiving_and_manufacturing_reuse_native_records(self):
        picking=self.env["stock.picking"].with_company(self.company).create({"name":"PT-TODAY-RECEIPT","picking_type_id":self.warehouse.in_type_id.id,"location_id":self.env.ref("stock.stock_location_suppliers").id,"location_dest_id":self.warehouse.lot_stock_id.id,"scheduled_date":fields.Datetime.now()})
        stock_api=self.api.with_user(self.stock_user)
        data=stock_api.overview(company_id=self.company.id,day=str(self.day),bucket="receiving",query="PT-TODAY-")
        self.assertEqual([r["id"] for r in data["rows"]],[picking.id])
        self.assertEqual(stock_api.open_record("receiving",picking.id,company_id=self.company.id)["res_model"],"stock.picking")
        maker=new_test_user(self.env,"pantry_today_maker",groups="base.group_user,mrp.group_mrp_user",company_id=self.company.id,company_ids=[Command.set(self.company.ids)])
        product=self.env["product.product"].create({"name":"Pantry Today Manufactured Test","type":"consu","is_storable":True})
        mo=self.env["mrp.production"].with_company(self.company).create({"name":"PT-TODAY-MO","product_id":product.id,"product_qty":1,"product_uom_id":product.uom_id.id,"picking_type_id":self.warehouse.manu_type_id.id,"date_start":fields.Datetime.now()})
        maker_api=self.api.with_user(maker)
        data=maker_api.overview(company_id=self.company.id,day=str(self.day),bucket="production",query="PT-TODAY-")
        self.assertEqual([r["id"] for r in data["rows"]],[mo.id])
        self.assertEqual(maker_api.open_record("production",mo.id,company_id=self.company.id)["res_model"],"mrp.production")
        self.assertEqual(mo.state,"draft")

    def test_pending_branch_requests_are_team_work_not_invented_assignments(self):
        reviewer=new_test_user(self.env,"pantry_today_reviewer",groups="base.group_user,purchase.group_purchase_manager",company_id=self.company.id,company_ids=[Command.set(self.company.ids)])
        po=self.make_po("BRANCH",company=self.other_company,owner=self.outsider)
        request=self.env["somot.cwh.order.request"].create({"name":"PT-TODAY-REQUEST","purchase_id":po.id,"company_id":self.company.id,"branch_id":self.other_company.id})
        api=self.api.with_user(reviewer)
        data=api.overview(company_id=self.company.id,day=str(self.day),bucket="requests",query="PT-TODAY-")
        self.assertEqual([r["id"] for r in data["rows"]],[request.id])
        self.assertEqual(data["rows"][0]["owner"],"Order Management")
        self.assertEqual(api.overview(company_id=self.company.id,day=str(self.day),mode="mine",bucket="requests",query="PT-TODAY-")["total"],0)

    def test_global_priority_attention_spans_pages_and_respects_roles(self):
        old_a=self.make_po("ATT-A",self.day-timedelta(days=2))
        old_b=self.make_po("ATT-B",self.day-timedelta(days=1))
        page1=self.overview(bucket="buying",limit=1,page=0)
        self.assertEqual(page1["today"],str(fields.Date.context_today(self.api)))
        self.assertEqual(page1["all_total"],2)
        self.assertEqual(page1["attention_total"],2)
        self.assertEqual({r["id"] for r in page1["attention"]},{old_a.id,old_b.id})
        self.assertEqual(page1["rows"][0]["status_tone"],"danger")
        stock_data=self.api.with_user(self.stock_user).overview(company_id=self.company.id,day=str(self.day),query="PT-TODAY-")
        self.assertEqual(stock_data["attention_total"],0)
        self.assertEqual(stock_data["attention"],[])

    def test_paired_all_my_counts_and_quick_action_guards(self):
        self.make_po("MINE",owner=self.buyer)
        self.make_po("THEIRS",owner=self.stock_user)
        data=self.overview(bucket="buying",mode="team")
        buying=next(c for c in data["cards"] if c["key"]=="buying")
        self.assertEqual(buying["all_count"],2)
        self.assertEqual(buying["my_count"],1)
        self.assertTrue(buying["my_available"])
        self.assertEqual(data["team_total"],2)
        self.assertEqual(data["my_total"],1)
        self.assertEqual([a["key"] for a in data["quick_actions"]],["purchase"])
        act=self.api.open_new("purchase",company_id=self.company.id,warehouse_id=self.warehouse.id)
        self.assertEqual(act["res_model"],"purchase.order")
        with self.assertRaises(AccessError):
            self.api.open_new("production",company_id=self.company.id)
        with self.assertRaises(ValidationError):
            self.api.open_new("account.move",company_id=self.company.id)

    def test_guided_step_progress_and_daily_completion_summary(self):
        open_po=self.make_po("STEP-OPEN",self.day-timedelta(days=1))
        done_po=self.make_po("STEP-DONE",self.day)
        done_po.button_confirm()
        data=self.overview(bucket="buying",mode="team")
        self.assertEqual(data["progress"]["done"],1)
        self.assertEqual(data["progress"]["open"],1)
        self.assertEqual(data["progress"]["total"],2)
        self.assertEqual(data["progress"]["percent"],50)
        row=data["rows"][0]
        self.assertEqual(row["id"],open_po.id)
        self.assertEqual(row["title"],self.vendor.display_name)
        self.assertEqual((row["step"],row["steps"]),(1,3))
        self.assertEqual(row["due_human"],"Late 1 day")
        self.assertTrue(row["step_label"])

    def test_board_partitions_native_states_and_done_without_mutation(self):
        draft = self.make_po("BOARD-DRAFT")
        sent = self.make_po("BOARD-SENT")
        sent.write({"state": "sent"})
        done = self.make_po("BOARD-DONE")
        done.button_confirm()
        before = self.env["account.move"].search_count([])
        data = self.api.work_board(company_id=self.company.id, day=str(self.day), query="PT-TODAY-BOARD-")
        columns = {c["key"]: c for c in data["columns"]}
        self.assertEqual([r["id"] for r in columns["needs"]["rows"]], [draft.id])
        self.assertEqual([r["id"] for r in columns["waiting"]["rows"]], [sent.id])
        self.assertEqual([r["id"] for r in columns["done"]["rows"]], [done.id])
        self.assertEqual(columns["progress"]["total"], 0)
        self.assertEqual(self.env["account.move"].search_count([]), before)
        self.assertEqual(draft.state, "draft")
        self.assertEqual(columns["needs"]["rows"][0]["owner_id"], self.buyer.id)

    def test_board_pagination_role_and_input_guards(self):
        for idx in range(13):
            self.make_po("BOARD-PAGE-%02d" % idx)
        data = self.api.work_board(company_id=self.company.id, day=str(self.day), query="PT-TODAY-BOARD-PAGE-")
        col = data["columns"][0]
        self.assertEqual(col["total"], 13)
        self.assertEqual(len(col["rows"]), 12)
        second = self.api.work_board(company_id=self.company.id, day=str(self.day), query="PT-TODAY-BOARD-PAGE-", pages={"needs": 1})
        self.assertEqual(len(second["columns"][0]["rows"]), 1)
        self.assertFalse({r["id"] for r in col["rows"]} & {r["id"] for r in second["columns"][0]["rows"]})
        stock = self.api.with_user(self.stock_user).work_board(company_id=self.company.id, day=str(self.day), query="PT-TODAY-BOARD-PAGE-")
        self.assertTrue(all(c["total"] == 0 for c in stock["columns"]))
        for kwargs in [{"pages": {"needs": -1}}, {"pages": {"admin": 1}}, {"bucket": "sudo"}]:
            with self.assertRaises(ValidationError):
                self.api.work_board(company_id=self.company.id, **kwargs)

    def test_branch_readiness_respects_role_and_company(self):
        data = self.api.with_user(self.stock_user).branch_readiness(company_id=self.company.id)
        self.assertFalse(data["available"])
        self.assertEqual(data["branches"], [])
        with self.assertRaises(AccessError):
            self.api.with_user(self.outsider).branch_readiness(company_id=self.company.id)

    def test_branch_readiness_does_not_invent_kitchen_or_receipt_completion(self):
        seller = new_test_user(self.env, "pantry_today_seller", groups="base.group_user,sales_team.group_sale_salesman", company_id=self.company.id, company_ids=[Command.set(self.company.ids)])
        so = self.env["sale.order"].with_company(self.company).create({"name": "PT-TODAY-READINESS", "user_id": seller.id, "partner_id": self.vendor.id, "company_id": self.company.id, "warehouse_id": self.warehouse.id, "order_line": [Command.create({"product_id": self.product.id, "name": self.product.name, "product_uom_qty": 1, "price_unit": 10, "tax_ids": [Command.clear()]})]})
        so.action_confirm()
        api = self.api.with_user(seller)
        data = api.branch_readiness(company_id=self.company.id, day=str(self.day))
        branch = next(b for b in data["branches"] if b["id"] == self.vendor.id)
        self.assertEqual(branch["orders"], 1)
        self.assertTrue(all(s["state"] == "unknown" for s in branch["milestones"]))
        self.assertEqual(api.open_record("sale", so.id, company_id=self.company.id)["res_id"], so.id)
        self.assertEqual(so.state, "sale")

    def test_personal_work_uses_real_assignment_and_scoped_completion(self):
        self.make_po("PERSONAL-MINE",owner=self.buyer)
        self.make_po("PERSONAL-OTHER",owner=self.stock_user)
        done=self.make_po("PERSONAL-DONE",owner=self.stock_user)
        done.button_confirm()
        mine=self.api.personal_work(company_id=self.company.id,day=str(self.day),query="PT-TODAY-PERSONAL-")
        self.assertEqual(mine["total"],1)
        self.assertEqual(mine["completion"],{"done":0,"total":1})
        team=self.api.personal_work(company_id=self.company.id,day=str(self.day),mode="team",query="PT-TODAY-PERSONAL-")
        self.assertEqual(team["total"],2)
        self.assertEqual(team["completion"],{"done":1,"total":3})
        self.assertTrue(all(r["owner_id"]==self.buyer.id for r in mine["rows"]))

    def test_personal_work_rejects_foreign_company_and_invalid_scope(self):
        with self.assertRaises(AccessError):
            self.api.with_user(self.outsider).personal_work(company_id=self.company.id)
        with self.assertRaises(ValidationError):
            self.api.personal_work(company_id=self.company.id,mode="all_users")
