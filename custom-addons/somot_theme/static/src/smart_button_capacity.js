/** @odoo-module **/
import { onMounted, onWillUnmount, useRef, useState } from "@odoo/owl";
import { patch } from "@web/core/utils/patch";
import { ButtonBox } from "@web/views/form/button_box/button_box";

patch(ButtonBox.prototype, {
 setup() {
  super.setup(...arguments);
  const root = useRef("somotButtonBox");
  const size = this.somotCapacity = useState({ capacity: null });
  let observer;
  let frame;
  let attachmentObserver;
  onMounted(() => {
   const attach = () => {
    const element = root.el;
    const parent = element?.closest(".o_control_panel_actions");
    if (!parent || observer) return;
    attachmentObserver?.disconnect();
    const update = () => {
     const capacity = window.innerWidth < 768 ? null : Math.max(1, 1 + Math.floor((parent.clientWidth - 70) / 154));
     if (capacity !== size.capacity) size.capacity = capacity;
    };
    observer = new ResizeObserver(update);
    observer.observe(parent);
    update();
   };
   // Native form portals can place the button box after its mounted hook.
   attachmentObserver = new MutationObserver(attach);
   attachmentObserver.observe(document.body, { childList: true, subtree: true });
   frame = requestAnimationFrame(attach);
  });
  onWillUnmount(() => { observer?.disconnect(); attachmentObserver?.disconnect(); cancelAnimationFrame(frame); });
 },
 get somotVisibleButtons() {
  if (this.somotCapacity.capacity === null) return this.visibleButtons;
  const slots = this.somotAllButtons;
  const capacity = this.somotCapacity.capacity;
  return slots.slice(0, slots.length <= capacity ? slots.length : Math.max(0, capacity - 1));
 },
 get somotAdditionalButtons() {
  if (this.somotCapacity.capacity === null) return this.additionalButtons;
  return this.somotAllButtons.slice(this.somotVisibleButtons.length);
 },
 get somotAllButtons() {
  return Object.entries(this.props.slots).filter(([,slot]) => this.isSlotVisible(slot)).map(([name]) => name);
 },
});
