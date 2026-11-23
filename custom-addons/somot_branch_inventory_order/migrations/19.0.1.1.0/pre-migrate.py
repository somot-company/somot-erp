from psycopg2 import sql

def migrate(cr, version):
    # Allow multiple independent count/order sessions on the same branch day.
    # Remove only the obsolete exact three-column uniqueness constraint.
    cr.execute("""SELECT conname FROM pg_constraint WHERE conrelid='somot_inventory_sheet'::regclass AND contype='u' AND pg_get_constraintdef(oid)='UNIQUE (company_id, warehouse_id, date)'""")
    for (name,) in cr.fetchall():
        cr.execute(sql.SQL('ALTER TABLE somot_inventory_sheet DROP CONSTRAINT {}').format(sql.Identifier(name)))
