"use client";

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  commandItems,
  filterCommands,
  isCommandBarShortcut,
  moveActive,
  type CommandItem,
  type NavAccess,
} from "@/lib/command-bar";
import { COMMAND_BAR } from "@/lib/text/account";
import { useTheme } from "@/lib/theme-provider";
import { useLogout } from "@/lib/use-logout";

function SearchIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" />
      <path d="M20 20l-3.5-3.5" />
    </svg>
  );
}

const ICON: Record<CommandItem["kind"], string> = { page: "→", theme: "◐", "sign-out": "⎋" };

// The command bar: the top-bar button opens it, and so do Ctrl+K and Cmd+K anywhere on the page. It lists the pages the
// viewer may open (the same rule as the nav, src/lib/command-bar.ts), the theme switch and Sign out. Focus goes to the
// search field and stays in the dialog; the arrows move the highlighted item (announced through aria-activedescendant),
// Enter runs it, Esc or a click outside closes it, and focus then goes back to whatever opened it.
export function CommandBar(access: NavAccess) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const router = useRouter();
  const { toggle } = useTheme();
  const logout = useLogout();
  const listId = useId();

  const { role, showConfig, showControls } = access;
  const items = useMemo(() => commandItems({ role, showConfig, showControls }), [role, showConfig, showControls]);
  const shown = filterCommands(items, query);
  const activeIndex = active < shown.length ? active : 0;

  function openBar() {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : triggerRef.current;
    setQuery("");
    setActive(0);
    setOpen(true);
  }

  function closeBar() {
    setOpen(false);
    const back = returnFocus.current?.isConnected ? returnFocus.current : triggerRef.current;
    back?.focus();
  }

  function run(item: CommandItem | undefined) {
    if (!item) return;
    closeBar();
    if (item.kind === "page") router.push(item.href);
    else if (item.kind === "theme") toggle();
    else logout();
  }

  // One listener for the whole page, added once: Ctrl+K / Cmd+K opens the bar, or closes it when it is open. It reads
  // the latest open / close through a ref, so it never needs to be added again.
  const shortcut = useRef(() => {});
  useEffect(() => {
    shortcut.current = open ? closeBar : openBar;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isCommandBarShortcut(e)) return;
      e.preventDefault();
      shortcut.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  function onDialogKey(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeBar();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive(moveActive(activeIndex, e.key === "ArrowDown" ? 1 : -1, shown.length));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : Math.max(0, shown.length - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(shown[activeIndex]);
    } else if (e.key === "Tab") {
      // The field is the dialog's only stop: the list is driven by the arrows, so Tab never leaves the dialog.
      e.preventDefault();
      inputRef.current?.focus();
    }
  }

  const groups = (["pages", "actions"] as const)
    .map((group) => ({ group, items: shown.filter((item) => item.group === group) }))
    .filter((g) => g.items.length > 0);
  const optionId = (item: CommandItem) => `${listId}-${item.id.replace(":", "-")}`;
  const activeItem = shown[activeIndex];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openBar}
        aria-label={COMMAND_BAR.open}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="rs-cmd-btn"
      >
        <SearchIcon />
        <span className="hidden lg:inline">{COMMAND_BAR.button}</span>
        <span className="rs-kbd ml-auto hidden lg:inline">{COMMAND_BAR.shortcut}</span>
      </button>

      {open && (
        <div className="rs-cmdk-back" onMouseDown={(e) => e.target === e.currentTarget && closeBar()}>
          <div role="dialog" aria-modal="true" aria-label={COMMAND_BAR.dialog} className="rs-cmdk" onKeyDown={onDialogKey}>
            <div className="rs-cmdk-input">
              <span className="text-rs-text-faint">
                <SearchIcon size={18} />
              </span>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder={COMMAND_BAR.placeholder}
                aria-label={COMMAND_BAR.search}
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-autocomplete="list"
                aria-activedescendant={activeItem ? optionId(activeItem) : undefined}
                autoComplete="off"
                spellCheck={false}
              />
              <button type="button" onClick={closeBar} className="rs-kbd cursor-pointer">
                {COMMAND_BAR.esc}
              </button>
            </div>
            <div id={listId} role="listbox" aria-label={COMMAND_BAR.dialog}>
              {groups.map((g) => (
                <div key={g.group} role="group" aria-labelledby={`${listId}-${g.group}`} className="rs-cmdk-group">
                  <p id={`${listId}-${g.group}`} className="rs-eyebrow">
                    {g.group === "pages" ? COMMAND_BAR.pages : COMMAND_BAR.actions}
                  </p>
                  {g.items.map((item) => (
                    <div
                      key={item.id}
                      id={optionId(item)}
                      role="option"
                      aria-selected={item === activeItem}
                      className="rs-cmdk-item"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseMove={() => setActive(shown.indexOf(item))}
                      onClick={() => run(item)}
                    >
                      <span className="rs-cmdk-ic" aria-hidden="true">
                        {ICON[item.kind]}
                      </span>
                      {item.label}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            {shown.length === 0 && <p className="p-6 text-center text-sm text-rs-text-soft">{COMMAND_BAR.noResults}</p>}
          </div>
        </div>
      )}
    </>
  );
}
