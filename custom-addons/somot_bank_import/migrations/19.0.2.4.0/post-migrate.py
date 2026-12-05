from odoo import api, SUPERUSER_ID


def migrate(cr, version):
    env = api.Environment(cr, SUPERUSER_ID, {})
    mapping = env.ref("somot_bank_import.bpi_bizlink_xls_mapping", raise_if_not_found=False)
    if mapping and not mapping.balance_column:
        mapping.write({"balance_column": "Running Balance"})
