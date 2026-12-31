export type ScheduleViewMode = "month" | "day" | "kanban";
export type KanbanGroupMode = "stage" | "week";
export type KanbanScopeMode = "day" | "week" | "month";

export interface ComponentLine {
  id: number;
  name: string;
  qty: number;
  picked?: boolean;
  actual?: number;
  forecast: number;
  unit: string;
}

export interface PickingRef {
  id: number;
  name: string;
  state: string;
}

export interface BatchItem {
  id: number | string;
  reference: string;
  product_id?: number;
  name: string;
  image_url?: string | false;
  qty: number;
  produced: number;
  unit: string;
  owner: string;
  owner_id?: number | false;
  start: string; // YYYY-MM-DDTHH:MM or HH:MM
  end: string;
  due: string;
  stage: "planned" | "ready" | "waiting" | "progress" | "done";
  shortage?: boolean;
  native_state?: string;
  bom_id?: number | string | false;
  components: ComponentLine[];
  pickings: PickingRef[];
  source?: string;
  destination?: string;
}

export interface BomItem {
  id: number | string;
  key?: string;
  product_id?: number;
  name: string;
  code?: string;
  category?: string;
  image_url?: string | false;
  qty: number;
  batch?: number;
  unit: string;
  components: { id?: number; name: string; qty: number; unit: string }[];
}

export interface OwnerItem {
  id: number;
  name: string;
}

export interface BatchCreateSpec {
  bom_id: number | string;
  qty: number;
  date: string;
  start_hour: number;
  duration_hours: number;
  owner_id?: number | false;
  owner_name?: string;
}

export interface ScheduleProps {
  viewMode: ScheduleViewMode;
  activeDay: string; // YYYY-MM-DD
  dateFrom: string;
  dateTo: string;
  companyName: string;
  rows: BatchItem[];
  boms: BomItem[];
  owners: OwnerItem[];
  selectedId: number | string | null;
  busy: boolean;
  demo: boolean;
  uiDemoAllowed: boolean;
  onViewModeChange: (mode: ScheduleViewMode) => void;
  onNavigateDay: (day: string, dateFrom: string, dateTo: string, nextMode?: ScheduleViewMode) => void;
  onSelectBatch: (batch: BatchItem) => void;
  onReschedule: (batchId: number | string, targetDay: string, startHour?: number | null, ownerId?: number | false | null, ownerName?: string) => Promise<void>;
  onMoveStage: (batchId: number | string, targetStage: "planned" | "ready" | "progress" | "done", qtyProduced?: number | null) => Promise<void>;
  onCreateBatchPlan: (items: BatchCreateSpec[]) => Promise<void>;
  onCopyPeriod: (sourceFrom: string, sourceTo: string, targetStart: string) => Promise<void>;
  onConfirmRange: (dateFrom: string, dateTo: string) => Promise<void>;
  onNewProduction: (day?: string, bom?: BomItem | null) => void;
  onRefresh: () => void;
  onToggleDemo: () => void;
  previousPageName?: string;
  onToggleSidebar?: () => void;
  onBack?: () => void;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = (iso || "").split("-").map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0);
}

export function addDays(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

export function addMonths(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  const targetMonth = d.getMonth() + delta;
  const first = new Date(d.getFullYear(), targetMonth, 1, 12, 0, 0);
  return toIsoDate(first);
}

export function mondayOfWeek(iso: string): string {
  const d = parseIsoDate(iso);
  const dow = (d.getDay() + 6) % 7; // Mon=0..Sun=6
  d.setDate(d.getDate() - dow);
  return toIsoDate(d);
}

export function weekDays(iso: string): string[] {
  const mon = mondayOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(mon, i));
}

export function monthBounds(iso: string): { from: string; to: string; gridDays: string[]; year: number; month: number } {
  const d = parseIsoDate(iso);
  const year = d.getFullYear();
  const month = d.getMonth();
  const first = new Date(year, month, 1, 12, 0, 0);
  const last = new Date(year, month + 1, 0, 12, 0, 0);
  const gridStart = mondayOfWeek(toIsoDate(first));
  const lastDow = (last.getDay() + 6) % 7;
  const gridEnd = addDays(toIsoDate(last), 6 - lastDow);
  const gridDays: string[] = [];
  let cur = gridStart;
  while (cur <= gridEnd && gridDays.length < 42) {
    gridDays.push(cur);
    cur = addDays(cur, 1);
  }
  return { from: gridStart, to: gridEnd, gridDays, year, month };
}

export function batchDay(b: BatchItem, fallbackDay: string): string {
  if (b.start && b.start.length >= 10 && b.start[4] === "-") return b.start.slice(0, 10);
  if (b.due && b.due.length >= 10 && b.due[4] === "-") return b.due.slice(0, 10);
  return fallbackDay;
}

export function batchClock(stamp: string): string {
  if (!stamp) return "08:00";
  return stamp.length >= 5 ? stamp.slice(-5) : "08:00";
}

export function batchHour(stamp: string): number {
  const [h, m] = batchClock(stamp).split(":").map(Number);
  return Number.isFinite(h) ? h + (Number.isFinite(m) ? m / 60 : 0) : 8;
}

export function shortName(name: string): string {
  return String(name || "").split(" - ")[0].trim();
}

export function fmtQty(qty: number, unit: string): string {
  const n = Number(qty || 0);
  const s = n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `${s} ${unit || ""}`.trim();
}

export function stageColumnKey(stage: BatchItem["stage"]): "planned" | "ready" | "progress" | "done" {
  if (stage === "waiting") return "ready";
  return stage;
}

export function stageInfo(stage: BatchItem["stage"]): { label: string; tone: string } {
  switch (stage) {
    case "planned": return { label: "Planned", tone: "neutral" };
    case "ready": return { label: "Ready", tone: "info" };
    case "waiting": return { label: "Shortage", tone: "danger" };
    case "progress": return { label: "In Production", tone: "brand" };
    case "done": return { label: "Done", tone: "done" };
  }
}

export function todayManila(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
  } catch {
    return toIsoDate(new Date());
  }
}
