/** @odoo-module **/
import { registry } from "@web/core/registry";
import { user } from "@web/core/user";
import { iconsaxIcon } from "./iconsax";
import { Dropdown } from "@web/core/dropdown/dropdown";
import { DropdownItem } from "@web/core/dropdown/dropdown_item";
import { View } from "@web/views/view";
import { patch } from "@web/core/utils/patch";
import { Component, useState, useRef, useEffect, onWillRender, onWillUnmount, useExternalListener } from "@odoo/owl";
import { useService, useBus } from "@web/core/utils/hooks";
import { browser } from "@web/core/browser/browser";
import { NavBar } from "@web/webclient/navbar/navbar";
import { SoMotSidebar, firstActionMenu } from "./shell";
import { WebClient } from "@web/webclient/webclient";

export function revenueNavPilot(app) {
 return Boolean(app?.id);
}

export function flattenMenu(node, parents = []) {
 const rows = [];
 if (node.actionID) {
  rows.push({
   id: node.id,
   xmlid: node.xmlid || "",
   name: node.name,
   actionID: node.actionID,
   path: parents.join(" / "),
  });
 }
 for (const child of node.childrenTree || []) {
  rows.push(...flattenMenu(child, [...parents, node.name]));
 }
 return rows;
}

export function applicationDescription(app) {
 const key = ((app.xmlid || "") + " " + app.name).toLowerCase();
 if (/discuss|mail\./.test(key)) return "Team messages & conversations";
 if (/bank_reconciliation|bank reconcil/.test(key)) return "Bank statements, proofs & matching";
 if (/revenue/.test(key)) return "Daily revenue & reconciliation";
 if (/petty/.test(key)) return "Branch funds & cash expenses";
 if (/menu_pantry_today_root|pantry today/.test(key)) return "Daily operations & production";
 if (/dashboard|spreadsheet/.test(key)) return "CWH sales & business insights";
 if (/expense/.test(key)) return "Claims & reimbursements";
 if (/account|invoic/.test(key)) return "Bills, payments & accounting";
 if (/purchase/.test(key)) return "Supplier orders & purchasing";
 if (/sale/.test(key)) return "Quotations & customer orders";
 if (/stock|inventory/.test(key)) return "Stock, deliveries & transfers";
 if (/mrp|manufactur/.test(key)) return "Production orders & materials";
 if (/employee|hr\./.test(key)) return "Employee records & payroll";
 if (/link|track/.test(key)) return "Track links & campaign activity";
 if (/setting|administration/.test(key)) return "Workspace configuration";
 if (/access_manager|access manager/.test(key)) return "Roles, menus & user permissions";
 if (/user_audit|audit/.test(key)) return "Activity logs, edits & security trail";
 if (/menu_management|^apps$/.test(key)) return "Manage installed applications";
 return "Open your tools & records";
}

export function breadcrumbMenuGroup(tree, actionId, menuId = null) {
 const entries = [];
 const visit = (node, parents) => {
  if (node.actionID) entries.push({ id: node.id, name: node.name, actionID: node.actionID, parents });
  for (const child of node.childrenTree || []) visit(child, [...parents, node.name]);
 };
 for (const child of tree.childrenTree || []) visit(child, []);
 if (tree.actionID && !entries.some(e => e.actionID === tree.actionID)) {
  entries.push({ id: tree.id, name: tree.name, actionID: tree.actionID, parents: [] });
 }
 const matches = menuId ? entries.filter(e => e.id === menuId) : entries.filter(e => actionId && e.actionID === actionId);
 const names = [...new Set(matches.map(e => (e.parents.length ? e.parents.join(" › ") : (/p&amp;l|p&l|report/i.test(e.name) ? "Reports" : ""))))];
 return names.length === 1 ? names[0] : "";
}

const DEFAULT_GROUP_SPECS = [
 { key: "finance", name: "Overview & Finance", collapsed: false },
 { key: "operations", name: "Supply & Kitchen", collapsed: false },
 { key: "team", name: "Team & Workspace", collapsed: false },
 { key: "system", name: "System", collapsed: true },
];

function defaultGroupKeyForApp(app) {
 const key = ((app.xmlid || "") + " " + (app.name || "")).toLowerCase();
 if (/base\.(menu_administration|menu_management|menu_tests)|base_setup|om_access_manager|om_user_audit|^(settings|apps|administration|access manager|user audit)$/.test(key)) {
  return "system";
 }
 if (/account|invoic|revenue|petty|expense|dashboard|spreadsheet|asset/.test(key)) {
  return "finance";
 }
 if (/pantry|purchase|sale|stock|inventory|mrp|manufactur/.test(key)) {
  return "operations";
 }
 return "team";
}

function appIconSlug(app) {
 const key = ((app.xmlid || "") + " " + (app.name || "")).toLowerCase();
 if (/menu_pantry_today_root|pantry today/.test(key)) return "warehouse";
 if (/bank_reconciliation|bank reconcil/.test(key)) return "bank";
 if (/revenue/.test(key)) return "combo-chart";
 if (/account|invoic/.test(key)) return "bank";
 if (/petty/.test(key)) return "cash";
 if (/expense/.test(key)) return "wallet";
 if (/dashboard|spreadsheet/.test(key)) return "bar-chart";
 if (/purchase/.test(key)) return "shopping-bag";
 if (/sale/.test(key)) return "shopping-cart";
 if (/stock|inventory/.test(key)) return "box";
 if (/mrp|manufactur/.test(key)) return "factory";
 if (/discuss|mail\./.test(key)) return "chat";
 if (/employee|hr\./.test(key)) return "groups";
 if (/access/.test(key)) return "lock";
 if (/audit/.test(key)) return "clock";
 if (/setting|administration/.test(key)) return "settings";
 if (/menu_management|^apps$/.test(key)) return "list";
 return "briefcase";
}

// The dock and sidebar are siblings in the same WebClient.
const mobilePages = new WeakMap();
export function useMobilePage(bus) {
 if (!mobilePages.has(bus)) mobilePages.set(bus, {
  appsOpen: false,
  close() {
   this.appsOpen = false;
   this.clearKeyboard?.();
   if (this.startSearch) {
    this.startSearch = false;
    this.opener?.focus({preventScroll: true});
    this.opener = null;
   }
  },
  closeFromScrim() {
   // The scrim slides in under the Search button: a double tap must not close the drawer.
   if (Date.now() - (this.openedAt || 0) > 350) this.close();
  },
  primeKeyboard() {
   // iOS requires an editable focus target during the original tap.
   const input = document.createElement("input");
   input.tabIndex = -1;
   input.setAttribute("aria-hidden", "true");
   input.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;font-size:16px;opacity:0;pointer-events:none";
   document.body.append(input);
   const timer = setTimeout(() => this.clearKeyboard?.(), 800);
   this.clearKeyboard = () => {
    clearTimeout(timer);
    input.remove();
    this.clearKeyboard = null;
    return input.value;
   };
   input.focus({preventScroll: true});
  },
 });
 return useState(mobilePages.get(bus));
}

