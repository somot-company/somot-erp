from datetime import datetime, time, timedelta
import pytz
import json
from pathlib import Path
from odoo import api, fields, models, _
from odoo.exceptions import AccessError, ValidationError


_BOM_IMG_CACHE = None


def _load_bom_illustrations():
    global _BOM_IMG_CACHE
    if _BOM_IMG_CACHE is not None:
        return _BOM_IMG_CACHE
    base_dir = Path(__file__).parent
    recipes_file = base_dir / 'production_preview_recipes.json'
    by_pid, by_name, by_short = {}, {}, {}
    try:
        recipes = json.loads(recipes_file.read_text(encoding='utf-8'))
    except Exception:
        recipes = []
    for r in recipes:
        url = r.get('image_url') or ''
        if not url or not url.startswith('/somot_cwh_dashboard/'):
            continue
        rel = url[len('/somot_cwh_dashboard/'):]
        if not (base_dir / rel).is_file():
            continue
        key = str(r.get('key') or '')
        if key.startswith('p') and key[1:].isdigit():
            by_pid[int(key[1:])] = url
        raw_name = str(r.get('name') or '').strip()
        if raw_name:
            by_name[raw_name.lower()] = url
            by_short[raw_name.split(' - ')[0].strip().lower()] = url
    _BOM_IMG_CACHE = (by_pid, by_name, by_short)
    return _BOM_IMG_CACHE


def _bom_illustration_url(tmpl):
    if not tmpl:
        return False
    by_pid, by_name, by_short = _load_bom_illustrations()
    url = by_pid.get(tmpl.id)
    if url:
        return url
    raw_name = (tmpl.name or '').strip()
    if not raw_name:
        return False
    return by_name.get(raw_name.lower()) or by_short.get(raw_name.split(' - ')[0].strip().lower()) or False


