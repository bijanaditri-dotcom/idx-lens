import { publicSignals, signalsSchema, type Signals } from '../signals';

/** Output of ml/signals.py for the server application, or null. Buy/sell states appear in local development only. */
export async function readSignals(): Promise<Signals | null> {
  const local = process.env.NODE_ENV === 'development';
  try {
    const { readFile } = await import('node:fs/promises'), { join } = await import('node:path');
    for (const name of local ? ['signals.local.json', 'signals.json'] : ['signals.json']) {
      const text = await readFile(join(process.cwd(), 'data', name), 'utf8').catch(() => null);
      if (text) { const report = signalsSchema.parse(JSON.parse(text)); return local ? report : publicSignals(report); }
    }
  } catch { /* no file system on this host, or an unreadable file */ }
  return null;
}