export function systrayItem(env, key) {
 const item = registry.category("systray").get(key, null);
 return item && (!item.isDisplayed || item.isDisplayed(env)) ? item : null;
}

function appSections(menu, app) {
  const tree = menu.getMenuAsTree(app.id);
  if (!tree) return [];
  const raw = [];
  for (const child of tree.childrenTree || []) {
   raw.push(...flattenMenu(child, []));
  }
  if (tree.actionID && !raw.some(r => r.actionID === tree.actionID)) {
   raw.unshift({
    id: tree.id,
    xmlid: tree.xmlid || "",
    name: raw.length ? "Overview" : tree.name,
    actionID: tree.actionID,
    path: "",
   });
  }
  // Deduplicate identical actionIDs inside the same app while keeping first label
  const seen = new Set();
  const deduped = [];
  for (const item of raw) {
   const sig = item.actionID ? `act:${item.actionID}` : `id:${item.id}`;
   if (seen.has(sig)) continue;
   seen.add(sig);
   deduped.push(item);
  }
  return deduped;
}

export class RevenueSecondaryNav extends Component {
 static template = "somot_theme.RevenueSecondaryNav";
 static props = {};

 setup() {
  this.menu = useService("menu");
  this.action = useService("action");
  this.orm = useService("orm");
  this.pwa = useService("pwa");
  this.ui = useState(useService("ui"));
  this.mobile = useMobilePage(this.env.bus);
  this.appsTitle = useRef("apps-title");
  this.drawer = useState({ mounted: false, searching: false, query: "", groupClosed: {}, expandedAppId: 0 });
  this.drawerInput = useRef("drawer-input");
  this.drawerSearch = useRef("drawer-search");
  onWillRender(() => {
   const opening = this.ui.isSmall && this.mobile.appsOpen;
   if (opening && !this.drawerWasOpen) this.prepareDrawer();
   this.drawerWasOpen = opening;
  });
  useEffect(() => this.syncDrawer(), () => [this.ui.isSmall, this.mobile.appsOpen]);
  useEffect(() => {
   if (this.mobile.appsOpen && this.drawer.searching) this.focusDrawerInput();
  }, () => [this.drawer.searching, this.mobile.appsOpen]);
  onWillUnmount(() => this.destroyDrawer());
  this.searchInput = useRef("sidebar-search");
  this.preferences = {};
  try {
   this.preferences = JSON.parse(browser.localStorage.getItem("somot.workspace.navigation") || "{}");
  } catch {}
  const initialApp = this.menu.getCurrentApp();
  this.state = useState({
   revision: 0,
   open: this.preferences._sidebarOpen !== false,
   mobileOpen: false,
   query: "",
   selected: 0,
   busy: false,
   expandedAppId: initialApp?.id || 0,
   groupClosed: { ...(this.preferences._groupClosed || {}) },
   layoutGroups: null,
   pinnedKeys: [],
   isAdmin: false,
   editing: false,
   draftGroups: [],
   savingLayout: false,
   saveNotice: "",
   dragType: "",
   dragAppKey: "",
   dragGroupKey: "",
   dropGroupKey: "",
   dropBeforeAppKey: "",
  });
  this.lastActiveAppId = initialApp?.id || 0;

  onWillRender(() => this.syncBodyClasses());
  useBus(this.env.bus, "MENUS:APP-CHANGED", () => this.sync());
  useBus(this.env.bus, "ACTION_MANAGER:UI-UPDATED", () => this.sync());
  useBus(this.env.bus, "SOMOT:SECONDARY:TOGGLE", () => this.toggle());
  useBus(this.env.bus, "SOMOT:SECONDARY:CLOSE", () => { this.state.mobileOpen = false; });
  useExternalListener(window, "keydown", e => {
   if (e.key === "Escape" && !this.ui.isSmall) {
    this.state.mobileOpen = false;
    if (this.state.query) this.state.query = "";
    else if (this.state.editing) this.cancelEditMode();
   } else if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey && !this.ui.isSmall && this.state.open && !this.state.editing) {
    const tag = (document.activeElement?.tagName || "").toLowerCase();
    if (!["input", "textarea", "select"].includes(tag) && !document.activeElement?.isContentEditable) {
     e.preventDefault();
     this.searchInput.el?.focus();
    }
   }
  });
  useEffect(() => {
   this.syncBodyClasses();
   this.env.bus.trigger("SOMOT:SHELL:STATE", {
    expanded: this.active
     ? this.state.open
     : (this.ui.isSmall ? document.body.classList.contains("somot-shell-mobile-open") : !document.body.classList.contains("somot-shell-collapsed")),
   });
  }, () => [this.active, this.state.open, this.state.mobileOpen, this.ui.isSmall]);
  onWillUnmount(() => {
   document.body.classList.remove("somot-revenue-nav-active", "somot-revenue-nav-open", "somot-revenue-nav-mobile");
  });
  this.loadSidebarPreferences();
 }

 async loadSidebarPreferences() {
  try {
   const data = await this.orm.call("somot.sidebar.layout", "get_navigation_state", []);
   this.state.layoutGroups = Array.isArray(data?.groups) && data.groups.length ? data.groups : null;
   this.state.pinnedKeys = Array.isArray(data?.pinned_app_ids) ? data.pinned_app_ids : [];
   this.state.isAdmin = Boolean(data?.is_admin);
   this.state.revision++;
  } catch (err) {
   console.warn("SO MOT sidebar layout unavailable; using smart defaults", err);
  }
 }

 syncBodyClasses() {
  document.body.classList.toggle("somot-revenue-nav-active", this.active);
  document.body.classList.toggle("somot-revenue-nav-open", this.active && this.state.open && !this.ui.isSmall);
  document.body.classList.toggle("somot-revenue-nav-mobile", this.active && this.state.mobileOpen && this.ui.isSmall);
 }

 get active() {
  this.state.revision;
  return revenueNavPilot(this.menu.getCurrentApp());
 }

 get currentApp() {
  this.state.revision;
  return this.menu.getCurrentApp();
 }

 get allApps() {
  this.state.revision;
  const apps = this.menu.getApps() || [];
  return this.pwa.isScopedApp ? apps.filter(a => a.id === this.currentApp?.id) : apps;
 }

 get companyMenu() {
  return user.allowedCompanies?.length > 1 && systrayItem(this.env, "SwitchCompanyMenu");
 }

 get userMenu() { return systrayItem(this.env, "web.user_menu"); }

 // Keep drawer interactions separate from desktop edits and saved preferences.
 get navigationState() {
  return this.ui.isSmall ? this.drawer : this.state;
 }

 focusDrawerInput() {
  const input = this.drawerInput.el;
  input?.focus({preventScroll: true});
  if (!input || document.activeElement !== input) return;
  const typed = this.mobile.clearKeyboard?.();
  if (typed) this.drawer.query = typed;
 }

 prepareDrawer() {
  this.drawer.searching = Boolean(this.mobile.startSearch);
  this.drawer.query = "";
  this.mobile.startSearch = false;
  const id = this.currentApp?.id;
  this.drawer.expandedAppId = id || 0;
  const group = this.workspaceGroups.find(g => g.apps.some(app => app.id === id));
  if (group) this.drawer.groupClosed[group.key] = false;
 }

 destroyDrawer() {
  clearTimeout(this.drawerTimer);
  this.releasePage();
  this.mobile.close();
  this.mobile.opener = null;
 }

 releasePage() {
  document.body.classList.remove("sm-drawer-open");
  for (const node of this.inertPage || []) node.removeAttribute("inert");
  this.inertPage = null;
 }

 syncDrawer() {
  clearTimeout(this.drawerTimer);
  if (this.ui.isSmall && this.mobile.appsOpen) {
   this.drawer.mounted = true;
   this.inertPage = document.querySelectorAll(
    ".o_navbar:not([inert]), .o_action_manager:not([inert]), .sm-mobile-dock:not([inert]), #somot-app-sidebar:not([inert])"
   );
   for (const node of this.inertPage) node.setAttribute("inert", "");
   document.body.classList.add("sm-drawer-open");
   if (this.drawer.searching) return;
   this.appsTitle.el?.focus({preventScroll: true});
   this.appsTitle.el?.closest("aside")?.querySelector(".sm-drawer-app.is-current .sm-drawer-row")?.scrollIntoView({block: "nearest"});
   return;
  }
  if (!this.drawer.mounted) return;
  this.releasePage();
  this.drawerTouch = null;
  this.drawer.searching = false;
  this.drawer.query = "";
  const focused = document.activeElement;
  if (this.ui.isSmall && (!focused || focused === document.body || focused.closest("#sm-mobile-apps-panel, .sm-drawer-scrim"))) {
   this.mobile.opener?.focus({preventScroll: true});
  }
  this.mobile.opener = null;
  if (!this.ui.isSmall) this.drawer.mounted = false;
  else this.drawerTimer = setTimeout(() => { this.drawer.mounted = false; }, 260);
 }

 toggleDrawerSearch() {
  this.drawer.searching = !this.drawer.searching;
  if (!this.drawer.searching) {
   this.drawer.query = "";
   this.drawerSearch.el?.focus();
  }
 }

 startDrawerSwipe(event) {
  this.drawerTouch = event.touches.length === 1 && !event.target.closest("input") ? event.touches[0] : null;
 }

 moveDrawerSwipe(event) {
  const start = this.drawerTouch;
  if (!start) return;
  const touch = event.touches[0];
  if (event.touches.length !== 1 || Math.abs(touch.clientY - start.clientY) > 32) {
   this.drawerTouch = null;
  }
 }

 endDrawerSwipe(event) {
  const start = this.drawerTouch;
  this.drawerTouch = null;
  const end = event.changedTouches[0];
  if (start && end && start.clientX - end.clientX >= 64 && Math.abs(end.clientY - start.clientY) <= 32) {
   this.mobile.close();
  }
 }

 async openMobileEntry(entry) {
  if (this.state.busy || !this.ui.isSmall) return;
  this.mobile.close();
  if (entry.kind) await this.openPinnedEntry(entry);
  else if (entry.appId) await this.select(entry);
  else await this.openApp(entry);
 }

 appKey(app) {
  return app?.xmlid || String(app?.id || "");
 }

 pinKeyForApp(app) {
  return `app:${this.appKey(app)}`;
 }

 pinKeyForItem(item) {
  return `menu:${item.xmlid || String(item.id)}`;
 }

 isKeyPinned(pinKey, legacyAppId = null) {
  const list = this.state.pinnedKeys || [];
  if (list.includes(pinKey)) return true;
  if (legacyAppId && (list.includes(legacyAppId) || list.includes(String(legacyAppId)))) return true;
  return false;
 }

 appIconUrl(app, isActive = false) {
  const weight = isActive ? "bold" : "regular";
  return `/somot_theme/static/src/img/sf-nav/${weight}/${appIconSlug(app)}.png`;
 }

 itemIcon(item, group = null) {
  const name = (item.name || "").toLowerCase();
  const path = (item.path || "").toLowerCase();
  const text = name + " " + path;
  let slug = "";
  if (/home|workspace home/.test(name)) slug = "home";
  else if (/revenue overview|sales performance|revenue trend/.test(text)) slug = "combo-chart";
  else if (/central ware|warehouse|pantry/.test(name)) slug = "warehouse";
  else if (/financial overview|bank|treasury/.test(text)) slug = "bank";
  else if (/p&l|p&amp;l|profit.*loss|analys/.test(text)) slug = "pie-chart";
  else if (/trial balance|balance sheet|reconcil/.test(text)) slug = "scales";
  else if (/chart of account|account list/.test(text)) slug = "list";
  else if (/general ledger|journal|ledger/.test(text)) slug = "book";
  else if (/credit note|refund|receipt|proof/.test(text)) slug = "receipt";
  else if (/invoice|vendor bill|bill/.test(text)) slug = "bill";
  else if (/petty cash|cash|fund|payment/.test(text)) slug = "cash";
  else if (/expense|payroll|salary|payslip/.test(text)) slug = "wallet";
  else if (/delivery|transfer|shipment|picking|dispatch|logistic/.test(text)) slug = "truck";
  else if (/location|route|branch|map/.test(text)) slug = "map-marker";
  else if (/store|shop|point of sale|pos\b/.test(text)) slug = "shop";
  else if (/pricelist|tax|tag|category|categories|discount/.test(text)) slug = "price-tag";
  else if (/currenc|exchange|fiscal|rate/.test(text)) slug = "coins";
  else if (/quotation|sales order|order/.test(name) && !/purchase/.test(text)) slug = "shopping-cart";
  else if (/purchase|rfq|procurement|request for quotation/.test(text)) slug = "shopping-bag";
  else if (/product|inventory|stock|uom|lot|serial|scrap/.test(text)) slug = "box";
  else if (/vendor|supplier|agreement/.test(text)) slug = "handshake";
  else if (/customer|contact|partner/.test(text)) slug = "user";
  else if (/employee|staff|department|team|people|recruit|hr/.test(text)) slug = "groups";
  else if (/calendar|schedule|period|time off|leave|date/.test(text)) slug = "calendar";
  else if (/history|audit|log|attendance|activity|activities|clock/.test(text)) slug = "clock";
  else if (/review|approv|check|validat|dispute/.test(text)) slug = "checkmark";
  else if (/permission|access|security|lock|privacy/.test(text)) slug = "lock";
  else if (/rule|automation|control|filter|sequence/.test(text)) slug = "sliders";
  else if (/setting|config|admin|general/.test(text)) slug = "settings";
  else if (/discuss|chat|channel|message/.test(text)) slug = "chat";
  else if (/mail|email|notification|template/.test(text)) slug = "mail";
  else if (/manufactur|mrp|factory|production|bom/.test(text)) slug = "factory";
  else if (/asset|company|companies|operation/.test(text)) slug = "briefcase";
  else if (/report|kpi|statistic|dashboard|overview/.test(text)) slug = "bar-chart";
  else if (/entry|entries|move|document|note/.test(text)) slug = "document";
  else {
   const g = (group?.name || "").toLowerCase();
   if (/report/.test(g)) slug = "bar-chart";
   else if (/config|setting/.test(g)) slug = "settings";
   else if (/customer/.test(g)) slug = "user";
   else if (/vendor|supplier/.test(g)) slug = "handshake";
   else if (/accounting/.test(g)) slug = "book";
   else if (/inventory|stock|product/.test(g)) slug = "box";
   else slug = "document";
  }
  const weight = this.isCurrent(item) ? "bold" : "regular";
  return `/somot_theme/static/src/img/sf-nav/${weight}/${slug}.png`;
 }

 getAppSubmenus(app) {
  return appSections(this.menu, app).map(item => {
   const pinKey = this.pinKeyForItem(item);
   return {
    ...item,
    pinKey,
    appId: app.id,
    appName: app.name,
    isCurrent: this.isCurrent(item),
    isPinned: this.isKeyPinned(pinKey),
    iconUrl: this.itemIcon(item, { name: app.name }),
   };
  });
 }

 _buildEffectiveGroupSpecs(apps) {
  const byKey = new Map();
  const byId = new Map();
  for (const a of apps) {
   byKey.set(this.appKey(a), a);
   byId.set(String(a.id), a);
  }
  const resolveApp = token => byKey.get(String(token)) || byId.get(String(token)) || null;

  const source = this.navigationState.editing
   ? (this.state.draftGroups || [])
   : (Array.isArray(this.state.layoutGroups) && this.state.layoutGroups.length ? this.state.layoutGroups : null);

  if (!source) {
   const buckets = new Map(DEFAULT_GROUP_SPECS.map(g => [g.key, { ...g, apps: [] }]));
   for (const app of apps) {
    const gkey = defaultGroupKeyForApp(app);
    (buckets.get(gkey) || buckets.get("team")).apps.push(app);
   }
   return Array.from(buckets.values());
  }

  const placed = new Set();
  const result = source.map(spec => {
   const list = [];
   const tokens = Array.isArray(spec.app_keys) ? spec.app_keys : (Array.isArray(spec.app_ids) ? spec.app_ids : []);
   for (const tk of tokens) {
    const app = resolveApp(tk);
    if (app && !placed.has(app.id)) {
     placed.add(app.id);
     list.push(app);
    }
   }
   return {
    key: String(spec.key || "group"),
    name: String(spec.name || "Group"),
    collapsed: Boolean(spec.collapsed),
    apps: list,
   };
  });

  // Any newly installed or unassigned authorized app automatically falls back cleanly (never lost)
  const unassigned = apps.filter(a => !placed.has(a.id));
  if (unassigned.length) {
   for (const app of unassigned) {
    const prefKey = defaultGroupKeyForApp(app);
    let target = result.find(g => g.key === prefKey);
    if (!target) {
     target = result.find(g => g.key === "other") || result[result.length - 1];
    }
    if (!target) {
     target = { key: "other", name: "Other", collapsed: false, apps: [] };
     result.push(target);
    }
    target.apps.push(app);
   }
  }
  return result;
 }

 get workspaceGroups() {
  this.state.revision;
  const apps = this.allApps;
  const curAppId = this.currentApp?.id || 0;
  const { expandedAppId, groupClosed, editing } = this.navigationState;
  const specs = this._buildEffectiveGroupSpecs(apps);

  const visible = editing ? specs : specs.filter(g => g.apps.length > 0);
  return visible.map((g, idx) => {
   const hasExplicit = Object.prototype.hasOwnProperty.call(groupClosed, g.key);
   const containsActive = g.apps.some(a => a.id === curAppId);
   const isClosed = editing
    ? false
    : (hasExplicit ? Boolean(groupClosed[g.key]) : (g.collapsed && !containsActive));
   return {
    key: g.key,
    name: g.name,
    collapsed: g.collapsed,
    isClosed,
    isFirst: idx === 0,
    isLast: idx === visible.length - 1,
    appCount: g.apps.length,
    isDropZone: editing && this.state.dragType === "app" && this.state.dropGroupKey === g.key && !this.state.dropBeforeAppKey,
    isGroupDropTarget: editing && this.state.dragType === "group" && this.state.dropGroupKey === g.key && this.state.dragGroupKey !== g.key,
    apps: g.apps.map(app => {
     const akey = this.appKey(app);
     const pinKey = this.pinKeyForApp(app);
     const isCur = app.id === curAppId;
     const submenus = editing ? [] : this.getAppSubmenus(app);
     const hasSubmenus = submenus.length > 1 || (submenus.length === 1 && submenus[0].id !== app.id);
     const isExpanded = !editing && hasSubmenus && expandedAppId === app.id;
     return {
      id: app.id,
      xmlid: app.xmlid || "",
      key: akey,
      pinKey,
      name: app.name,
      isCurrent: isCur,
      isExpanded,
      hasSubmenus,
      submenus: isExpanded ? submenus : [],
      isPinned: this.isKeyPinned(pinKey, app.id),
      iconUrl: this.appIconUrl(app, isCur),
      isDragging: editing && this.state.dragType === "app" && this.state.dragAppKey === akey,
      isDropBefore: editing && this.state.dragType === "app" && this.state.dropGroupKey === g.key && this.state.dropBeforeAppKey === akey,
     };
    }),
   };
  });
 }

 get pinnedEntries() {
  this.state.revision;
  const keys = this.state.pinnedKeys || [];
  if (!keys.length) return [];
  const apps = this.allApps;
  const curAppId = this.currentApp?.id || 0;
  const appByKey = new Map();
  const appById = new Map();
  const menuByKey = new Map();
  for (const app of apps) {
   appByKey.set(this.appKey(app), app);
   appById.set(String(app.id), app);
   for (const sub of this.getAppSubmenus(app)) {
    menuByKey.set(sub.xmlid || String(sub.id), sub);
    menuByKey.set(String(sub.id), sub);
   }
  }
  const resolved = [];
  const seen = new Set();
  for (const rawKey of keys) {
   const str = String(rawKey);
   if (str.startsWith("menu:")) {
    const token = str.slice(5);
    const sub = menuByKey.get(token);
    if (sub && !seen.has(sub.pinKey)) {
     seen.add(sub.pinKey);
     resolved.push({
      pinKey: sub.pinKey,
      rawKey,
      kind: "menu",
      id: sub.id,
      appId: sub.appId,
      name: sub.name,
      subLabel: sub.appName,
      iconUrl: sub.iconUrl,
      isCurrent: sub.isCurrent,
      item: sub,
     });
    }
   } else {
    const token = str.startsWith("app:") ? str.slice(4) : str;
    const app = appByKey.get(token) || appById.get(token);
    if (app) {
     const pk = this.pinKeyForApp(app);
     if (!seen.has(pk)) {
      seen.add(pk);
      const isCur = app.id === curAppId;
      resolved.push({
       pinKey: pk,
       rawKey,
       kind: "app",
       id: app.id,
       appId: app.id,
       name: app.name,
       subLabel: "",
       iconUrl: this.appIconUrl(app, isCur),
       isCurrent: isCur,
       app,
      });
     }
    }
   }
  }
  return resolved;
 }

 get globalSearchResults() {
  this.state.revision;
  const q = String(this.navigationState.query || "").trim().toLowerCase();
  if (!q) return null;
  const apps = [];
  const items = [];
  const curAppId = this.currentApp?.id || 0;
  for (const app of this.allApps) {
   if ((app.name || "").toLowerCase().includes(q)) {
    const isCur = app.id === curAppId;
    apps.push({
     id: app.id,
     key: this.appKey(app),
     pinKey: this.pinKeyForApp(app),
     name: app.name,
     isCurrent: isCur,
     isPinned: this.isKeyPinned(this.pinKeyForApp(app), app.id),
     iconUrl: this.appIconUrl(app, isCur),
    });
   }
   for (const sub of this.getAppSubmenus(app)) {
    const hay = `${app.name} ${sub.name} ${sub.path}`.toLowerCase();
    if (hay.includes(q)) {
     items.push(sub);
    }
   }
  }
  return {
   apps,
   items: items.slice(0, 30),
   hasAny: apps.length > 0 || items.length > 0,
  };
 }

 get collapsedRailApps() {
  this.state.revision;
  const curAppId = this.currentApp?.id || 0;
  const ordered = [];
  const seen = new Set();
  for (const p of this.pinnedEntries) {
   if (p.kind === "app" && !seen.has(p.id)) {
    seen.add(p.id);
    ordered.push({ id: p.id, name: p.name, iconUrl: p.iconUrl, isCurrent: p.isCurrent, pinned: true });
   }
  }
  for (const g of this.workspaceGroups) {
   for (const app of g.apps) {
    if (!seen.has(app.id)) {
     seen.add(app.id);
     ordered.push({ id: app.id, name: app.name, iconUrl: app.iconUrl, isCurrent: app.id === curAppId, pinned: false });
    }
   }
  }
  return ordered;
 }

 sync() {
  const cur = this.menu.getCurrentApp();
  if (cur?.id && cur.id !== this.lastActiveAppId) {
   this.lastActiveAppId = cur.id;
   this.navigationState.expandedAppId = cur.id;
   this.navigationState.query = "";
  }
  this.state.mobileOpen = false;
  this.state.revision++;
 }

 saveLocal() {
  this.preferences._sidebarOpen = Boolean(this.state.open);
  this.preferences._groupClosed = { ...this.state.groupClosed };
  try {
   browser.localStorage.setItem("somot.workspace.navigation", JSON.stringify(this.preferences));
  } catch {}
 }

 toggle() {
  if (!this.active) return;
  if (this.ui.isSmall) this.state.mobileOpen = !this.state.mobileOpen;
  else this.state.open = !this.state.open;
  this.saveLocal();
 }

 toggleWorkspaceGroup(groupKey) {
  if (this.navigationState.editing) return;
  const curGroup = this.workspaceGroups.find(g => g.key === groupKey);
  const nextClosed = curGroup ? !curGroup.isClosed : !this.navigationState.groupClosed[groupKey];
  this.navigationState.groupClosed = { ...this.navigationState.groupClosed, [groupKey]: nextClosed };
  if (!this.ui.isSmall) this.saveLocal();
 }

 toggleAppExpand(app, ev) {
  ev?.stopPropagation();
  if (this.navigationState.editing) return;
  // Single-App Focus: expanding one app automatically collapses any other expanded app
  this.navigationState.expandedAppId = this.navigationState.expandedAppId === app.id ? 0 : app.id;
 }

 isCurrent(item) {
  this.state.revision;
  const id = this.action.currentController?.action?.id;
  return id ? item.actionID === id : item.id === this.state.selected;
 }

 async openApp(app) {
  if (this.state.busy || this.navigationState.editing) return;
  const tree = this.menu.getMenuAsTree(app.id);
  const target = tree ? firstActionMenu(tree) : null;
  // Auto-collapse previous app and expand this one
  this.navigationState.expandedAppId = app.id;
  if (!target) return;
  await this.select({ id: target.id, name: target.name || app.name, actionID: target.actionID, appId: app.id });
 }

 async openPinnedEntry(entry) {
  if (this.state.busy || this.navigationState.editing) return;
  if (entry.kind === "app") {
   await this.openApp(entry.app);
  } else {
   this.navigationState.expandedAppId = entry.appId;
   await this.select(entry.item);
  }
 }

 async select(item) {
  if (this.state.busy) return;
  if (/financial overview|central ware|revenue overview/i.test(item?.name || "") && window.innerWidth >= 768) {
   document.body.classList.add("somot-dashboard-immersive");
  }
  const navigation = this.navigationState;
  this.state.busy = true;
  try {
   await this.menu.selectMenu(item.id);
   this.state.selected = item.id;
   if (item.appId) {
    navigation.expandedAppId = item.appId;
    this.lastActiveAppId = item.appId;
   }
   this.env.bus.trigger("SOMOT:NAV:SELECTED", {
    appId: this.menu.getCurrentApp()?.id,
    menuId: item.id,
    jsId: this.action.currentController?.jsId,
   });
   this.state.mobileOpen = false;
   navigation.query = "";
   this.state.revision++;
  } finally {
   this.state.busy = false;
  }
 }

 async togglePin(pinKey, legacyAppId = null, ev = null) {
  ev?.stopPropagation();
  const current = [...(this.state.pinnedKeys || [])];
  const existingIdx = current.findIndex(k =>
   String(k) === String(pinKey) || (legacyAppId && String(k) === String(legacyAppId))
  );
  if (existingIdx >= 0) {
   current.splice(existingIdx, 1);
  } else {
   if (current.length >= 12) current.pop();
   current.push(pinKey);
  }
  this.state.pinnedKeys = current;
  this.state.revision++;
  try {
   const saved = await this.orm.call("somot.sidebar.layout", "save_user_pins", [current]);
   if (Array.isArray(saved)) this.state.pinnedKeys = saved;
  } catch (err) {
   console.warn("Could not save sidebar pin", err);
  }
 }

 // === ADMIN DRAG & DROP LAYOUT EDITOR (base.group_system only) ===
 enterEditMode() {
  if (!this.state.isAdmin) return;
  const specs = this._buildEffectiveGroupSpecs(this.allApps);
  this.state.draftGroups = specs.map(g => ({
   key: g.key,
   name: g.name,
   collapsed: Boolean(g.collapsed),
   app_keys: g.apps.map(a => this.appKey(a)),
  }));
  this.state.query = "";
  this.state.saveNotice = "";
  this.state.editing = true;
  this._clearDragState();
 }

 cancelEditMode() {
  this.state.editing = false;
  this.state.draftGroups = [];
  this._clearDragState();
 }

 _clearDragState() {
  this.state.dragType = "";
  this.state.dragAppKey = "";
  this.state.dragGroupKey = "";
  this.state.dropGroupKey = "";
  this.state.dropBeforeAppKey = "";
 }

 addDraftGroup() {
  if (!this.state.isAdmin || !this.state.editing) return;
  const idx = this.state.draftGroups.length + 1;
  const key = `custom_${Date.now().toString(36)}_${idx}`;
  this.state.draftGroups = [
   ...this.state.draftGroups,
   { key, name: `New Group ${idx}`, collapsed: false, app_keys: [] },
  ];
 }

 renameDraftGroup(groupKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  const val = ev.target.value;
  this.state.draftGroups = this.state.draftGroups.map(g =>
   g.key === groupKey ? { ...g, name: val } : g
  );
 }

 toggleDraftGroupCollapsed(groupKey) {
  if (!this.state.isAdmin || !this.state.editing) return;
  this.state.draftGroups = this.state.draftGroups.map(g =>
   g.key === groupKey ? { ...g, collapsed: !g.collapsed } : g
  );
 }

 moveDraftGroup(groupKey, delta) {
  if (!this.state.isAdmin || !this.state.editing) return;
  const list = [...this.state.draftGroups];
  const idx = list.findIndex(g => g.key === groupKey);
  const next = idx + delta;
  if (idx < 0 || next < 0 || next >= list.length) return;
  const [moved] = list.splice(idx, 1);
  list.splice(next, 0, moved);
  this.state.draftGroups = list;
 }

 deleteDraftGroup(groupKey) {
  if (!this.state.isAdmin || !this.state.editing) return;
  if (this.state.draftGroups.length <= 1) return;
  const target = this.state.draftGroups.find(g => g.key === groupKey);
  const remaining = this.state.draftGroups.filter(g => g.key !== groupKey);
  if (target?.app_keys?.length && remaining.length) {
   remaining[0] = {
    ...remaining[0],
    app_keys: [...remaining[0].app_keys, ...target.app_keys],
   };
  }
  this.state.draftGroups = remaining;
 }

 onAppDragStart(appKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  ev.stopPropagation();
  this.state.dragType = "app";
  this.state.dragAppKey = appKey;
  this.state.dragGroupKey = "";
  if (ev.dataTransfer) {
   ev.dataTransfer.effectAllowed = "move";
   ev.dataTransfer.setData("text/plain", `app:${appKey}`);
  }
 }

 onGroupDragStart(groupKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  if ((ev.target?.tagName || "").toLowerCase() === "input") return;
  this.state.dragType = "group";
  this.state.dragGroupKey = groupKey;
  this.state.dragAppKey = "";
  if (ev.dataTransfer) {
   ev.dataTransfer.effectAllowed = "move";
   ev.dataTransfer.setData("text/plain", `group:${groupKey}`);
  }
 }

 onAppDragOver(groupKey, beforeAppKey, ev) {
  if (!this.state.isAdmin || !this.state.editing || this.state.dragType !== "app") return;
  ev.preventDefault();
  ev.stopPropagation();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
  this.state.dropGroupKey = groupKey;
  this.state.dropBeforeAppKey = beforeAppKey || "";
 }

 onGroupDragOver(groupKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  ev.preventDefault();
  if (ev.dataTransfer) ev.dataTransfer.dropEffect = "move";
  this.state.dropGroupKey = groupKey;
  if (this.state.dragType === "app") {
   this.state.dropBeforeAppKey = "";
  }
 }

 onAppDrop(targetGroupKey, beforeAppKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (this.state.dragType === "group") {
   this.onGroupDrop(targetGroupKey, ev);
   return;
  }
  const appKey = this.state.dragAppKey;
  if (!appKey) {
   this._clearDragState();
   return;
  }
  const next = this.state.draftGroups.map(g => ({
   ...g,
   app_keys: (g.app_keys || []).filter(k => k !== appKey),
  }));
  const dest = next.find(g => g.key === targetGroupKey);
  if (dest) {
   const insertAt = beforeAppKey ? dest.app_keys.indexOf(beforeAppKey) : -1;
   if (insertAt >= 0) dest.app_keys.splice(insertAt, 0, appKey);
   else dest.app_keys.push(appKey);
  }
  this.state.draftGroups = next;
  this._clearDragState();
 }

 onGroupDrop(targetGroupKey, ev) {
  if (!this.state.isAdmin || !this.state.editing) return;
  ev.preventDefault();
  ev.stopPropagation();
  if (this.state.dragType === "app") {
   this.onAppDrop(targetGroupKey, "", ev);
   return;
  }
  const srcKey = this.state.dragGroupKey;
  if (!srcKey || srcKey === targetGroupKey) {
   this._clearDragState();
   return;
  }
  const list = [...this.state.draftGroups];
  const fromIdx = list.findIndex(g => g.key === srcKey);
  const toIdx = list.findIndex(g => g.key === targetGroupKey);
  if (fromIdx >= 0 && toIdx >= 0) {
   const [moved] = list.splice(fromIdx, 1);
   list.splice(toIdx, 0, moved);
   this.state.draftGroups = list;
  }
  this._clearDragState();
 }

 onDragEnd() {
  this._clearDragState();
 }

 async saveEditLayout() {
  if (!this.state.isAdmin || !this.state.editing || this.state.savingLayout) return;
  const payload = this.state.draftGroups
   .map(g => ({
    key: g.key,
    name: String(g.name || "").trim() || "Group",
    collapsed: Boolean(g.collapsed),
    app_keys: [...(g.app_keys || [])],
   }))
   .filter(g => g.app_keys.length > 0);
  this.state.savingLayout = true;
  try {
   const saved = await this.orm.call("somot.sidebar.layout", "save_default_layout", [payload]);
   this.state.layoutGroups = Array.isArray(saved) && saved.length ? saved : payload;
   this.state.editing = false;
   this.state.draftGroups = [];
   this._clearDragState();
   this.state.saveNotice = "Default layout saved";
   setTimeout(() => { this.state.saveNotice = ""; }, 2400);
   this.state.revision++;
  } catch (err) {
   console.error("Failed to save sidebar layout", err);
  } finally {
   this.state.savingLayout = false;
  }
 }

 async resetEditLayout() {
  if (!this.state.isAdmin || !this.state.editing || this.state.savingLayout) return;
  this.state.savingLayout = true;
  try {
   await this.orm.call("somot.sidebar.layout", "save_default_layout", [[]]);
   this.state.layoutGroups = null;
   this.state.editing = false;
   this.state.draftGroups = [];
   this._clearDragState();
   this.state.saveNotice = "Reset to default";
   setTimeout(() => { this.state.saveNotice = ""; }, 2400);
   this.state.revision++;
  } catch (err) {
   console.error("Failed to reset sidebar layout", err);
  } finally {
   this.state.savingLayout = false;
  }
 }
}
WebClient.components = { ...WebClient.components, RevenueSecondaryNav };

