'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { useWords } from './lang';

/** Native modal: focus stays inside, Escape and a click outside close it, focus and scroll position return afterwards. */
export function Dialog({ title, onClose, children, kind = 'drawer', heading }: { title: string; onClose: () => void; children: ReactNode; kind?: 'drawer' | 'sheet' | 'full'; heading?: ReactNode }) {
  const { t } = useWords(), ref = useRef<HTMLDialogElement>(null), closing = useRef(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null, dialog = ref.current, { overflow } = document.documentElement.style, { paddingRight } = document.body.style;
    if (dialog && !dialog.open) dialog.showModal();
    document.body.style.paddingRight = `${innerWidth - document.documentElement.clientWidth}px`; // keeps the page still when its scrollbar goes away
    document.documentElement.style.overflow = 'hidden';
    return () => { dialog?.close(); document.documentElement.style.overflow = overflow; document.body.style.paddingRight = paddingRight; previous?.focus({ preventScroll: true }); };
  }, []);
  function close() {
    if (closing.current || !ref.current) return;
    closing.current = true; ref.current.dataset.closing = '';
    setTimeout(onClose, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200);
  }
  return <dialog ref={ref} className={`dialog ${kind}`} aria-label={title} onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-inner"><div className="dialog-head">{heading ?? <h2>{title}</h2>}<button type="button" className="icon-button" onClick={close} aria-label={t.close}><X size={20} /></button></div>{children}</div>
  </dialog>;
}
