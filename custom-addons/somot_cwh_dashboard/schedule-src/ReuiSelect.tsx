import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface ReuiSelectOption {
  value: string;
  label: string;
  hint?: string;
}

export interface ReuiSelectProps {
  value: string;
  options: ReuiSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  align?: "left" | "right";
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

const ChevronDownIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm-sel-trigger-chev" aria-hidden="true">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const SearchIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="sm-sel-search-ico" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.5" />
    <path d="m15.3 15.3 4.7 4.7" />
  </svg>
);

const CheckIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="sm-luma-menu-check" aria-hidden="true">
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export function ReuiSelect({
  value,
  options,
  placeholder = "Select…",
  ariaLabel,
  className = "",
  align = "left",
  searchable,
  searchPlaceholder = "Search…",
  disabled = false,
  onChange,
}: ReuiSelectProps) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [pos, setPos] = useState<{ top: number; left: number; minWidth: number; ready: boolean }>({
    top: 0,
    left: 0,
    minWidth: 180,
    ready: false,
  });

  const showSearch = typeof searchable === "boolean" ? searchable : options.length >= 7;

  const selected = useMemo(
    () => options.find((o) => String(o.value) === String(value)) || null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || (o.hint && o.hint.toLowerCase().includes(q))
    );
  }, [options, query]);

  const toggle = () => {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    setQuery("");
    setPos({ top: 0, left: 0, minWidth: 180, ready: false });
    setOpen(true);
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !popRef.current) return;
    const place = () => {
      if (!triggerRef.current || !popRef.current) return;
      const tr = triggerRef.current.getBoundingClientRect();
      const pr = popRef.current.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 10;
      const minWidth = Math.max(180, Math.min(Math.round(tr.width), 360));
      const popW = Math.max(pr.width, minWidth);
      let left = align === "right" ? tr.right - popW : tr.left;
      if (left + popW > vw - pad) left = vw - popW - pad;
      if (left < pad) left = pad;
      let top = tr.bottom + 6;
      if (top + pr.height > vh - pad && tr.top - pr.height - 6 >= pad) {
        top = tr.top - pr.height - 6;
      } else if (top + pr.height > vh - pad) {
        top = Math.max(pad, vh - pr.height - pad);
      }
      setPos({ top, left, minWidth, ready: true });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, align, filtered.length]);

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() => {
      if (showSearch && searchRef.current) searchRef.current.focus();
      const active = listRef.current?.querySelector(".sm-sel-opt.is-selected");
      if (active && "scrollIntoView" in active) {
        (active as HTMLElement).scrollIntoView({ block: "nearest" });
      }
    });
    const onPointerDown = (ev: MouseEvent) => {
      const target = ev.target as Node | null;
      if (triggerRef.current?.contains(target) || popRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        ev.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [open, showSearch]);

  const choose = (val: string) => {
    onChange(val);
    setOpen(false);
  };

  const popover = open
    ? createPortal(
        <div
          ref={popRef}
          className="sm-sel-portal-pop"
          style={{
            top: `${pos.top}px`,
            left: `${pos.left}px`,
            minWidth: `${pos.minWidth}px`,
            visibility: pos.ready ? "visible" : "hidden",
          }}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sm-sel-panel">
            {showSearch && (
              <div className="sm-sel-search-wrap">
                <SearchIcon />
                <input
                  ref={searchRef}
                  type="search"
                  className="sm-sel-search-input"
                  placeholder={searchPlaceholder}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (filtered[0]) choose(filtered[0].value);
                    }
                  }}
                  autoComplete="off"
                />
              </div>
            )}
            <div ref={listRef} className="sm-sel-list" role="listbox" aria-label={ariaLabel || "Options"}>
              {filtered.map((opt) => {
                const isSel = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSel}
                    className={`sm-sel-opt${isSel ? " is-selected" : ""}`}
                    onClick={() => choose(opt.value)}
                  >
                    <span className="sm-sel-opt-label">{opt.label}</span>
                    {opt.hint && <small className="sm-sel-opt-hint">{opt.hint}</small>}
                    {isSel && <CheckIcon />}
                  </button>
                );
              })}
              {!filtered.length && <div className="sm-sel-empty">No matching options</div>}
            </div>
          </div>
        </div>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-label={ariaLabel || selected?.label || placeholder}
        title={selected?.label || placeholder}
        className={`sm-ps-rc-trigger sm-sel-trigger${!selected ? " is-placeholder" : ""} ${className}`.trim()}
        onClick={toggle}
      >
        <span className="sm-sel-trigger-label">{selected ? selected.label : placeholder}</span>
        <ChevronDownIcon />
      </button>
      {popover}
    </>
  );
}