export class RevenueHeaderApps extends Component {
 static template="somot_theme.RevenueHeaderApps";static props={};static components={Dropdown,DropdownItem};
 setup(){
  this.sheet = useRef("sections");
  this.sectionTrigger = useRef("section-trigger");
  useEffect(() => {
   if (!this.ui.isSmall) this.state.sectionsOpen = false;
   if (!this.state.sectionsOpen || !this.sheet.el) return;
   const sheet = this.sheet.el;
   sheet.showModal();
   return () => {
    sheet.close();
    this.sectionTrigger.el?.focus({preventScroll: true});
   };
  }, () => [this.ui.isSmall, this.state.sectionsOpen]);
  this.menu=useService("menu");this.action=useService("action");this.pwa=useService("pwa");this.ui=useState(useService("ui"));this.host=useRef("header-apps");this.menuOrigin=null;useBus(this.env.bus,"SOMOT:NAV:SELECTED",({detail})=>{this.menuOrigin=detail;this.state.revision++;});useBus(this.env.bus,"ACTION_MANAGER:UI-UPDATED",()=>{this.state.sectionsOpen=false;this.state.revision++;});this.state=useState({revision:0,sectionsOpen:false,open:false,sidebarOpen:document.body.classList.contains("somot-revenue-nav-open"),query:"",busy:false,pickerTop:68,pickerLeft:16,pickerWidth:860,pickerColumns:3});useBus(this.env.bus,"SOMOT:SHELL:STATE",({detail})=>{if(detail&&typeof detail.expanded==="boolean")this.state.sidebarOpen=detail.expanded;});useBus(this.env.bus,"SOMOT:APPS:OPEN",({detail})=>{if(this.active){this.state.query="";this.pickerAnchor=detail?.anchor;this.pickerFromHeader=Boolean(detail?.fromHeader);this.positionPicker(this.pickerAnchor,this.pickerFromHeader);if(window.innerWidth<768)this.env.bus.trigger("SOMOT:SECONDARY:CLOSE");this.state.open=true;}});useBus(this.env.bus,"MENUS:APP-CHANGED",()=>{this.state.revision++;this.state.sectionsOpen=false;this.state.open=false;});useExternalListener(window,"keydown",e=>{if(e.key==="Escape")this.state.open=false;});useExternalListener(window,"click",e=>{if(this.state.open&&!e.target.closest(".somot-app-title-switch, .somot-breadcrumb-app, .somot-sidebar-apps-trigger, .somot-app-launcher"))this.state.open=false;});useEffect(()=>{if(!this.state.open)return;const previous=document.activeElement;const frame=requestAnimationFrame(()=>document.querySelector(".somot-app-popover header button")?.focus());return ()=>{cancelAnimationFrame(frame);if(document.activeElement===document.body||document.activeElement?.closest(".somot-app-launcher"))previous?.focus?.();};},()=>[this.state.open]);useExternalListener(window,"resize",()=>{if(this.state.open)this.positionPicker(this.pickerAnchor,this.pickerFromHeader);});}
 get sections() {
  return this.showDiscussOptions || !this.currentApp ? [] : appSections(this.menu, this.currentApp);
 }

