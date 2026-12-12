// Conversioni tra ora locale (es. Europe/Rome) e timestamp UTC, senza librerie esterne.

function partsInZone(ms: number, tz: string): Record<string, number> {
  const f = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
  const out: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) if (p.type !== 'literal') out[p.type] = Number(p.value);
  return out;
}

/** Scarto in millisecondi tra il fuso `tz` e UTC nell'istante `ms`. */
export function zoneOffset(ms: number, tz: string): number {
  const p = partsInZone(ms, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** "2026-12-20T18:00" letto come ora locale di `tz` → timestamp UTC in ms. Null se non valido. */
export function localToUtc(local: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})$/.exec(local.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  let utc = naive - zoneOffset(naive, tz);
  utc = naive - zoneOffset(utc, tz); // secondo passaggio per i cambi d'ora
  return utc;
}

/** Timestamp → "2026-12-20T18:00" nell'ora locale di `tz`. */
export function utcToLocal(ms: number, tz: string): string {
  const p = partsInZone(ms, tz);
  const z = (n: number) => String(n).padStart(2, '0');
  return `${p.year}-${z(p.month)}-${z(p.day)}T${z(p.hour)}:${z(p.minute)}`;
}

/** Timestamp → "sabato 20 dicembre, 18:00". */
export function humanDate(ms: number, tz: string): string {
  return new Intl.DateTimeFormat('it-IT', {
    timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ms));
}
