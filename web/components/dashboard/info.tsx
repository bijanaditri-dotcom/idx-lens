'use client';
import { useState } from 'react';
import { ExternalLink, RotateCcw, Trash2 } from 'lucide-react';
import type { MarketData } from '@/lib/types';
import type { Signals } from '@/lib/signals';
import type { Lang } from '@/lib/i18n';
import { Segmented } from './controls';
import { IntegrationsPanel } from './integrations-panel';
import { useWords } from './lang';
import { LAYERS } from './ui';

const REPO = 'https://github.com/bijanaditri-dotcom/idx-lens';

export function MethodText({ heading: H = 'h3' }: { heading?: 'h2' | 'h3' }) {
  const { t, f } = useWords(), m = t.method;
  return <div className="prose">
    <H>{m.decomposition}</H><p>{t.signal.splitText}</p><H>{m.control}</H><p>{m.controlText}</p><H>{m.range}</H><p>{m.rangeText}</p><H>{m.trend}</H><p>{m.trendText}</p>
    <H>{t.score.title}</H><dl className="weights">{LAYERS.map(([key, weight]) => <div key={key}><dt>{t.score.layers[key]} <b>{f.whole(weight)}</b></dt><dd>{t.score.weights[key]}</dd></div>)}</dl>
    <p className="formula">{t.score.formula}</p><p>{t.score.missing}</p><p>{t.score.gates}</p><p>{t.score.limits}</p>
    <p><a href={`${REPO}/blob/main/docs/signals.md`} target="_blank" rel="noopener noreferrer">{m.docs}<ExternalLink size={13} aria-hidden="true" /></a></p><p>{m.disclaimer}</p>
  </div>;
}

export function SourcesPage({ data, signals, news, isStatic }: { data: MarketData; signals: Signals | null; news: { all: number; social: number }; isStatic: boolean }) {
  const { t, f, tr } = useWords(), s = t.sources, n = data.stocks.length;
  const rows: [string, string][] = [
    [s.provider, tr(data.provider)], [s.price, `${tr(data.stocks[0]?.quote.source ?? data.index.quote.source)}, ${f.stamp(data.snapshotAt)}`], [s.history, s.historyValue(data.stocks.filter(x => x.candles.length > 1).length, n)],
    [s.signals, signals ? s.computed(f.date(signals.asOf)) : t.kpi.unavailable], [s.fundamentals, s.fresh(data.stocks.filter(x => x.fundamentalSource && !x.fundamentalSource.stale).length, n)],
    [s.flow, s.fresh(data.stocks.filter(x => x.foreignDaily !== null).length, n)], [s.news, s.items(news.all, news.social)], [s.tv, s.tvValue], [s.calendar, data.session.calendarVerified ? s.calendarYes : s.calendarNo],
  ];
  return <>
    <section className="panel"><dl className="source-rows">{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></section>
    <IntegrationsPanel sources={data.sources ?? []} staticMode={isStatic} />
    <section className="panel" aria-labelledby="notes-title"><div className="panel-head"><h2 id="notes-title">{s.notes}</h2></div><ul className="notes">{data.warnings.map(w => <li key={w}>{tr(w)}</li>)}</ul>
      <p><a href={REPO} target="_blank" rel="noopener noreferrer">{s.repo}<ExternalLink size={13} aria-hidden="true" /></a></p></section>
  </>;
}

export type Theme = 'dark' | 'light' | 'system';
export function PreferencesPage({ theme, setTheme, lang, setLang, saved, clearSaved, recent, clearRecent, resetColumns }: {
  theme: Theme; setTheme: (t: Theme) => void; lang: Lang; setLang: (l: Lang) => void; saved: number; clearSaved: () => void; recent: number; clearRecent: () => void; resetColumns: () => void;
}) {
  const { t } = useWords(), p = t.prefs, [asking, setAsking] = useState(false), [done, setDone] = useState('');
  return <section className="panel settings" aria-label={t.head.preferences}>
    <div><h2>{t.themeChoice}</h2><Segmented label={t.themeChoice} value={theme} onChange={setTheme} options={(['dark', 'light', 'system'] as const).map(value => ({ value, label: t.themes[value] }))} /></div>
    <div><h2>{t.language}</h2><Segmented label={t.language} value={lang} onChange={setLang} options={[{ value: 'id', label: 'Bahasa Indonesia' }, { value: 'en', label: 'English' }]} /></div>
    <div><span><h2>{p.table}</h2><p className="soft">{p.tableText}</p></span><button type="button" className="button" onClick={() => { resetColumns(); setDone(p.table); }}><RotateCcw size={16} aria-hidden="true" />{p.resetColumns}</button></div>
    <div><span><h2>{p.recent}</h2><p className="soft">{p.recentText}</p></span><button type="button" className="button" disabled={!recent} onClick={() => { clearRecent(); setDone(p.recent); }}><Trash2 size={16} aria-hidden="true" />{p.clearRecent}</button></div>
    <div><span><h2>{p.clear}</h2><p className="soft">{asking ? p.clearAsk(saved) : p.clearText(saved)}</p></span>
      {asking ? <span className="confirm"><button type="button" className="button danger" autoFocus onClick={() => { clearSaved(); setAsking(false); setDone(p.clear); }}>{p.clearYes}</button><button type="button" className="button" onClick={() => setAsking(false)}>{p.cancel}</button></span>
        : <button type="button" className="button" disabled={!saved} onClick={() => setAsking(true)}><Trash2 size={16} aria-hidden="true" />{p.clear}</button>}</div>
    <p className="sr-only" role="status">{done && `${done}: ${p.cleared}`}</p>
  </section>;
}
