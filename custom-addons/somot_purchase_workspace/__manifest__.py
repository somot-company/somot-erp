{
    "name": "SO MOT Purchase Workspace",
    "version": "19.0.1.0.0",
    "summary": "ReUI Luma Purchase Orders workspace with right-hand detail drawer and polished PO form",
    "category": "Purchases",
    "author": "SO MOT",
    "license": "LGPL-3",
    "depends": [
        "purchase",
        "purchase_stock",
        "somot_theme",
        "somot_revenue_control",
    ],
    "data": [
        "views/purchase_workspace_views.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "somot_purchase_workspace/static/src/purchase_workspace.js",
            "somot_purchase_workspace/static/src/purchase_workspace.xml",
            "somot_purchase_workspace/static/src/purchase_mobile.xml",
            "somot_purchase_workspace/static/src/purchase_workspace.scss",
            "somot_purchase_workspace/static/src/purchase_form_workbench.js",
            "somot_purchase_workspace/static/src/purchase_form_workbench.xml",
            "somot_purchase_workspace/static/src/purchase_form_luma.scss",
            "somot_purchase_workspace/static/src/purchase_mobile.scss",
        ],
    },
    "installable": True,
    "application": False,
}