 get pageTitle() {
  return this.action.currentController?.displayName || this.currentActionName || this.currentApp.name;
 }

 isSectionCurrent(item) {
  const controller = this.action.currentController;
  return controller?.action?.id ? controller.action.id === item.actionID : this.menuOrigin?.menuId === item.id;
 }

 async selectSection(item) {
  if (this.state.busy) return;
  this.sheet.el?.close();
  this.state.sectionsOpen = false;
  await this.selectHeaderItem(item);
  this.env.bus.trigger("SOMOT:NAV:SELECTED", {
   appId: this.currentApp?.id, menuId: item.id, jsId: this.action.currentController?.jsId,
  });
 }

 toggleSidebar(){this.env.bus.trigger("SOMOT:SECONDARY:TOGGLE");}


 positionPicker(anchor,fromHeader=false){const width=window.innerWidth;const sidebar=document.querySelector(".somot-secondary-nav");const edge=sidebar?.getBoundingClientRect().right||anchor?.right||320;const headerMode=Boolean(fromHeader||(anchor&&anchor.bottom<=70));const left=width>=768?(headerMode?Math.max(edge+8,anchor?.left||edge+8):edge+8):12;const available=Math.max(160,width-left-16);this.state.pickerLeft=left;this.state.pickerWidth=Math.min(860,available);this.state.pickerColumns=this.state.pickerWidth>=700?3:this.state.pickerWidth>=440?2:1;this.state.pickerTop=headerMode?Math.max(58,(anchor?.bottom||56)+8):Math.max(8,Math.min(anchor?.top||72,window.innerHeight-220));}
 closeOnBackdrop(event){if(event.target===event.currentTarget)this.state.open=false;}
 get active(){this.state.revision;return revenueNavPilot(this.menu.getCurrentApp());}
 get currentApp(){this.state.revision;return this.menu.getCurrentApp();}
 get showDiscussOptions(){this.state.revision;return this.ui.isSmall && this.action.currentController?.action?.tag === "mail.action_discuss";}
 get discussItems(){const app=this.currentApp;return app?flattenMenu(this.menu.getMenuAsTree(app.id)):[];}
 async selectHeaderItem(item){if(this.state.busy)return;this.state.busy=true;try{await this.menu.selectMenu(item.id);}finally{this.state.busy=false;}}
 get breadcrumbAppIcon(){return this.currentApp?SoMotSidebar.prototype.iconImage.call(this,this.currentApp):null;}
 get breadcrumbAppIconPath(){return this.currentApp?SoMotSidebar.prototype.iconPath.call(this,this.currentApp):'';}

