from odoo import fields, models

class Mapping(models.Model):
    _inherit='account.statement.import.sheet.mapping'
    somot_bank_format=fields.Selection([('bdo','BDO Transaction XLSX'),('pnb','PNB Transaction History XLS'),('gcash','GCash Transaction History XLSX')],string='So Mot Bank Format')

    def _skip_row(self,values,columns):
        if super()._skip_row(values,columns):return True
        if self.somot_bank_format=='gcash':
            indexes=columns.get('description_column',[])
            description=str(values[indexes[0]] or '').strip().upper() if indexes else ''
            if description in ('STARTING BALANCE','BEGINNING BALANCE','ENDING BALANCE','CLOSING BALANCE'):return True
        return False
