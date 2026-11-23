/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { user } from "@web/core/user";
import { UserMenu } from "@web/webclient/user_menu/user_menu";
patch(UserMenu.prototype,{
 get somotUserLogin(){return user.login||'';},
 somotProfileIcon(id){const icons={preferences:'settings',support:'chat',shortcuts:'dashboard',account:'conference',install_pwa:'open-box'};return icons[id]?'/somot_theme/static/src/img/pulsar-line/'+icons[id]+'.png':null;},
});
