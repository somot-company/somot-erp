/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { FormCompiler } from "@web/views/form/form_compiler";
import { createElement } from "@web/core/utils/xml";
patch(FormCompiler.prototype,{
 compileForm(el,params){
  const form=super.compileForm(el,params);
  const header=form.querySelector(".o_form_statusbar"),sheet=form.querySelector(".o_form_sheet");
  if(!header||!sheet)return form;
  const fields=Array.from(header.children).filter(node=>node.tagName==="Field"&&node.getAttribute("type")==="'statusbar'");
  if(!fields.length)return form;
  const inside=createElement("div",{"class":"sm-sheet-progress","t-if":"__comp__.env.somotHeaderTarget"});
  for(const field of fields){
   inside.appendChild(field.cloneNode(true));
   const fallback=createElement("t",{"t-if":"!__comp__.env.somotHeaderTarget"});
   header.replaceChild(fallback,field);fallback.appendChild(field);
  }
  sheet.prepend(inside);
  return form;
 },
 compileHeader(el,params){
  const header=super.compileHeader(el,params);
  const commands=header.querySelector("StatusBarButtons");
  if(!commands)return header;
  const usePortal=createElement("t",{"t-if":"__comp__.env.somotHeaderPortal?.target"});
  const portal=createElement("t",{"t-portal":"__comp__.env.somotHeaderPortal.target"});
  const fallback=createElement("t",{"t-else":""});
  fallback.appendChild(commands.cloneNode(true));
  header.replaceChild(usePortal,commands);portal.appendChild(commands);usePortal.appendChild(portal);
  usePortal.after(fallback);
  header.setAttribute("t-att-class","{'shadow-sm':__comp__.state.isStatusbarStickyPinned,'sm-header-actions-portalled':!!__comp__.env.somotHeaderPortal?.target}");
  return header;
 }
});
