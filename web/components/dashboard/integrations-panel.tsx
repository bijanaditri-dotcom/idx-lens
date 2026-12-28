'use client';
import { ExternalLink } from 'lucide-react';
import type { IntegrationSource } from '@/lib/types';
import { useWords } from './lang';

export function SourceCards({ sources }: { sources: IntegrationSource[] }) {
  const { t, f, tr } = useWords();
  if (!sources.length) return <p className="soft">{t.sources.noStatus}</p>;
  return <ul className="source-list">{sources.map(s => <li key={s.id}><p><strong>{tr(s.name)}</strong><span className={`source-state ${s.status}`}>{t.sources.status[s.status]}</span></p><p className="soft">{tr(s.detail)}</p>
    <p className="soft">{s.platform === 'market' ? t.sources.tickers(s.itemCount) : t.sources.matched(s.itemCount)}{s.checkedAt && `, ${f.stamp(s.checkedAt)}`}</p></li>)}</ul>;
}
export function IntegrationsPanel({ sources, staticMode }: { sources: IntegrationSource[]; staticMode: boolean }) {
  const { t } = useWords();
  return <section className="panel" aria-labelledby="connections-title">
    <div className="panel-head"><h2 id="connections-title">{staticMode ? t.sources.staticTitle : t.sources.autoTitle}</h2></div><p className="soft">{staticMode ? t.sources.staticText : t.sources.autoText}</p>
    <SourceCards sources={sources} />
    {!staticMode && <><h3>{t.sources.evidenceTitle}</h3><p className="soft">{t.sources.evidenceText}</p>
      <details><summary>{t.sources.xTitle}</summary><p className="soft">{t.sources.xText} <a href="https://developer.x.com/" target="_blank" rel="noopener noreferrer">{t.sources.xLink}<ExternalLink size={13} aria-hidden="true" /></a></p></details></>}
  </section>;
}
