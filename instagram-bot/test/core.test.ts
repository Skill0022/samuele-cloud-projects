import { describe, it, expect } from 'vitest';
import { localToUtc, utcToLocal } from '../src/time';
import { verifyInitData } from '../src/telegram';
import { nextStep } from '../src/scheduler';

const TZ = 'Europe/Rome';

describe('ora locale', () => {
  it('converte in inverno (UTC+1)', () => {
    expect(new Date(localToUtc('2026-12-20T18:00', TZ)!).toISOString()).toBe('2026-12-20T17:00:00.000Z');
  });
  it('converte in estate (UTC+2)', () => {
    expect(new Date(localToUtc('2026-07-10T09:30', TZ)!).toISOString()).toBe('2026-07-10T07:30:00.000Z');
  });
  it('accetta lo spazio al posto della T e rifiuta date sbagliate', () => {
    expect(localToUtc('2026-12-20 18:00', TZ)).not.toBeNull();
    expect(localToUtc('domani alle 18', TZ)).toBeNull();
    expect(localToUtc('2026-13-01T10:00', TZ)).toBeNull();
  });
  it('fa il giro completo', () => {
    expect(utcToLocal(localToUtc('2027-03-28T10:15', TZ)!, TZ)).toBe('2027-03-28T10:15');
  });
});

async function sign(fields: Record<string, string>, token: string): Promise<string> {
  const enc = new TextEncoder();
  const hmac = async (key: ArrayBuffer | Uint8Array, data: string) =>
    crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(data));
  const check = Object.keys(fields).sort().map((k) => `${k}=${fields[k]}`).join('\n');
  const secret = await hmac(enc.encode('WebAppData'), token);
  const hash = [...new Uint8Array(await hmac(secret, check))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return new URLSearchParams({ ...fields, hash }).toString();
}

describe('firma della Mini App', () => {
  const token = '123:ABC';
  const now = Date.now();
  const fields = { auth_date: String(Math.floor(now / 1000)), query_id: 'q1', user: JSON.stringify({ id: 42, first_name: 'S' }) };
  it('accetta una firma valida', async () => {
    expect(await verifyInitData(await sign(fields, token), token)).toBe(42);
  });
  it('rifiuta dati modificati o un token diverso', async () => {
    const good = await sign(fields, token);
    expect(await verifyInitData(good.replace('q1', 'q2'), token)).toBeNull();
    expect(await verifyInitData(good, '999:XYZ')).toBeNull();
  });
  it('rifiuta dati troppo vecchi', async () => {
    const old = await sign({ ...fields, auth_date: String(Math.floor(now / 1000) - 3 * 86400) }, token);
    expect(await verifyInitData(old, token)).toBeNull();
  });
});

describe('quando preparare e pubblicare', () => {
  const at = Date.UTC(2026, 11, 20, 17, 0);
  it('aspetta se manca più di 20 minuti', () => {
    expect(nextStep({ status: 'scheduled', scheduled_at: at, container_id: null }, at - 30 * 60_000)).toBe('wait');
  });
  it('prepara il video 20 minuti prima', () => {
    expect(nextStep({ status: 'scheduled', scheduled_at: at, container_id: null }, at - 19 * 60_000)).toBe('prepare');
  });
  it('controlla lo stato mentre Instagram elabora', () => {
    expect(nextStep({ status: 'processing', scheduled_at: at, container_id: 'c' }, at)).toBe('check');
  });
  it('non tocca bozze, pubblicati o annullati', () => {
    for (const s of ['draft', 'published', 'cancelled', 'failed'] as const)
      expect(nextStep({ status: s, scheduled_at: at, container_id: null }, at + 1)).toBe('wait');
  });
});
