import type { Socket } from 'socket.io-client';

/**
 * Sincronização de relógio com o servidor (estilo NTP simplificado).
 * Todos os cronômetros usam o horário do servidor, então todos os celulares
 * mostram a mesma contagem, mesmo com relógios diferentes.
 */
let offset = 0;
let bestRtt = Infinity;

export const serverNow = () => Date.now() + offset;

export async function syncClock(socket: Socket, samples = 5) {
  bestRtt = Infinity;
  for (let i = 0; i < samples; i++) {
    await new Promise<void>((resolve) => {
      const t0 = Date.now();
      const timer = setTimeout(resolve, 2000);
      socket.emit('time:sync', t0, (server: number) => {
        clearTimeout(timer);
        const t1 = Date.now();
        const rtt = t1 - t0;
        if (rtt < bestRtt) {
          bestRtt = rtt;
          offset = server - (t0 + rtt / 2);
        }
        resolve();
      });
    });
  }
}
