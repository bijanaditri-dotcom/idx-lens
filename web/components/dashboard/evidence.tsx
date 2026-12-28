'use client';
import { useState } from 'react';
import { ArrowLeftRight, ArrowRight, ExternalLink, Newspaper } from 'lucide-react';
import type { Article, Stock } from '@/lib/types';
import { netForeign } from '@/lib/dashboard';
import { FlowChart, flowRows } from './charts';
import { Empty, Segmented, tone } from './controls';
import { useWords } from './lang';

const mood = (a: Article) => a.sentiment > .2 ? 'positive' : a.sentiment < -.2 ? 'negative' : 'neutral';

export function FlowPanel({ stocks, onSelect, onOpen, onMethod }: { stocks: Stock[]; onSelect: (symbol: string) => void; onOpen?: () => void; onMethod?: () => void }) {
  const { t, f } = useWords(), { net, stocks: count } = netForeign(stocks), ranked = stocks.filter(s => s.foreignWeekly !== null).sort((a, b) => b.foreignWeekly! - a.foreignWeekly!);
  if (!flowRows(stocks).length) return <section className="panel"><Empty icon={ArrowLeftRight} title={t.flow.emptyTitle}><p>{t.flow.empty}</p></Empty></section>;
  return <>
    <section className="panel" aria-labelledby="flow-title">
      <div className="panel-head"><div><h2 id="flow-title">{t.flow.title}</h2><p className="soft">{t.flow.five}</p></div>{onOpen && <button type="button" className="link" onClick={onOpen}>{t.details}<ArrowRight size={15} aria-hidden="true" /></button>}</div>
      <p className="figure"><strong className={tone(net)}>{f.moneySigned(net)}</strong> <span className="soft">{t.flow.latest}, {t.kpi.from(count)}</span></p>
      <FlowChart stocks={stocks} />
      {onMethod && <button type="button" className="link" onClick={onMethod}>{t.flow.method}<ArrowRight size={15} aria-hidden="true" /></button>}
    </section>
    {!onOpen && ranked.length > 0 && <section className="panel" aria-labelledby="rank-title"><div className="panel-head"><h2 id="rank-title">{t.flow.ranking}</h2></div>
      <ul className="rank-list">{ranked.map(s => <li key={s.symbol}><button type="button" onClick={() => onSelect(s.symbol)}><span className="who"><strong>{s.symbol}</strong><small>{s.name}</small></span><span className="soft">{t.flow.patterns[s.bandar]}</span><b className={tone(s.foreignWeekly)}>{f.moneySigned(s.foreignWeekly)}</b></button></li>)}</ul></section>}
  </>;
}

export function ArticleItem({ article: a, onSelect }: { article: Article; onSelect?: (symbol: string) => void }) {
  const { t, f } = useWords(), kind = mood(a);
  return <li className="article"><p className="soft"><span>{a.publisher}</span> <time dateTime={a.publishedAt}>{f.stamp(a.publishedAt)}</time></p>
    {a.url ? <a href={a.url} target="_blank" rel="noopener noreferrer">{a.title}<ExternalLink size={13} aria-hidden="true" /></a> : <p>{a.title}</p>}
    <p>{onSelect && a.relevance[0] && <button type="button" className="link" onClick={() => onSelect(a.relevance[0])}>{a.relevance[0]}</button>}<span className={`mood ${kind}`}>{t.news[kind]}</span></p></li>;
}

type Source = 'all' | 'stockbit' | 'news' | 'x';
export function NewsPanel({ articles, stocks, onSelect, onOpen }: { articles: Article[]; stocks: Stock[]; onSelect: (symbol: string) => void; onOpen?: () => void }) {
  const { t, f } = useWords(), [source, setSource] = useState<Source>('all');
  if (!articles.length) return <section className="panel"><Empty icon={Newspaper} title={t.news.emptyTitle}><p>{t.news.empty}</p></Empty></section>;
  const shown = articles.filter(a => source === 'all' || (source === 'x' ? a.channel === 'social' : source === 'stockbit' ? a.publisher.startsWith('Stockbit') : a.channel === 'news' && !a.publisher.startsWith('Stockbit')));
  const share = (kind: string) => shown.length ? shown.filter(a => mood(a) === kind).length / shown.length : 0, scored = stocks.filter(s => s.layers.sentiment.score !== null);
  return <section className="panel" aria-labelledby="news-title">
    <div className="panel-head"><div><h2 id="news-title">{onOpen ? t.news.title : t.news.meter}</h2>{scored.length > 0 && <p className="soft">{t.news.mood(scored.length, scored.filter(s => s.sentimentLabel === 'Positive').length)}</p>}</div>
      {onOpen && <button type="button" className="link" onClick={onOpen}>{t.news.open}<ArrowRight size={15} aria-hidden="true" /></button>}</div>
    {!onOpen && <Segmented label={t.news.filter} value={source} onChange={setSource} options={[{ value: 'all', label: t.all }, { value: 'stockbit', label: t.news.stockbit }, { value: 'news', label: t.news.other }, { value: 'x', label: t.news.x }]} />}
    {shown.length > 0 ? <><div className="tone" role="img" aria-label={`${t.news.meter}. ${(['positive', 'neutral', 'negative'] as const).map(k => `${t.news[k]} ${f.whole(share(k))}`).join(', ')}`}>
      <span className="tone-track">{(['positive', 'neutral', 'negative'] as const).map(k => share(k) > 0 && <i key={k} className={k} style={{ flexGrow: share(k) }} />)}</span>
      <span className="legend">{(['positive', 'neutral', 'negative'] as const).map(k => <span key={k}><i className={`key ${k}`} />{t.news[k]} {f.whole(share(k))}</span>)}</span></div>
      <ul className="articles">{shown.slice(0, onOpen ? 3 : 20).map(a => <ArticleItem key={a.id} article={a} onSelect={onSelect} />)}</ul></> : <p className="soft pad">{t.news.emptyFilter}</p>}
    {!onOpen && <p className="soft">{t.news.note}</p>}
  </section>;
}
