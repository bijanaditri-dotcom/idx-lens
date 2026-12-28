'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Bookmark, Check, CircleHelp, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useWords } from './lang';

export type Option<T extends string> = { value: T; label: string; name?: string; disabled?: boolean; hint?: string; panel?: string };

/** One selection indicator glides between options. The edge facing the new option moves faster than the other. */
export function Segmented<T extends string>({ label, options, value, onChange, tabs = false }: {
  label: string; options: Option<T>[]; value: T; onChange: (value: T) => void; tabs?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const box = track.current;
    if (!box) return;
    const place = () => {
      const active = box.querySelector<HTMLElement>('[data-active]');
      if (!active) { box.dataset.empty = ''; return; }
      delete box.dataset.empty;
      const left = active.offsetLeft, right = box.clientWidth - left - active.offsetWidth;
      box.dataset.dir = left < Number(box.dataset.left ?? left) ? 'left' : 'right';
      box.dataset.left = String(left);
      box.style.setProperty('--l', `${left}px`); box.style.setProperty('--r', `${right}px`);
    };
    place();
    const frame = requestAnimationFrame(() => { box.dataset.ready = ''; });
    const observer = new ResizeObserver(place);
    observer.observe(box);
    if (tabs) box.querySelector<HTMLElement>('[data-active]')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [value, options.length, tabs]);
  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!tabs || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const at = options.findIndex(o => o.value === value), last = options.length - 1;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? last : (at + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    onChange(options[next].value);
    track.current?.querySelectorAll<HTMLElement>('button')[next]?.focus();
  }
  return <div ref={track} className={`segmented ${tabs ? 'tabs' : ''}`} role={tabs ? 'tablist' : 'group'} aria-label={label} onKeyDown={onKeyDown}>
    <span className="segmented-pill" aria-hidden="true" />
    {options.map(o => {
      const active = o.value === value;
      return <button key={o.value} type="button" data-active={active ? '' : undefined} disabled={o.disabled} title={o.hint} aria-label={o.name && `${o.label}, ${o.name}`}
        {...(tabs ? { role: 'tab', id: `${o.panel}-tab-${o.value}`, 'aria-selected': active, 'aria-controls': o.panel, tabIndex: active ? 0 : -1 } : { 'aria-pressed': active })}
        onClick={() => onChange(o.value)}>{o.label}</button>;
    })}
  </div>;
}

/** The knob stretches while it travels. `data-moved` keeps it still on first paint. */
export function Switch({ checked, onChange, label, children, icon }: { checked: boolean; onChange: (next: boolean) => void; label: string; children?: ReactNode; icon?: ReactNode }) {
  return <button type="button" role="switch" className="switch" aria-checked={checked} aria-label={label}
    onClick={e => { e.currentTarget.dataset.moved = ''; onChange(!checked); }}>
    <span className="switch-track"><span className="switch-knob">{icon}</span></span>{children && <span aria-hidden="true">{children}</span>}
  </button>;
}

/** Places a popover next to its trigger and lets it grow from that corner. */
function place(panel: HTMLElement, trigger: HTMLElement) {
  const gap = 6, edge = 8, box = trigger.getBoundingClientRect(), width = panel.offsetWidth, height = panel.offsetHeight;
  const alignRight = box.left + width > innerWidth - edge, above = box.bottom + gap + height > innerHeight - edge && box.top - gap - height > edge;
  const left = Math.max(edge, Math.min(alignRight ? box.right - width : box.left, innerWidth - width - edge));
  panel.style.left = `${left}px`;
  panel.style.top = `${above ? box.top - gap - height : box.bottom + gap}px`;
  panel.style.transformOrigin = `${box.left + box.width / 2 - left}px ${above ? '100%' : '0'}`;
}

function usePopover() {
  const trigger = useRef<HTMLButtonElement>(null), panel = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
  useEffect(() => {
    const element = panel.current;
    if (!element) return;
    const onToggle = (e: ToggleEvent) => { setOpen(e.newState === 'open'); if (e.newState === 'open' && trigger.current) place(element, trigger.current); };
    element.addEventListener('toggle', onToggle as EventListener);
    return () => element.removeEventListener('toggle', onToggle as EventListener);
  }, []);
  useEffect(() => {
    if (!open) return;
    const follow = () => { if (panel.current && trigger.current) place(panel.current, trigger.current); };
    addEventListener('scroll', follow, true); addEventListener('resize', follow);
    return () => { removeEventListener('scroll', follow, true); removeEventListener('resize', follow); };
  }, [open]);
  const show = () => {
    if (!panel.current || !trigger.current || panel.current.matches(':popover-open')) return;
    panel.current.showPopover(); place(panel.current, trigger.current);
  };
  const hide = () => { if (panel.current?.matches(':popover-open')) panel.current.hidePopover(); };
  return { trigger, panel, open, show, hide };
}

