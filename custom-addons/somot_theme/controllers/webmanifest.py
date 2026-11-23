import json

from odoo import http
from odoo.addons.web.controllers.webmanifest import WebManifest


class SomotWebManifest(WebManifest):
    def _get_webmanifest(self):
        manifest = super()._get_webmanifest()
        manifest.update(name="SO MOT", short_name="SO MOT", theme_color="#005640", background_color="#FFFFFF")
        manifest["icons"] = [
            {"src": f"/somot_theme/static/src/img/app-icon-{size}.png?v=2", "sizes": f"{size}x{size}", "type": "image/png", "purpose": "any"}
            for size in (192, 512)
        ]
        return manifest

    def _icon_path(self):
        return "somot_theme/static/src/img/app-icon-192.png"

    @http.route()
    def scoped_app_manifest(self, app_id, path, app_name=""):
        response = super().scoped_app_manifest(app_id, path, app_name)
        manifest = response.get_json()
        manifest.update(theme_color="#005640", background_color="#FFFFFF")
        response.set_data(json.dumps(manifest))
        return response
