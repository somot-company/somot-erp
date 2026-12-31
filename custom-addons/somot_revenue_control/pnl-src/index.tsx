import React from "react";
import { createRoot, Root } from "react-dom/client";
import { PnlMatrixApp } from "./PnlMatrixApp";
import { PnlMatrixProps } from "./types";
import cssText from "./styles.css";

const roots = new WeakMap<HTMLElement, Root>();
const STYLE_ID = "somot-pnl-matrix-island-css";

function ensureStyles() {
  let style = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement("style");
    style.id = STYLE_ID;
    document.head.appendChild(style);
  }
  if (style.textContent !== cssText) {
    style.textContent = cssText;
  }
}

export function render(host: HTMLElement, props: PnlMatrixProps) {
  ensureStyles();
  let root = roots.get(host);
  if (!root) {
    root = createRoot(host);
    roots.set(host, root);
  }
  root.render(React.createElement(PnlMatrixApp, props));
}

export function unmount(host: HTMLElement) {
  const root = roots.get(host);
  if (root) {
    root.unmount();
    roots.delete(host);
  }
}
