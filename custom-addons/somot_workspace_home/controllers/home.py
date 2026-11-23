from odoo.http import request
from odoo.addons.web.controllers.home import Home

class WorkspaceHome(Home):
    def _login_redirect(self, uid, redirect=None):
        target=super()._login_redirect(uid,redirect=redirect)
        # Preserve MFA, portal access and explicit document links.
        if request.session.uid and target in ('/odoo','/web') and request.env['res.users'].browse(request.session.uid)._is_internal():
            return '/odoo/workspace'
        return target