 get breadcrumbGroup(){this.state.revision;const app=this.currentApp;if(!app)return "";const tree=this.menu.getMenuAsTree(app.id);const controller=this.action.currentController;const origin=this.menuOrigin;const inTrail=origin?.jsId&&(controller?.jsId===origin.jsId||(controller?.config?.breadcrumbs||[]).some(b=>b?.jsId===origin.jsId));if(origin?.appId===app.id&&inTrail)return breadcrumbMenuGroup(tree,null,origin.menuId);return breadcrumbMenuGroup(tree,controller?.action?.id);}
 get currentActionName(){this.state.revision;return this.action.currentController?.action?.name||"";}
 get apps(){const apps=this.menu.getApps();return this.pwa.isScopedApp?apps.filter(a=>a.id===this.menu.getCurrentApp()?.id):apps;}
 get shortcuts(){const apps=this.apps.filter(a=>!/base\.(menu_administration|menu_management)/.test(a.xmlid||""));const current=this.menu.getCurrentApp();const result=apps.slice(0,8);if(current&&!result.some(a=>a.id===current.id)){result.splice(7,1,current);}return result;}
 get pickerStyle(){return `top:${this.state.pickerTop}px !important;left:${this.state.pickerLeft}px !important;width:${this.state.pickerWidth}px !important;max-height:calc(100dvh - ${this.state.pickerTop+16}px) !important;--somot-picker-columns:${this.state.pickerColumns}`;}

