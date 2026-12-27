export type Lang = 'id' | 'en';

const id = {
  title: 'IDX Lens, baca gerak saham Indonesia',
  search: 'Cari kode atau nama saham', theme: 'Ganti tema terang atau gelap', language: 'Bahasa',
  skip: 'Lewati ke daftar saham',
  loading: 'Memuat data pasar', failed: 'Data pasar tidak bisa dimuat.', retry: 'Muat ulang',
  kept: 'Koneksi terputus. Yang tampil adalah data terakhir yang berhasil dimuat.',
  indexMove: (move: string) => `IHSG ${move}.`,
  up: (v: string) => `naik ${v}`, down: (v: string) => `turun ${v}`, flat: 'tidak berubah',
  leader: (s: string, own: string) => `${s} bergerak paling lepas dari pasar: ${own} dari sahamnya sendiri.`,
  quotesOnly: (up: number, n: number) => `${up} dari ${n} saham naik.`,
  closing: (d: string, age: number) => `Penutupan ${d}${age > 1 ? `, ${age} hari lalu` : ''}.`,
  demo: 'Mode contoh. Semua harga di halaman ini buatan, bukan data pasar.',
  noSplit: 'Pembagian gerak, tren, dan rentang harga belum tersedia untuk data ini.',
  expired: 'Data ini lebih dari 7 hari. Saran beli atau jual tidak ditampilkan sampai data diperbarui.',
  board: 'Seberapa besar gerak karena pasar, seberapa besar karena sahamnya',
  boardPlain: 'Harga terakhir',
  boardNote: 'Bagian pasar dihitung dari kepekaan saham terhadap IHSG. Sisanya milik saham itu sendiri: kabar perusahaan, sektor, atau transaksi besar.',
  market: 'Ikut pasar', own: 'Dari sahamnya sendiri', total: 'Perubahan',
  stock: 'Saham', price: 'Harga', status: 'Keadaan', advice: 'Saran aturan', split: 'Pembagian gerak',
  sort: 'Urutkan', byOwn: 'Gerak sendiri terbesar', byChange: 'Perubahan tertinggi', byCode: 'Kode A ke Z',
  download: 'Unduh CSV', none: 'Tidak ada saham yang cocok dengan pencarian ini.', clear: 'Hapus pencarian',
  usual: 'Wajar', unusual: 'Tak biasa', trendUp: 'Tren naik', trendDown: 'Tren turun',
  buy: 'Beli', sell: 'Jual', wait: 'Tunggu',
  buyLong: 'Beli, atau tetap pegang kalau sudah punya', sellLong: 'Jual, atau jangan beli dulu', waitLong: 'Tunggu dulu',
  why: {
    buy: (f: number, s: number, d: string) => `Rata-rata harga ${f} sesi ada di atas rata-rata ${s} sesi sejak ${d}.`,
    sell: (f: number, s: number, d: string) => `Rata-rata harga ${f} sesi ada di bawah rata-rata ${s} sesi sejak ${d}.`,
    unusual_move: 'Gerak hari ini di luar kebiasaan saham ini. Aturan menunda keputusan satu sesi. Periksa dulu kabarnya.',
    old_bar: 'Data saham ini tertinggal dari saham lain.',
    expired: 'Data sudah lebih dari 7 hari.',
  },
  publicTrend: 'Situs publik hanya menampilkan tren. Saran beli atau jual ada di versi lokal.',
  record: 'Rekam jejak aturan ini',
  recordWorse: 'Aturan ini kalah dari beli dan tahan.', recordBetter: 'Aturan ini mengalahkan beli dan tahan.',
  recordSame: 'Belum ada bukti aturan ini lebih baik dari beli dan tahan.',
  ruleName: 'Mengikuti aturan', holdName: 'Beli dan tahan', perYear: 'per tahun', worst: 'penurunan terdalam',
  recordNote: (a: string, b: string, n: number, buy: string, sell: string) =>
    `${a} sampai ${b}, ${n} saham, biaya beli ${buy} dan jual ${sell}, tanpa pajak dividen.`,
  history: 'Harga dan rentang 5 sesi ke depan', period: 'Rentang waktu', m3: '3 bulan', m6: '6 bulan', y1: '1 tahun',
  noHistory: 'Belum ada riwayat harian untuk saham ini.',
  closeLine: 'Harga', avg: (n: number) => `Rata-rata ${n} sesi`,
  rangeRow: (p: string) => `Peluang ${p}`, rangeText: (lo: string, hi: string) => `${lo} sampai ${hi}`,
  rangeNote: (a: string, b: string, n: string) => `Rentang serupa di masa lalu menampung ${a} dan ${b} dari ${n} kasus. Garis tengahnya harga terakhir, karena arah tidak diprediksi.`,
  monitor: 'Apakah gerak sendirinya wajar?',
  monitorNote: 'Tiap titik adalah satu sesi. Di luar garis batas berarti lebih besar dari 99% sesi saham ini sebelumnya.',
  monitorNone: 'Butuh riwayat harian saham dan IHSG.', alarms: (n: number) => `Sesi tak biasa dalam 60 sesi terakhir: ${n}.`,
  sentence: (t: string, m: string, o: string) => `${t}: ${m} ikut pasar, ${o} dari sahamnya sendiri.`,
  table: 'Lihat sebagai tabel', date: 'Tanggal', value: 'Nilai', limit: 'Batas',
  sources: 'Sumber dan cara baca',
  sourceText: (s: string, d: string) => `Sumber harga: ${s}. Snapshot diekspor ${d}. Ini bukan harga langsung.`,
  methodText: 'Aturan tren dan rentang memakai harga yang disesuaikan untuk aksi korporasi. Rumus dan hasil ujinya ada di docs/signals.md.',
  disclaimer: 'Untuk belajar dan riset. Ini bukan nasihat investasi dan tidak mempertimbangkan keadaan keuanganmu.',
  repo: 'Kode sumber di GitHub', noChange: 'belum ada',
};
type Text = typeof id;
const en: Text = {
  title: 'IDX Lens, read Indonesian stock moves',
  search: 'Search a ticker or company', theme: 'Switch between light and dark', language: 'Language',
  skip: 'Skip to the stock list',
  loading: 'Loading market data', failed: 'Market data could not be loaded.', retry: 'Load again',
  kept: 'Connection lost. This is the last data that loaded.',
  indexMove: move => `IHSG ${move}.`,
  up: v => `rose ${v}`, down: v => `fell ${v}`, flat: 'did not change',
  leader: (s, own) => `${s} moved furthest from the market: ${own} of its own.`,
  quotesOnly: (up, n) => `${up} of ${n} stocks rose.`,
  closing: (d, age) => `Close of ${d}${age > 1 ? `, ${age} days ago` : ''}.`,
  demo: 'Example mode. Every price on this page is made up, not market data.',
  noSplit: 'The split of each move, the trend and the price range are not available for this data yet.',
  expired: 'This data is more than 7 days old. Buy and sell states stay hidden until it is updated.',
  board: 'How much of each move came from the market, and how much from the stock',
  boardPlain: 'Latest prices',
  boardNote: 'The market part follows from how sensitive the stock is to IHSG. The rest is the stock itself: company news, its sector, or large trades.',
  market: 'With the market', own: 'From the stock itself', total: 'Change',
  stock: 'Stock', price: 'Price', status: 'State', advice: 'Rule says', split: 'Split of the move',
  sort: 'Sort by', byOwn: 'Largest own move', byChange: 'Highest change', byCode: 'Ticker A to Z',
  download: 'Download CSV', none: 'No stock matches this search.', clear: 'Clear search',
  usual: 'Usual', unusual: 'Unusual', trendUp: 'Trend up', trendDown: 'Trend down',
  buy: 'Buy', sell: 'Sell', wait: 'Wait',
  buyLong: 'Buy, or keep holding if you own it', sellLong: 'Sell, or do not buy yet', waitLong: 'Wait',
  why: {
    buy: (f, s, d) => `The ${f}-session average price has been above the ${s}-session average since ${d}.`,
    sell: (f, s, d) => `The ${f}-session average price has been below the ${s}-session average since ${d}.`,
    unusual_move: 'This move is outside what is usual for the stock. The rule waits one session. Check the news first.',
    old_bar: 'This stock has older data than the others.',
    expired: 'The data is more than 7 days old.',
  },
  publicTrend: 'The public site shows the trend only. Buy and sell states are in the local version.',
  record: 'Track record of this rule',
  recordWorse: 'This rule has done worse than buying and holding.', recordBetter: 'This rule has beaten buying and holding.',
  recordSame: 'No evidence yet that this rule is better than buying and holding.',
  ruleName: 'Following the rule', holdName: 'Buy and hold', perYear: 'a year', worst: 'worst fall',
  recordNote: (a, b, n, buy, sell) => `${a} to ${b}, ${n} stocks, costs of ${buy} to buy and ${sell} to sell, dividend tax not counted.`,
  history: 'Price and range for the next 5 sessions', period: 'Period', m3: '3 months', m6: '6 months', y1: '1 year',
  noHistory: 'No daily history for this stock yet.',
  closeLine: 'Price', avg: n => `${n}-session average`,
  rangeRow: p => `${p} chance`, rangeText: (lo, hi) => `${lo} to ${hi}`,
  rangeNote: (a, b, n) => `Similar past ranges held in ${a} and ${b} of ${n} cases. The centre is the last price, because direction is not predicted.`,
  monitor: 'Is its own move usual?',
  monitorNote: 'Each dot is one session. Outside the limit lines means larger than 99% of the stock’s earlier sessions.',
  monitorNone: 'Needs daily history for the stock and IHSG.', alarms: n => `Unusual sessions in the last 60: ${n}.`,
  sentence: (t, m, o) => `${t}: ${m} with the market, ${o} from the stock itself.`,
  table: 'Show as a table', date: 'Date', value: 'Value', limit: 'Limit',
  sources: 'Sources and how to read this',
  sourceText: (s, d) => `Price source: ${s}. Snapshot exported ${d}. These are not live prices.`,
  methodText: 'The trend rule and ranges use prices adjusted for corporate actions. Formulas and test results are in docs/signals.md.',
  disclaimer: 'For learning and research. This is not investment advice and does not consider your finances.',
  repo: 'Source code on GitHub', noChange: 'none',
};
export const strings: Record<Lang, Text> = { id, en };

export function formats(lang: Lang) {
  const locale = lang === 'id' ? 'id-ID' : 'en-GB';
  const minus = (s: string) => s.replace(/^-/, '−');
  const pct = new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' });
  const plain = new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const share = new Intl.NumberFormat(locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const price = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const index = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta' });
  return {
    pct: (v: number) => minus(pct.format(v)), plain: (v: number) => minus(plain.format(v)), share: (v: number) => minus(share.format(v)),
    price: (v: number) => price.format(v), index: (v: number) => index.format(v),
    decimal: (v: number) => minus(new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(v)),
    date: (v: string) => date.format(new Date(v.length === 10 ? `${v}T12:00:00+07:00` : v)),
  };
}
export type Formats = ReturnType<typeof formats>;
