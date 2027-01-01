/**
 * Conexão WebSocket com a sala (/ws/CODIGO), com:
 * - respostas (ack) por número de mensagem;
 * - reconexão automática com espera crescente;
 * - "batimento" (ping/pong) para detectar quedas silenciosas no celular.
 */
import type { Ack, ClientEvent, RoomView, WireOut } from '../../../shared/protocol';

export type ConnStatus = 'idle' | 'connecting' | 'online' | 'offline';

const BASE = (import.meta.env.VITE_SERVER_URL || '').replace(/\/$/, '');

export const apiUrl = (path: string) => `${BASE}${path}`;
const wsUrl = (code: string) => {
  const http = BASE || location.origin;
  return `${http.replace(/^http/, 'ws')}/ws/${code}`;
};

interface Handlers {
  open: () => void;
  status: (s: ConnStatus) => void;
  state: (v: RoomView) => void;
  kicked: (reason: string) => void;
  replaced: () => void;
}

export class RoomConn {
  private ws: WebSocket | null = null;
  private code: string | null = null;
  private seq = 0;
  private waiting = new Map<number, { resolve: (a: Ack) => void; timer: number }>();
  private retry = 0;
  private retryTimer = 0;
  private heartbeat = 0;
  private lastMsg = 0;
  private stopped = true;
  status: ConnStatus = 'idle';

  constructor(private h: Handlers) {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') this.checkAlive(true);
    });
    window.addEventListener('online', () => this.checkAlive(true));
  }

  get currentCode() {
    return this.code;
  }

  /** Conecta à sala (no-op se já conectado a ela). Resolve quando a conexão abrir. */
  connect(code: string, timeoutMs = 8000): Promise<boolean> {
    code = code.toUpperCase();
    if (this.code === code && this.ws && this.ws.readyState <= WebSocket.OPEN && !this.stopped) {
      return this.waitOpen(timeoutMs);
    }
    this.close();
    this.code = code;
    this.stopped = false;
    this.open();
    return this.waitOpen(timeoutMs);
  }

  close() {
    this.stopped = true;
    window.clearTimeout(this.retryTimer);
    window.clearInterval(this.heartbeat);
    const ws = this.ws;
    this.ws = null;
    this.code = null;
    if (ws) {
      ws.onclose = ws.onmessage = ws.onerror = ws.onopen = null;
      try {
        ws.close();
      } catch {
        /* ignore */
      }
    }
    this.failAll('Conexão encerrada.');
    this.setStatus('idle');
  }

  emit<T = unknown>(event: ClientEvent, payload?: unknown, timeoutMs = 8000): Promise<Ack<T>> {
    return new Promise((resolve) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        resolve({ ok: false, error: 'Sem conexão. Tentando reconectar…' });
        return;
      }
      const i = ++this.seq;
      const timer = window.setTimeout(() => {
        this.waiting.delete(i);
        resolve({ ok: false, error: 'O servidor não respondeu.' });
      }, timeoutMs);
      this.waiting.set(i, { resolve: resolve as (a: Ack) => void, timer });
      this.ws.send(JSON.stringify({ i, e: event, p: payload }));
    });
  }

  // ------------------------------------------------------------------

  private open() {
    if (!this.code) return;
    this.setStatus('connecting');
    const ws = new WebSocket(wsUrl(this.code));
    this.ws = ws;
    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.retry = 0;
      this.lastMsg = Date.now();
      this.setStatus('online');
      window.clearInterval(this.heartbeat);
      this.heartbeat = window.setInterval(() => this.checkAlive(false), 10_000);
      this.h.open();
    };
    ws.onmessage = (ev) => {
      if (this.ws !== ws) return; // conexão antiga, já dada como perdida
      this.lastMsg = Date.now();
      let m: WireOut;
      try {
        m = JSON.parse(String(ev.data));
      } catch {
        return;
      }
      if ('a' in m) {
        const w = this.waiting.get(m.a);
        if (w) {
          window.clearTimeout(w.timer);
          this.waiting.delete(m.a);
          w.resolve(m.r);
        }
      } else if (m.e === 'state') this.h.state(m.p);
      else if (m.e === 'kicked') this.h.kicked(m.p);
      else if (m.e === 'session:replaced') {
        this.h.replaced();
        this.stopped = true; // não reconecta: outra aba assumiu
      }
    };
    ws.onclose = () => this.dropped(ws);
    ws.onerror = () => {
      /* onclose cuida da reconexão */
    };
  }

  /** Conexão caiu (ou foi dada como morta): avisa e agenda a reconexão. */
  private dropped(ws: WebSocket) {
    if (this.ws !== ws) return;
    this.ws = null;
    window.clearInterval(this.heartbeat);
    this.failAll('Conexão perdida.');
    if (this.stopped) {
      this.setStatus('idle');
      return;
    }
    this.setStatus('offline');
    const delay = Math.min(3000, 400 * 2 ** this.retry++);
    this.retryTimer = window.setTimeout(() => this.open(), delay);
  }

  /** Envia ping; se o servidor ficou mudo por muito tempo, força reconexão. */
  private checkAlive(urgent: boolean) {
    if (this.stopped || !this.code) return;
    const ws = this.ws;
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      if (urgent) {
        window.clearTimeout(this.retryTimer);
        this.open();
      }
      return;
    }
    if (ws.readyState !== WebSocket.OPEN) return;
    if (Date.now() - this.lastMsg > (urgent ? 12_000 : 25_000)) {
      // Sem internet o navegador pode levar muito tempo para concluir o close():
      // dá a conexão como perdida agora e reconecta sem esperar.
      try {
        ws.close();
      } catch {
        /* ignore */
      }
      this.dropped(ws);
      return;
    }
    ws.send(JSON.stringify({ e: 'ping' }));
  }

  private waitOpen(timeoutMs: number): Promise<boolean> {
    if (this.status === 'online') return Promise.resolve(true);
    return new Promise((resolve) => {
      const t0 = Date.now();
      const iv = window.setInterval(() => {
        if (this.status === 'online') {
          window.clearInterval(iv);
          resolve(true);
        } else if (Date.now() - t0 > timeoutMs || this.stopped) {
          window.clearInterval(iv);
          resolve(false);
        }
      }, 50);
    });
  }

  private failAll(error: string) {
    for (const [, w] of this.waiting) {
      window.clearTimeout(w.timer);
      w.resolve({ ok: false, error });
    }
    this.waiting.clear();
  }

  private setStatus(s: ConnStatus) {
    this.status = s;
    this.h.status(s);
  }
}
