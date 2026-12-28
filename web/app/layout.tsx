import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'IDX Lens, riset saham Indonesia', description: 'Harga, penyaring saham, watchlist, dan sinyal statistik untuk saham Indonesia.', icons: { icon: '/favicon.svg', shortcut: '/favicon.svg' } };
// Runs before the first paint, so a stored light theme never flashes dark.
const theme = `try{var t=localStorage.getItem('idx-lens-theme');if(t==='light'||t==='system')document.documentElement.dataset.theme=t}catch(e){}`;
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id" data-theme="dark" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: theme }} /></head><body>{children}</body></html>;
}