class ProductionPlan(models.AbstractModel):
    _name = 'somot.production.plan'
    _description = 'CWH manufacturing planning workspace'

    @api.model
    def workspace(self, day=None, company_id=None, date_from=None, date_to=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        env, company, warehouses, warehouse = self.env['somot.pantry.today']._scope(company_id)
        try:
            date = fields.Date.to_date(day) if day else fields.Date.context_today(self)
            if not date:
                raise ValueError()
            start_date = fields.Date.to_date(date_from) if date_from else date
            end_date = fields.Date.to_date(date_to) if date_to else date
            if not start_date or not end_date or start_date > end_date:
                raise ValueError()
        except (ValueError, TypeError):
            raise ValidationError(_('Choose a valid planning date range.'))
        if (end_date - start_date).days > 62:
            raise ValidationError(_('Planning range cannot exceed 62 days.'))
        zone = pytz.timezone(self.env.user.tz or 'Asia/Manila')
        lower = zone.localize(datetime.combine(start_date, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper = zone.localize(datetime.combine(end_date + timedelta(days=1), time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        is_range = bool(date_from or date_to)
        if is_range:
            order_domain = [
                ('company_id', '=', company.id),
                ('state', '!=', 'cancel'),
                ('date_start', '>=', lower),
                ('date_start', '<', upper),
            ]
            row_limit = 500
        else:
            order_domain = [
                ('company_id', '=', company.id),
                ('state', '!=', 'cancel'),
                ('date_start', '<', upper),
                '|', ('state', '!=', 'done'), ('date_finished', '>=', lower),
            ]
            row_limit = 250
        orders = env['mrp.production'].search(order_domain, order='date_start,id', limit=row_limit)
        boms = env['mrp.bom'].search([('company_id', 'in', [False, company.id]), ('type', '=', 'normal')], limit=250)
        owners = env['res.users'].search([
            ('active', '=', True),
            ('share', '=', False),
            ('company_ids', 'in', [company.id]),
        ], order='name', limit=60)
        def stamp(dt):
            return fields.Datetime.context_timestamp(self.with_context(tz=zone.zone), dt).strftime('%Y-%m-%dT%H:%M') if dt else ''
        def bom_row(b):
            return dict(id=b.id, product_id=(b.product_id or b.product_tmpl_id.product_variant_id).id,
                name=b.product_tmpl_id.name, code=b.code or b.product_tmpl_id.default_code or '', category=b.product_tmpl_id.categ_id.display_name, image_url=_bom_illustration_url(b.product_tmpl_id) or (('/web/image/product.template/%s/image_512' % b.product_tmpl_id.id) if b.product_tmpl_id.image_128 else False), qty=b.product_qty, unit=b.product_uom_id.name,
                components=[dict(id=l.id, name=l.product_id.display_name, qty=l.product_qty, unit=l.product_uom_id.name)
                            for l in b.bom_line_ids])
        rows = []
        stock_read = env['stock.move'].has_access('read')
        for mo in orders:
            moves = mo.move_raw_ids if stock_read else env['stock.move']
            pickings = mo.picking_ids if env['stock.picking'].has_access('read') else env['stock.picking']
            shortage = bool(
                mo.components_availability_state in ('late', 'unavailable')
                or (mo.state in ('draft', 'confirmed') and any(
                    m.state not in ('done', 'cancel') and (m.forecast_availability or 0.0) + 1e-6 < (m.product_uom_qty or 0.0)
                    for m in moves
                ))
            )
            stage = ('done' if mo.state == 'done' else 'progress' if mo.state in ('progress', 'to_close') else
                     'waiting' if shortage else
                     'planned' if mo.state == 'draft' else 'ready')
            rows.append(dict(id=mo.id, reference=mo.name, product_id=mo.product_id.id,
                name=mo.product_id.display_name, image_url=_bom_illustration_url(mo.product_id.product_tmpl_id) or (('/web/image/product.product/%s/image_512' % mo.product_id.id) if mo.product_id.image_128 else False), qty=mo.product_qty, produced=mo.qty_produced,
                unit=mo.product_uom_id.name, owner=mo.user_id.name or _('Unassigned'), owner_id=mo.user_id.id or False,
                start=stamp(mo.date_start), end=stamp(mo.date_finished), due=stamp(mo.date_deadline or mo.date_finished),
                stage=stage, shortage=shortage, native_state=mo.state, bom_id=mo.bom_id.id,
                components=[dict(id=m.id, name=m.product_id.display_name, qty=m.product_uom_qty,
                    picked=m.picked, actual=m.quantity, forecast=m.forecast_availability, unit=m.product_uom.name) for m in moves],
                pickings=[dict(id=p.id, name=p.name, state=p.state) for p in pickings],
                source=mo.location_src_id.display_name, destination=mo.location_dest_id.display_name))
        return dict(company=dict(id=company.id, name=company.name), warehouse=warehouse.id,
            picking_type=warehouse.manu_type_id.id if warehouse else False, can_create_bom=env['mrp.bom'].has_access('create'),
            day=str(date), date_from=str(start_date), date_to=str(end_date), rows=rows,
            boms=[bom_row(b) for b in boms],
            owners=[dict(id=u.id, name=u.name) for u in owners],
            truncated=len(orders) == row_limit,
            uiDemoAllowed=self.env.cr.dbname == 'somot_uat_20261120')

    @api.model
    def reschedule_order(self, mo_id, target_day, start_hour=None, end_hour=None, owner_id=None, company_id=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        env, company, _warehouses, _warehouse = self.env['somot.pantry.today']._scope(company_id)
        mo = env['mrp.production'].browse(int(mo_id)).exists()
        if not mo or mo.company_id.id != company.id:
            raise AccessError(_('Production order not found in this company scope.'))
        if mo.state in ('done', 'cancel'):
            raise ValidationError(_('Completed or cancelled production orders cannot be rescheduled.'))
        try:
            day_date = fields.Date.to_date(target_day)
            if not day_date:
                raise ValueError()
        except (ValueError, TypeError):
            raise ValidationError(_('Choose a valid target date.'))
        zone = pytz.timezone(self.env.user.tz or 'Asia/Manila')
        cur_start_local = fields.Datetime.context_timestamp(self.with_context(tz=zone.zone), mo.date_start) if mo.date_start else None
        cur_end_local = fields.Datetime.context_timestamp(self.with_context(tz=zone.zone), mo.date_deadline or mo.date_finished) if (mo.date_deadline or mo.date_finished) else None
        if cur_start_local and cur_end_local and cur_end_local > cur_start_local:
            duration_mins = max(30, int((cur_end_local - cur_start_local).total_seconds() // 60))
        else:
            duration_mins = 120
        if start_hour is not None:
            h_f = max(6.0, min(21.0, float(start_hour)))
            sh, sm = int(h_f), int(round((h_f - int(h_f)) * 60))
        elif cur_start_local:
            sh, sm = cur_start_local.hour, cur_start_local.minute
        else:
            sh, sm = 8, 0
        if end_hour is not None:
            eh_f = max(sh + sm / 60.0 + 0.5, min(22.0, float(end_hour)))
            duration_mins = max(30, int(round((eh_f - (sh + sm / 60.0)) * 60)))
        new_start_local = zone.localize(datetime.combine(day_date, time(sh, sm)))
        new_end_local = new_start_local + timedelta(minutes=duration_mins)
        vals = {
            'date_start': new_start_local.astimezone(pytz.UTC).replace(tzinfo=None),
            'date_deadline': new_end_local.astimezone(pytz.UTC).replace(tzinfo=None),
        }
        if owner_id is not None:
            vals['user_id'] = int(owner_id) if owner_id else False
        mo.write(vals)
        return {'id': mo.id, 'ok': True}

    @api.model
    def move_stage(self, mo_id, target_stage, qty_produced=None, company_id=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        env, company, _warehouses, _warehouse = self.env['somot.pantry.today']._scope(company_id)
        mo = env['mrp.production'].browse(int(mo_id)).exists()
        if not mo or mo.company_id.id != company.id:
            raise AccessError(_('Production order not found in this company scope.'))
        if mo.state == 'cancel':
            raise ValidationError(_('Cancelled production orders cannot be moved.'))
        if target_stage == 'planned':
            if mo.state != 'draft':
                raise ValidationError(_('Confirmed or active orders cannot be moved back to Draft. Open the order to cancel or edit.'))
            return {'id': mo.id, 'state': mo.state, 'ok': True}
        if target_stage in ('ready', 'waiting'):
            if mo.state == 'draft':
                mo.action_confirm()
            elif mo.state == 'done':
                raise ValidationError(_('Completed orders cannot be reopened from Kanban.'))
            elif mo.state in ('progress', 'to_close'):
                raise ValidationError(_('Orders already in production cannot move back to Ready without opening the order.'))
            return {'id': mo.id, 'state': mo.state, 'ok': True}
        if target_stage == 'progress':
            if mo.state == 'done':
                raise ValidationError(_('Completed orders cannot move back to In Production.'))
            if mo.state == 'draft':
                mo.action_confirm()
            if mo.state == 'confirmed':
                if hasattr(mo, 'action_start'):
                    mo.action_start()
                if mo.state == 'confirmed':
                    mo.write({'state': 'progress'})
            return {'id': mo.id, 'state': mo.state, 'ok': True}
        if target_stage == 'done':
            if mo.state == 'done':
                return {'id': mo.id, 'state': mo.state, 'ok': True}
            if mo.state == 'draft':
                mo.action_confirm()
            qty_val = float(qty_produced) if qty_produced is not None else float(mo.product_qty or 0.0)
            if qty_val <= 0:
                raise ValidationError(_('Produced quantity must be greater than zero.'))
            mo.write({'qty_producing': qty_val})
            mo._set_qty_producing(False) if hasattr(mo, '_set_qty_producing') else None
            res = mo.button_mark_done()
            if isinstance(res, dict) and res.get('type') == 'ir.actions.act_window':
                return {'id': mo.id, 'state': mo.state, 'ok': False, 'action': res, 'message': _('Additional confirmation required in Odoo form.')}
            return {'id': mo.id, 'state': mo.state, 'ok': True}
        raise ValidationError(_('Unsupported target stage.'))

    @api.model
    def create_batch_plan(self, items, company_id=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        if not isinstance(items, list) or not items:
            raise ValidationError(_('Add at least one batch to schedule.'))
        if len(items) > 150:
            raise ValidationError(_('You can generate at most 150 batches at once.'))
        env, company, _warehouses, warehouse = self.env['somot.pantry.today']._scope(company_id)
        picking_type = warehouse.manu_type_id if warehouse else False
        zone = pytz.timezone(self.env.user.tz or 'Asia/Manila')
        created_ids = []
        MO = env['mrp.production']
        BOM = env['mrp.bom']
        for item in items:
            bom = BOM.browse(int(item.get('bom_id') or 0)).exists()
            if not bom or (bom.company_id and bom.company_id.id != company.id):
                raise ValidationError(_('Select a valid Bill of Materials for this company.'))
            qty = float(item.get('qty') or bom.product_qty or 1.0)
            if qty <= 0:
                raise ValidationError(_('Batch quantity must be positive.'))
            day_date = fields.Date.to_date(item.get('date'))
            if not day_date:
                raise ValidationError(_('Each batch must have a valid date.'))
            sh_f = max(6.0, min(20.0, float(item.get('start_hour', 8.0))))
            dur_h = max(0.5, min(10.0, float(item.get('duration_hours', 2.0))))
            sh, sm = int(sh_f), int(round((sh_f - int(sh_f)) * 60))
            start_local = zone.localize(datetime.combine(day_date, time(sh, sm)))
            end_local = start_local + timedelta(minutes=int(round(dur_h * 60)))
            product = bom.product_id or bom.product_tmpl_id.product_variant_id
            vals = {
                'company_id': company.id,
                'product_id': product.id,
                'bom_id': bom.id,
                'product_qty': qty,
                'product_uom_id': bom.product_uom_id.id,
                'date_start': start_local.astimezone(pytz.UTC).replace(tzinfo=None),
                'date_deadline': end_local.astimezone(pytz.UTC).replace(tzinfo=None),
                'user_id': int(item.get('owner_id')) if item.get('owner_id') else self.env.user.id,
            }
            if picking_type:
                vals['picking_type_id'] = picking_type.id
            mo = MO.create(vals)
            created_ids.append(mo.id)
        return {'created_count': len(created_ids), 'created_ids': created_ids}

    @api.model
    def confirm_range(self, date_from, date_to, company_id=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        env, company, _warehouses, _warehouse = self.env['somot.pantry.today']._scope(company_id)
        start_date = fields.Date.to_date(date_from)
        end_date = fields.Date.to_date(date_to)
        if not start_date or not end_date or start_date > end_date:
            raise ValidationError(_('Choose a valid date range to confirm.'))
        zone = pytz.timezone(self.env.user.tz or 'Asia/Manila')
        lower = zone.localize(datetime.combine(start_date, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper = zone.localize(datetime.combine(end_date + timedelta(days=1), time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        drafts = env['mrp.production'].search([
            ('company_id', '=', company.id),
            ('state', '=', 'draft'),
            ('date_start', '>=', lower),
            ('date_start', '<', upper),
        ], limit=150)
        for mo in drafts:
            mo.action_confirm()
        return {'confirmed_count': len(drafts)}

    @api.model
    def copy_period_plan(self, source_from, source_to, target_start, company_id=None):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        env, company, _warehouses, warehouse = self.env['somot.pantry.today']._scope(company_id)
        s_from = fields.Date.to_date(source_from)
        s_to = fields.Date.to_date(source_to)
        t_start = fields.Date.to_date(target_start)
        if not s_from or not s_to or not t_start or s_from > s_to:
            raise ValidationError(_('Choose valid source and target dates.'))
        zone = pytz.timezone(self.env.user.tz or 'Asia/Manila')
        lower = zone.localize(datetime.combine(s_from, time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        upper = zone.localize(datetime.combine(s_to + timedelta(days=1), time.min)).astimezone(pytz.UTC).replace(tzinfo=None)
        src_orders = env['mrp.production'].search([
            ('company_id', '=', company.id),
            ('state', '!=', 'cancel'),
            ('bom_id', '!=', False),
            ('date_start', '>=', lower),
            ('date_start', '<', upper),
        ], order='date_start,id', limit=150)
        if not src_orders:
            return {'created_count': 0, 'created_ids': []}
        day_offset = (t_start - s_from).days
        items = []
        for mo in src_orders:
            sl = fields.Datetime.context_timestamp(self.with_context(tz=zone.zone), mo.date_start)
            el = fields.Datetime.context_timestamp(self.with_context(tz=zone.zone), mo.date_deadline or mo.date_finished) if (mo.date_deadline or mo.date_finished) else None
            dur_h = max(0.5, min(10.0, ((el - sl).total_seconds() / 3600.0))) if (el and el > sl) else 2.0
            items.append({
                'bom_id': mo.bom_id.id,
                'qty': mo.product_qty,
                'date': str(sl.date() + timedelta(days=day_offset)),
                'start_hour': sl.hour + sl.minute / 60.0,
                'duration_hours': dur_h,
                'owner_id': mo.user_id.id or False,
            })
        return self.create_batch_plan(items, company_id=company_id)

    @api.model
    def preview_recipes(self):
        if not self.env.user.has_group('mrp.group_mrp_user'):
            raise AccessError(_('Manufacturing access is required.'))
        self.env['somot.pantry.today']._scope()
        if self.env.cr.dbname != 'somot_uat_20261120':
            return []
        return json.loads((Path(__file__).parent / 'production_preview_recipes.json').read_text())


class ManufacturingOrder(models.Model):
    _inherit = 'mrp.production'

    somot_plan_product_ids = fields.Many2many(
        'product.product', compute='_compute_somot_plan_product_ids', compute_sudo=False,
        string='Products with manufacturing BOMs')

    @api.depends('company_id', 'picking_type_id')
    def _compute_somot_plan_product_ids(self):
        for mo in self:
            company = mo.company_id or self.env.company
            boms = self.env['mrp.bom'].search([
                ('active', '=', True), ('type', '=', 'normal'),
                ('company_id', 'in', [False, company.id]),
                ('picking_type_id', 'in', [False, mo.picking_type_id.id or False]),
            ])
            explicit = boms.filtered('product_id').product_id
            generic = boms.filtered(lambda b: not b.product_id).product_tmpl_id.product_variant_ids
            mo.somot_plan_product_ids = (explicit | generic).filtered(
                lambda p: p.active and p.type == 'consu' and (not p.company_id or p.company_id == company))

    @api.constrains('bom_id', 'state')
    def _check_somot_bom_required(self):
        if self.env.su or self.env.context.get('install_mode'):
            return
        for mo in self:
            if mo.state != 'cancel' and not mo.bom_id:
                raise ValidationError(_('A Bill of Materials (BOM) is required for manufacturing orders.'))
