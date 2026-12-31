/** @odoo-module **/
import { patch } from "@web/core/utils/patch";
import { FormCompiler } from "@web/views/form/form_compiler";
import { StatusBarButtons } from "@web/views/form/status_bar_buttons/status_bar_buttons";
import { createElement } from "@web/core/utils/xml";

patch(StatusBarButtons.prototype, {
 get smDirectSlotNames() {
  const slots = this.props.slots || {};
  const direct = this.visibleSlotNames.filter(name => !slots[name]?.isOverflow);
  if (this.env.somotHeaderPortal?.phone) {
   // The bottom bar shows only the highlighted next step; everything else stays in the "..." sheet.
   const main = direct.find(name => slots[name]?.isHighlighted);
   return main ? [main] : [];
  }
  return direct.slice(0, this.env.isSmall ? 1 : 2);
 },
 get smOverflowSlotNames() {
  const slots = this.props.slots || {};
  const shown = this.smDirectSlotNames;
  const rest = this.visibleSlotNames.filter(name => !shown.includes(name));
  return [...rest.filter(name => !slots[name]?.isOverflow), ...rest.filter(name => slots[name]?.isOverflow)];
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
   const button=slot.firstElementChild;
   const highlighted=/\b(oe_highlight|btn-primary)\b/.test(button?.getAttribute("className")||"");
   const undo=/cancel|draft|refuse|reject|unlink|delete|reverse/i.test(JSON.parse(button?.getAttribute("clickParams")||"{}").name||"");
   if(highlighted&&!undo)slot.setAttribute("isHighlighted","true");
  }
  const usePortal=createElement("t",{"t-if":"__comp__.env.somotHeaderPortal?.target"});
  const keyed=createElement("t",{"t-key":"__comp__.env.somotHeaderPortal.target"});
  const portal=createElement("t",{"t-portal":"__comp__.env.somotHeaderPortal.target"});
  const fallback=createElement("t",{"t-else":""});
  fallback.appendChild(commands.cloneNode(true));
  header.replaceChild(usePortal,commands);portal.appendChild(commands);keyed.appendChild(portal);usePortal.appendChild(keyed);
  usePortal.after(fallback);
  header.setAttribute("t-att-class","{'shadow-sm':__comp__.state.isStatusbarStickyPinned,'sm-header-actions-portalled':!!__comp__.env.somotHeaderPortal?.target}");
  return header;
 }
});
