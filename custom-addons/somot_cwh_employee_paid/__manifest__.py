{
    "name": "SO MOT CWH Employee Paid Purchases",
    "version": "19.0.1.1.1",
    "license": "AGPL-3",
    "depends": ["purchase_stock", "somot_petty_cash", "somot_demo_payment"],
    "data": ["ir.model.access.csv", "views.xml", "batch.xml"],
    "assets": {"web.assets_backend": ["somot_cwh_employee_paid/static/src/purchases.css"]},
    "installable": True,
}
