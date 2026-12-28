'use client';
import { ExternalLink } from 'lucide-react';
import type { MarketData } from '@/lib/types';
import { useWords } from './lang';
import { Score, ScoreLabel } from './ui';

export type Scan = { running: boolean; remaining: number; error: 'paused' | 'retry' | null };
export function UniverseStatus({ data, scan }: { data: MarketData; scan: Scan }) {
  const { t, f } = useWords(), u = data.universe;
  if (!u) return null;
  const remaining = scan.running ? scan.remaining : u.due, done = Math.max(0, u.total - remaining), progress = Math.max(0, Math.min(100, done / u.total * 100));
  return <section className="panel" aria-labelledby="universe-title">
    <div className="panel-head"><div><h2 id="universe-title">{t.universe.title}</h2><p className="soft">{t.universe.text}</p></div><p className="soft" role="status">{scan.running ? t.universe.scanning : remaining ? t.universe.queued : t.universe.done}</p></div>
    <dl className="facts">{([[u.total, t.universe.registered], [u.scanned, t.universe.priced], [u.failed, t.universe.failed], [done, t.universe.processed]] as const).map(([n, label]) => <div key={label}><dt>{label}</dt><dd>{f.price(n)}</dd></div>)}</dl>
    <div className="meter wide" role="progressbar" aria-label={t.universe.progress} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}><i style={{ width: `${progress}%` }} /></div>
    <p className="soft">{scan.error ? t.universe[scan.error] : t.universe.foot} {t.universe.note} <a href={u.registryUrl} target="_blank" rel="noopener noreferrer">{t.universe.registry}<ExternalLink size={13} aria-hidden="true" /></a></p>
  </section>;
}
export function DailyResearch({ data, onSelect }: { data: MarketData; onSelect: (symbol: string) => void }) {
  const { t, f, tr } = useWords(), daily = data.daily;
  if (!daily) return null;
  return <section className="panel" aria-labelledby="daily-title">
    <div className="panel-head"><div><h2 id="daily-title">{t.universe.shortlist}</h2><p className="soft">{t.universe.shortlistText(f.price(daily.priced), daily.buys)}</p></div><p className="soft">{f.stamp(daily.asOf)}</p></div>
    {daily.candidates.length ? <ul className="candidates">{daily.candidates.map(s => <li key={s.symbol}><button type="button" onClick={() => onSelect(s.symbol)}>
      <span className="who"><strong>{s.symbol}</strong><small>{s.name}</small></span><Score value={s.score} coverage={s.coverage} /><ScoreLabel value={s.signal} />
      <span className="reason"><span>{tr(s.reasons[0] ?? '')}</span><small>{t.universe.evidence(f.whole(s.coverage), f.money(s.averageTurnover20d))}{s.signal === 'INCOMPLETE' && `. ${t.universe.partial}`}</small></span>
    </button></li>)}</ul> : <p className="soft pad">{t.universe.empty}</p>}
    <p className="soft" lang="en">{daily.method}</p>
  </section>;
}
