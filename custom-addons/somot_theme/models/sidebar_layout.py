from odoo import api, fields, models
from odoo.exceptions import AccessError, ValidationError


class SomotSidebarLayout(models.Model):
    _name = "somot.sidebar.layout"
    _description = "SO MOT sidebar layout preferences"

    name = fields.Char(required=True, default="Default sidebar")
    is_default = fields.Boolean(default=False, index=True)
    user_id = fields.Many2one("res.users", index=True, ondelete="cascade")
    groups = fields.Json(default=list)
    pinned_app_ids = fields.Json(default=list)

    @api.model
    def _default_groups(self):
        return []

    @api.model
    def get_navigation_state(self):
        default = self.sudo().search([("is_default", "=", True)], limit=1)
        user_pref = self.sudo().search([("user_id", "=", self.env.user.id)], limit=1)
        pins = user_pref.pinned_app_ids if (user_pref and isinstance(user_pref.pinned_app_ids, list)) else []
        groups = default.groups if (default and isinstance(default.groups, list)) else []
        return {
            "groups": groups,
            "pinned_app_ids": pins,
            "is_admin": self.env.user.has_group("base.group_system"),
        }

    @api.model
    def save_default_layout(self, groups):
        if not self.env.user.has_group("base.group_system"):
            raise AccessError("Only an administrator can change the default sidebar layout.")
        if not isinstance(groups, list):
            raise ValidationError("Sidebar groups must be a list.")
        sanitized = []
        seen_keys = set()
        for idx, grp in enumerate(groups):
            if not isinstance(grp, dict):
                continue
            gkey = str(grp.get("key") or f"group_{idx + 1}").strip()[:64]
            if not gkey or gkey in seen_keys:
                gkey = f"group_{idx + 1}"
            seen_keys.add(gkey)
            gname = str(grp.get("name") or "Group").strip()[:64] or "Group"
            raw_keys = grp.get("app_keys") if isinstance(grp.get("app_keys"), list) else grp.get("app_ids", [])
            app_keys = []
            for ak in (raw_keys if isinstance(raw_keys, list) else []):
                s = str(ak).strip()
                if s and s not in app_keys:
                    app_keys.append(s)
            sanitized.append({
                "key": gkey,
                "name": gname,
                "collapsed": bool(grp.get("collapsed", False)),
                "app_keys": app_keys,
            })
        rec = self.sudo().search([("is_default", "=", True)], limit=1)
        vals = {"name": "Default sidebar", "is_default": True, "user_id": False, "groups": sanitized}
        if rec:
            rec.write(vals)
        else:
            self.sudo().create(vals)
        return sanitized

    @api.model
    def save_user_pins(self, pinned_app_ids):
        if not isinstance(pinned_app_ids, list):
            raise ValidationError("Pinned items must be a list.")
        cleaned = []
        for item in pinned_app_ids:
            val = item if isinstance(item, int) else str(item).strip()
            if val != "" and val not in cleaned:
                cleaned.append(val)
            if len(cleaned) >= 12:
                break
        rec = self.sudo().search([("user_id", "=", self.env.user.id)], limit=1)
        vals = {
            "name": f"Sidebar pins — {self.env.user.name}",
            "is_default": False,
            "user_id": self.env.user.id,
            "pinned_app_ids": cleaned,
        }
        if rec:
            rec.write(vals)
        else:
            self.sudo().create(vals)
        return cleaned
