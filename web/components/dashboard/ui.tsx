'use client';
import type { Stamp, Stock } from '@/lib/types';
import { useWords } from './lang';

export const LAYERS = [['fundamental', .3], ['technical', .35], ['flow', .2], ['sentiment', .15]] as const;
export function ScoreLabel({ value }: { value: Stock['recommendation'] }) {
  const { t } = useWords();
  return <span className={`score-label ${value.toLowerCase()}`}>{t.score.labels[value]}</span>;
}
export function ScoreBars({ stock }: { stock: Stock }) {
  const { t, f } = useWords();
  return <dl className="score-bars">{LAYERS.map(([key, weight]) => <div key={key}><dt>{t.score.layers[key]} <small>{f.whole(weight)}</small></dt><dd>{f.price(stock.layers[key].score)}</dd><span className="meter" aria-hidden="true"><i style={{ width: `${stock.layers[key].score ?? 0}%` }} /></span></div>)}</dl>;
}
export function Score({ value, coverage }: { value: number | null; coverage: number }) {
  const { t, f } = useWords();
  return <span className="score" title={t.detail.scoreNote(f.whole(coverage))}>{f.price(value)}<span className="meter" aria-hidden="true"><i style={{ width: `${value ?? 0}%` }} /></span></span>;
}
export function Provenance({ stamp }: { stamp: Stamp | null }) {
  const { t, f, tr } = useWords();
  if (!stamp) return <p className="soft">{t.detail.noSource}</p>;
  const age = stamp.kind === 'demo' ? t.detail.demo : stamp.stale ? t.detail.stale : stamp.delayMinutes === null ? t.detail.delayUnknown : t.detail.delay(stamp.delayMinutes);
  return <p className="soft">{tr(stamp.source)}, {f.stamp(stamp.asOf)}, {age}</p>;
}
