{
    "name": "SO MOT Sales Workspace",
    "version": "19.0.1.0.0",
    "summary": "ReUI Luma Sales Orders workspace mirroring Purchase Workspace with right-hand receipt & journey drawer",
    "category": "Sales",
    "author": "SO MOT",
    "license": "LGPL-3",
    "depends": [
        "sale",
        "sale_stock",
        "somot_purchase_workspace",
        "somot_theme",
        "somot_revenue_control",
    ],
    "data": [
        "views/sales_workspace_views.xml",
    ],
    "assets": {
        "web.assets_backend": [
            "somot_sales_workspace/static/src/sales_workspace.js",
            "somot_sales_workspace/static/src/sales_workspace.xml",
        ],
    },
    "installable": True,
    "application": False,
}
