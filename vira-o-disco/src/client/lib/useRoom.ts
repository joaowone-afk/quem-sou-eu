import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, ClientMsg, GameView, JoinRole, LobbyView, ServerMsg } from '../../shared/types';
import { getToken, setToken } from './session';

export type ActFn = (act: Action) => Promise<boolean>;
export interface RoomConn {
  view: GameView | null;
  lobby: LobbyView | null;
  online: boolean;
  /** Erro que impede de continuar (sala inexistente, sessão aberta em outra aba). */
  fatal: string | null;
  toast: string | null;
  /** serverNow - Date.now() */
  offset: number;
  busy: boolean;
  act: ActFn;
  join: (role: JoinRole, name: string) => void;
}

const PING_MS = 15_000;

export function useRoom(code: string): RoomConn {
  const [view, setView] = useState<GameView | null>(null);
  const [lobby, setLobby] = useState<LobbyView | null>(null);
  const [online, setOnline] = useState(false);
  const [fatal, setFatal] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [pending, setPending] = useState(0);
  const sock = useRef<WebSocket | null>(null);
  const acks = useRef(new Map<number, (err?: string) => void>());
  const rid = useRef(0);
  const toastTimer = useRef(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  useEffect(() => {
    let closed = false;
    let tries = 0;
    let retry = 0;
    let pongTimer = 0;

    const connect = () => {
      if (closed) return;
      clearTimeout(retry);
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
      sock.current = ws;
      // Conexão que não abre em 8 s é descartada e refeita.
      const opening = setTimeout(() => ws.close(), 8000);
      ws.onopen = () => {
        clearTimeout(opening);
        tries = 0;
        ws.send(JSON.stringify({ t: 'hello', token: getToken(code) } satisfies ClientMsg));
      };
      ws.onmessage = (ev) => {
        if (sock.current !== ws) return;
        clearTimeout(pongTimer);
        if (ev.data === 'pong') return;
        const m: ServerMsg = JSON.parse(ev.data);
        if (m.t === 'state') {
          setOffset(m.state.serverNow - Date.now());
          setView(m.state); setLobby(null); setOnline(true);
        } else if (m.t === 'lobby') {
          setLobby(m.lobby); setView(null); setOnline(true);
        } else if (m.t === 'joined') {
          setToken(code, m.token);
        } else if (m.t === 'ack') {
          acks.current.get(m.rid)?.(m.error);
        } else if (m.code === 'no_room') {
          setToken(code, null);
          setFatal(m.error); closed = true; ws.close();
        } else {
          if (m.code === 'bad_token') setToken(code, null);
          showToast(m.error);
        }
      };
      ws.onclose = (ev) => {
        clearTimeout(opening);
        if (sock.current !== ws) return;
        sock.current = null;
        setOnline(false);
        for (const done of [...acks.current.values()]) done('Conexão perdida. Tente de novo.');
        if (closed) return;
        if (ev.code === 4001) { closed = true; setFatal('Esta vaga foi aberta em outra aba ou aparelho.'); return; }
        if (ev.code === 4004) { closed = true; setFatal('Esta sala expirou.'); return; }
        retry = window.setTimeout(connect, Math.min(400 * 2 ** tries++, 5000));
      };
    };

    const probe = (timeout: number) => {
      const ws = sock.current;
      if (!ws || ws.readyState > WebSocket.OPEN) return connect();
      if (ws.readyState !== WebSocket.OPEN) return;
      ws.send('ping');
      clearTimeout(pongTimer);
      // Queda silenciosa (comum ao voltar do Spotify no iPhone): refaz a conexão.
      pongTimer = window.setTimeout(() => {
        if (sock.current !== ws) return;
        sock.current = null;
        setOnline(false);
        for (const done of [...acks.current.values()]) done('Conexão perdida. Tente de novo.');
        ws.close();
        connect();
      }, timeout);
    };
    const wake = () => { if (!document.hidden && !closed) { tries = 0; probe(2000); } };
    const beat = setInterval(() => { if (!document.hidden && !closed && sock.current) probe(6000); }, PING_MS);
    document.addEventListener('visibilitychange', wake);
    addEventListener('online', wake);
    addEventListener('pageshow', wake);
    connect();
    return () => {
      closed = true;
      clearTimeout(retry); clearTimeout(pongTimer); clearInterval(beat);
      document.removeEventListener('visibilitychange', wake);
      removeEventListener('online', wake);
      removeEventListener('pageshow', wake);
      sock.current?.close();
      sock.current = null;
    };
  }, [code, showToast]);

  const act = useCallback<ActFn>((action) => new Promise((resolve) => {
    const ws = sock.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) { showToast('Sem conexão. Reconectando…'); return resolve(false); }
    const id = ++rid.current;
    const timer = setTimeout(() => done('O servidor não respondeu.'), 8000);
    const done = (err?: string) => {
      if (!acks.current.delete(id)) return;
      clearTimeout(timer);
      setPending((n) => n - 1);
      if (err) showToast(err);
      resolve(!err);
    };
    acks.current.set(id, done);
    setPending((n) => n + 1);
    ws.send(JSON.stringify({ t: 'act', rid: id, act: action } satisfies ClientMsg));
  }), [showToast]);

  const join = useCallback((role: JoinRole, name: string) => {
    const ws = sock.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'join', role, name } satisfies ClientMsg));
    else showToast('Sem conexão. Reconectando…');
  }, [showToast]);

  return { view, lobby, online, fatal, toast, offset, busy: pending > 0, act, join };
}

/** Relógio do servidor, atualizado enquanto `on`. */
export function useNow(offset: number, on = true): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    setNow(Date.now() + offset);
    if (!on) return;
    const t = setInterval(() => setNow(Date.now() + offset), 100);
    return () => clearInterval(t);
  }, [offset, on]);
  return now;
}

/** Mantém a tela acesa durante a partida, quando o aparelho permite. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const get = async () => {
      if (document.hidden) return;
      try { lock = await navigator.wakeLock?.request('screen'); } catch { /* bateria baixa ou sem suporte */ }
    };
    get();
    document.addEventListener('visibilitychange', get);
    return () => { document.removeEventListener('visibilitychange', get); lock?.release().catch(() => {}); };
  }, []);
}