 get filteredApps(){const q=this.state.query.trim().toLowerCase();return this.apps.filter(a=>!q||a.name.toLowerCase().includes(q));}
 isCurrent(app){this.state.revision;return this.menu.getCurrentApp()?.id===app.id;}
 pickerDescription(app){return applicationDescription(app);}
 pickerIcon(app){const key=((app.xmlid||"")+" "+app.name).toLowerCase();let name="notes";if(/base\.menu_management/.test(key)||app.name.toLowerCase()==="apps")return "/somot_theme/static/src/img/3d-stickle-200/apps-selected.png";if(/discuss|mail\./.test(key))name="discuss-selected";else if(/revenue/.test(key))name="analytics";else if(/petty/.test(key))name="petty-selected";else if(/expense/.test(key))name="wallet";else if(/account|invoic/.test(key))name="invoicing-selected";else if(/purchase/.test(key))name="notes";else if(/sale/.test(key))name="shopping";else if(/stock|inventory/.test(key))name="box";else if(/manufactur|mrp/.test(key))name="toolkit";else if(/employee|hr\./.test(key))name="employees-selected";else if(/setting|administration/.test(key))name="settings-selected";else if(/menu_pantry_today_root|pantry today/.test(key))name="box";else if(/dashboard|spreadsheet/.test(key))name="dashboard";else if(/link|track/.test(key))name="clipboard";else if(/menu_management|^apps$/.test(key))name="toolkit";return "/somot_theme/static/src/img/3d-stickle-200/"+name+".png";}
 icon(app){return SoMotSidebar.prototype.iconImage.call(this,app);}
 path(app){return SoMotSidebar.prototype.iconPath.call(this,app);}
 async select(app){if(this.state.busy)return;const target=firstActionMenu(this.menu.getMenuAsTree(app.id));if(!target)return;this.state.busy=true;try{await this.menu.selectMenu(target);this.state.open=false;}finally{this.state.busy=false;}}
}
NavBar.components={...NavBar.components,RevenueHeaderApps};

// Operational workspaces show real empty states instead of Odoo's fictional sample rows.
patch(View.prototype, {
 async loadView(props) {
  if (document.body.classList.contains("somot-shell-active")) {
   props={...props,useSampleModel:false};
   if (props.globalState) props.globalState={...props.globalState,useSampleModel:false};
  }
  return super.loadView(props);
 },
});
