/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { FormCompiler } from "@web/views/form/form_compiler";
import { StatusBarButtons } from "@web/views/form/status_bar_buttons/status_bar_buttons";
import { createElement } from "@web/core/utils/xml";

patch(StatusBarButtons.prototype, {
 get smDirectSlotNames() {
  const limit = this.env.isSmall ? 1 : 2;
  const slots = this.props.slots || {};
  return this.visibleSlotNames.filter(name => !slots[name]?.isOverflow).slice(0, limit);
 },
 get smOverflowSlotNames() {
  const limit = this.env.isSmall ? 1 : 2;
  const slots = this.props.slots || {};
  const primary = this.visibleSlotNames.filter(name => !slots[name]?.isOverflow);
  const forced = this.visibleSlotNames.filter(name => Boolean(slots[name]?.isOverflow));
  return [...primary.slice(limit), ...forced];
 },
});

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
  for(const slot of Array.from(commands.children)){
   const forceOverflow=Array.from(slot.querySelectorAll("*")).some(node=>
    ((node.getAttribute("className")||"")+" "+(node.getAttribute("class")||"")).includes("sm-popover-only")
   );
   if(forceOverflow){
    slot.setAttribute("isOverflow","true");
   }
  }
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
