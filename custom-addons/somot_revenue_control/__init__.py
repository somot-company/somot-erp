from . import models
from . import wizard

def post_init_hook(env):
    env["somot.revenue.branch.map"].setup_defaults()
