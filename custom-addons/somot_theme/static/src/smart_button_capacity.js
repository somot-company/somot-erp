/** @odoo-module **/
import { onMounted, onPatched, onWillUnmount, useRef, useState } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { ButtonBox } from "@web/views/form/button_box/button_box";

patch(ButtonBox.prototype, {
 setup() {
  super.setup(...arguments);
  const root = useRef("somotButtonBox");
  const size = this.somotCapacity = useState({ count: null });
  const widths = new Map();
  let observer, attachmentObserver, frame;
  let disposed = false;
  const update = () => {
   frame = null;
   const box = root.el;
   const parent = box?.closest(".o_control_panel_actions");
   if (!parent || disposed) return;
   if (window.innerWidth < 768) { size.count = null; return; }
   const slots = this.somotVisibleButtons;
   const buttons = [...box.children].filter(el => !el.querySelector(".o_button_more"));
   // Measure temporary inert copies in the same CSS context. No action/field
   // components are duplicated and the copies are removed synchronously.
   buttons.forEach((button, index) => {
    if (!slots[index]) return;
    const clone = button.cloneNode(true);
    clone.removeAttribute("id");
    clone.setAttribute("inert", "");
    clone.setAttribute("aria-hidden", "true");
    clone.style.cssText = "position:fixed!important;left:-10000px!important;top:0!important;visibility:hidden!important;flex:none!important;width:max-content!important;min-width:max-content!important;max-width:none!important;";
    box.appendChild(clone);
    widths.set(slots[index], Math.ceil(clone.getBoundingClientRect().width));
    clone.remove();
   });
   const available = parent.clientWidth;
   const gap = parseFloat(getComputedStyle(box).columnGap) || 0;
   const all = this.somotAllButtons;
   const values = all.map(name => widths.get(name) || 200);
   let count = all.length;
   if (values.reduce((sum, width) => sum + width, 0) + Math.max(0, all.length - 1) * gap > available) {
    let used = 80; // reserve native More, including its caret
    count = 0;
    for (const width of values) {
     if (used + gap + width > available) break;
     used += gap + width;
     count++;
    }
   }
   if (size.count !== count) size.count = count;
  };
  const schedule = () => {
   if (!disposed && !frame) frame = requestAnimationFrame(update);
  };
  onMounted(() => {
   const attach = () => {
    const parent = root.el?.closest(".o_control_panel_actions");
    if (!parent || observer) return;
    attachmentObserver?.disconnect();
    observer = new ResizeObserver(schedule);
    observer.observe(parent);
    schedule();
   };
   attachmentObserver = new MutationObserver(attach);
   attachmentObserver.observe(document.body, { childList:true, subtree:true });
   requestAnimationFrame(attach);
   document.fonts?.ready.then(schedule);
  });
  onPatched(schedule);
  onWillUnmount(() => {
   disposed = true;
   observer?.disconnect(); attachmentObserver?.disconnect();
   cancelAnimationFrame(frame);
  });
 },
 get somotVisibleButtons() {
  if (this.somotCapacity.count === null) return this.visibleButtons;
  return this.somotAllButtons.slice(0, this.somotCapacity.count);
 },
 get somotAdditionalButtons() {
  if (this.somotCapacity.count === null) return this.additionalButtons;
  return this.somotAllButtons.slice(this.somotCapacity.count);
 },
 get somotAllButtons() {
  return Object.entries(this.props.slots).filter(([,slot]) => this.isSlotVisible(slot)).map(([name]) => name);
 },
});