export function Menu({ label, icon: Icon, count = 0, children }: { label: string; icon: LucideIcon; count?: number; children: ReactNode }) {
  const id = useId(), { trigger, panel, open } = usePopover();
  return <>
    <button ref={trigger} type="button" className="button" popoverTarget={id} aria-expanded={open}><Icon size={16} aria-hidden="true" />{label}{count > 0 && <span className="count">{count}</span>}</button>
    <div ref={panel} id={id} popover="auto" className="popover menu" role="group" aria-label={label}>{children}</div>
  </>;
}

/** Explains a metric on hover, focus or tap. */
export function Help({ label, children }: { label: string; children: ReactNode }) {
  const id = useId(), { trigger, panel, open, show, hide } = usePopover();
  return <>
    <button ref={trigger} type="button" className="help" aria-label={label} aria-expanded={open} aria-describedby={open ? id : undefined} onClick={show}
      onPointerEnter={e => { if (e.pointerType === 'mouse') show(); }} onPointerLeave={e => { if (e.pointerType === 'mouse') hide(); }}><CircleHelp size={15} aria-hidden="true" /></button>
    <div ref={panel} id={id} popover="auto" className="popover tooltip" role="tooltip">{children}</div>
  </>;
}

type Phase = 'idle' | 'busy' | 'done' | 'fail';
/** The button itself reports progress: idle, busy, then done or failed, then idle again. */
export function ActionButton({ words, icon: Icon, run, disabled }: { words: Record<Phase, string>; icon: LucideIcon; run: () => Promise<boolean> | boolean; disabled?: boolean }) {
  const [phase, setPhase] = useState<Phase>('idle'), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function start() {
    if (phase === 'busy') return;
    clearTimeout(timer.current); setPhase('busy');
    let ok = false;
    try { ok = await run(); } catch { /* reported by the button */ }
    setPhase(ok ? 'done' : 'fail');
    timer.current = setTimeout(() => setPhase('idle'), ok ? 1600 : 4000);
  }
  const icons: Record<Phase, ReactNode> = { idle: <Icon size={16} />, busy: <LoaderCircle size={16} className="spin" />, done: <Check size={16} />, fail: <TriangleAlert size={16} /> };
  return <button type="button" className="button action" data-phase={phase} aria-disabled={phase === 'busy'} disabled={disabled} onClick={() => void start()}>
    <span className="swap">{(Object.keys(icons) as Phase[]).map(p => <span key={p} data-on={p === phase ? '' : undefined} aria-hidden={p !== phase}>{icons[p]}{words[p]}</span>)}</span>
  </button>;
}

export function BookmarkButton({ symbol, saved, onToggle, text = false }: { symbol: string; saved: boolean; onToggle: () => void; text?: boolean }) {
  const { t } = useWords();
  return <button type="button" className={text ? 'button bookmark' : 'icon-button bookmark'} aria-pressed={saved} aria-label={text ? `${saved ? t.watch.saved : t.watch.saveShort}, ${symbol}` : saved ? t.watch.remove(symbol) : t.watch.save(symbol)}
    onClick={e => { e.stopPropagation(); e.currentTarget.dataset.moved = ''; onToggle(); }}>
    <span className="bookmark-icon" aria-hidden="true"><Bookmark size={18} /><Bookmark size={18} className="bookmark-fill" /></span>{text && (saved ? t.watch.saved : t.watch.saveShort)}
  </button>;
}

/** Marks a number for a moment when a refresh really changed it. */
export function Flash({ value, children }: { value: number | null | undefined; children: ReactNode }) {
  const [seen, setSeen] = useState(value), [changes, setChanges] = useState(0);
  if (value !== seen) { setSeen(value); setChanges(changes + 1); }
  return <span key={changes} className={changes ? 'flash' : undefined}>{children}</span>;
}

export const tone = (v: number | null | undefined) => v == null ? 'missing' : Math.abs(v) < .00005 ? 'flat' : v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
export function Change({ value }: { value: number | null }) {
  const { t, f } = useWords();
  return value === null ? <span className="missing" title={t.none}>{f.pct(null)}<span className="sr-only">{t.none}</span></span> : <span className={tone(value)}>{f.pct(value)}</span>;
}

export function Empty({ icon: Icon, title, children }: { icon?: LucideIcon; title: string; children?: ReactNode }) {
  return <div className="empty">{Icon && <Icon size={20} aria-hidden="true" />}<div><strong>{title}</strong>{children}</div></div>;
}
