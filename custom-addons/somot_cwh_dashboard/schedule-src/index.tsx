import React from "react";
import { createRoot, Root } from "react-dom/client";
import { ProductionScheduleApp } from "./App";
import { ScheduleProps } from "./types";
import cssText from "./styles.css";

const roots = new WeakMap<HTMLElement, Root>();
const STYLE_ID = "somot-production-schedule-island-css";

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = cssText;
  document.head.appendChild(style);
}

export function render(host: HTMLElement, props: ScheduleProps) {
  ensureStyles();
  let root = roots.get(host);
  if (!root) {
    root = createRoot(host);
    roots.set(host, root);
  }
  root.render(React.createElement(ProductionScheduleApp, props));
}

export function unmount(host: HTMLElement) {
  const root = roots.get(host);
  if (root) {
    root.unmount();
    roots.delete(host);
  }
}
