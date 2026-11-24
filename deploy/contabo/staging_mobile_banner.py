"""Run as Odoo shell stdin on neutralized staging only; does not commit automatically."""

def configure(env):
    if env.cr.dbname != 'somot_staging' or env['ir.config_parameter'].sudo().get_param('somot.uat_environment') != 'True':
        raise ValueError('This setting is restricted to the staging clone')
    if env['ir.config_parameter'].sudo().get_param('database.is_neutralized') != 'True':
        raise ValueError('Do not disable staging neutralization to hide its banner')
    key = 'somot.staging.mobile_banner_hidden'
    values = {'name': 'SO MOT staging mobile banner visibility', 'type': 'qweb', 'key': key,
              'inherit_id': env.ref('web.layout').id, 'priority': 999, 'active': True,
              'arch_db': '<data><xpath expr="//head" position="inside"><style data-somot-staging="mobile-banner">@media screen and (max-width:767px){#oe_neutralize_banner{display:none!important}}</style></xpath></data>'}
    view = env['ir.ui.view'].search([('key', '=', key)], limit=1)
    if view:
        view.write(values)
    else:
        view = env['ir.ui.view'].create(values)
    return view
