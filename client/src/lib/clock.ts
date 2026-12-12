import type { RoomConn } from './conn';

/**
 * Sincronização de relógio com o servidor (estilo NTP simplificado).
 * Todos os cronômetros usam o horário do servidor, então todos os celulares
 * mostram a mesma contagem, mesmo com relógios diferentes.
 */
let offset = 0;
let bestRtt = Infinity;

export const serverNow = () => Date.now() + offset;

export async function syncClock(conn: RoomConn, samples = 5) {
  bestRtt = Infinity;
  for (let i = 0; i < samples; i++) {
    const t0 = Date.now();
    const r = await conn.emit<number>('time:sync', t0, 2000);
    if (!r.ok || typeof r.data !== 'number') continue;
    const rtt = Date.now() - t0;
    if (rtt < bestRtt) {
      bestRtt = rtt;
      offset = r.data - (t0 + rtt / 2);
    }
  }
}
