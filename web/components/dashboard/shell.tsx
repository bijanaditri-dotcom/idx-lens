'use client';
import { useState, type Ref } from 'react';
import { ArrowLeftRight, Bookmark, BookOpen, ChartColumnIncreasing, ChartNoAxesCombined, Database, FlaskConical, LayoutDashboard, ListFilter, Menu, Moon, Newspaper, PanelLeftClose, PanelLeftOpen, Settings2, Sigma, Sun, SunDim, type LucideIcon } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { Help, Segmented, Switch } from './controls';
import { Dialog } from './dialog';
import { useWords } from './lang';
import { StockSearch, type Listed } from './search';

export const VIEWS = ['overview', 'daily', 'screener', 'watchlist', 'flow', 'news', 'signals', 'unusual', 'evaluation', 'sources', 'method', 'preferences'] as const;
export type View = typeof VIEWS[number];
const ICONS: Record<View, LucideIcon> = { overview: LayoutDashboard, daily: SunDim, screener: ListFilter, watchlist: Bookmark, flow: ArrowLeftRight, news: Newspaper, signals: Sigma, unusual: ChartNoAxesCombined, evaluation: FlaskConical, sources: Database, method: BookOpen, preferences: Settings2 };
const GROUPS = [['workspace', ['overview', 'daily', 'screener', 'watchlist', 'flow', 'news']], ['analytics', ['signals', 'unusual', 'evaluation']], ['settings', ['sources', 'method', 'preferences']]] as const;

export type NavProps = { view: View; go: (view: View) => void; saved: number; hidden: View[]; empty: View[] };
function NavList({ view, go, saved, hidden, empty }: NavProps) {
  const { t } = useWords();
  return <nav aria-label={t.nav.main}>{GROUPS.map(([group, views]) => <div key={group} className="nav-group"><p>{t.nav[group]}</p><ul>
    {views.filter(v => !hidden.includes(v)).map(v => { const Icon = ICONS[v]; return <li key={v}><button type="button" className="nav-item" aria-current={v === view ? 'page' : undefined} data-tip={t.nav[v]} onClick={() => go(v)}>
      <Icon size={19} aria-hidden="true" /><span>{t.nav[v]}</span>{v === 'watchlist' && saved > 0 && <small>{saved}</small>}{empty.includes(v) && <small>{t.nav.noData}</small>}</button></li>; })}</ul></div>)}</nav>;
}
const Brand = ({ go }: { go: (view: View) => void }) => {
  const { t } = useWords();
  return <button type="button" className="brand" onClick={() => go('overview')} aria-label={t.home}><span className="brand-mark"><ChartColumnIncreasing size={20} /></span><span className="brand-name">idx<i>lens</i></span></button>;
};

export function Sidebar({ collapsed, setCollapsed, ...nav }: NavProps & { collapsed: boolean; setCollapsed: (next: boolean) => void }) {
  const { t } = useWords(), label = collapsed ? t.nav.expand : t.nav.collapse;
  return <aside className="sidebar"><Brand go={nav.go} /><NavList {...nav} />
    <button type="button" className="nav-item nav-toggle" aria-expanded={!collapsed} data-tip={label} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <PanelLeftOpen size={19} aria-hidden="true" /> : <PanelLeftClose size={19} aria-hidden="true" />}<span>{label}</span></button></aside>;
}

export function Topbar({ stocks, recent, onPick, searchRef, shortcut, lang, setLang, dark, setDark, status, go }: {
  stocks: Listed[]; recent: string[]; onPick: (symbol: string) => void; searchRef: Ref<HTMLInputElement>; shortcut: string; lang: Lang; setLang: (l: Lang) => void; dark: boolean; setDark: (d: boolean) => void;
  status: { market: string; open: boolean; note: string | null; data: string; warn: boolean } | null; go: (view: View) => void;
}) {
  const { t } = useWords();
  return <header className="topbar"><Brand go={go} />
    <div className="search-slot"><StockSearch stocks={stocks} recent={recent} onPick={onPick} inputRef={searchRef} shortcut={shortcut} /></div>
    {status && <div className="top-status"><span className={status.open ? 'is-open' : ''}><i aria-hidden="true" />{status.market}{status.note && <Help label={status.market}>{status.note}</Help>}</span><button type="button" className={status.warn ? 'warn' : ''} onClick={() => go('sources')}>{status.data}</button></div>}
    <div className="top-language"><Segmented label={t.language} value={lang} onChange={setLang} options={[{ value: 'id', label: 'ID', name: 'Bahasa Indonesia' }, { value: 'en', label: 'EN', name: 'English' }]} /></div>
    <Switch checked={dark} onChange={setDark} label={t.theme} icon={dark ? <Moon size={12} /> : <Sun size={12} />} />
  </header>;
}

export function BottomNav({ lang, setLang, ...nav }: NavProps & { lang: Lang; setLang: (l: Lang) => void }) {
  const { t } = useWords(), [open, setOpen] = useState(false), main = ['overview', 'screener', 'watchlist', 'signals'] as const;
  const names = { overview: t.nav.overview, screener: t.nav.screenerShort, watchlist: t.nav.watchlist, signals: t.nav.signalsShort };
  return <><nav className="bottom-nav" aria-label={t.nav.main}>
    {main.map(v => { const Icon = ICONS[v]; return <button key={v} type="button" aria-current={nav.view === v ? 'page' : undefined} onClick={() => nav.go(v)}><Icon size={20} aria-hidden="true" />{names[v]}</button>; })}
    <button type="button" aria-expanded={open} data-current={!main.includes(nav.view as typeof main[number]) ? '' : undefined} onClick={() => setOpen(true)}><Menu size={20} aria-hidden="true" />{t.nav.more}</button></nav>
    {open && <Dialog kind="sheet" title={t.nav.more} onClose={() => setOpen(false)}><div className="sheet-language"><span>{t.language}</span><Segmented label={t.language} value={lang} onChange={setLang} options={[{ value: 'id', label: 'Indonesia' }, { value: 'en', label: 'English' }]} /></div>
      <NavList {...nav} go={v => { setOpen(false); nav.go(v); }} /></Dialog>}</>;
}
