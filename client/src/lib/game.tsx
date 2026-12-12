import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServer, RoomView, ServerToClient, SessionInfo } from '../../../shared/protocol';
import { syncClock } from './clock';

type GameSocket = Socket<ServerToClient, ClientToServer>;
const SESSION_KEY = 'qse:session';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || undefined; // mesmo domínio por padrão

export type ConnStatus = 'connecting' | 'online' | 'offline';

interface GameCtx {
  state: RoomView | null;
  conn: ConnStatus;
  session: SessionInfo | null;
  busy: Record<string, boolean>;
  toast: string | null;
  notice: string | null;
  showToast: (msg: string) => void;
  clearNotice: () => void;
  /** Envia uma ação ao servidor com proteção contra clique duplo. */
  act: <T = unknown>(event: keyof ClientToServer, payload?: unknown) => Promise<Ack<T>>;
  create: (name: string) => Promise<boolean>;
  join: (code: string, name: string) => Promise<boolean>;
  leave: () => Promise<void>;
}

const Ctx = createContext<GameCtx | null>(null);

function loadSession(): SessionInfo | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return s?.code && s?.playerId && s?.token ? s : null;
  } catch {
    return null;
  }
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<RoomView | null>(null);
  const [conn, setConn] = useState<ConnStatus>('connecting');
  const [session, setSessionState] = useState<SessionInfo | null>(loadSession);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef(session);
  const busyRef = useRef<Record<string, boolean>>({});
  const toastTimer = useRef<number>();

  const socket = useMemo<GameSocket>(
    () =>
      io(SERVER_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 500,
        reconnectionDelayMax: 3000,
        timeout: 8000,
      }),
    [],
  );

  const setSession = useCallback((s: SessionInfo | null) => {
    sessionRef.current = s;
    setSessionState(s);
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const emit = useCallback(
    <T,>(event: keyof ClientToServer, payload?: unknown) =>
      new Promise<Ack<T>>((resolve) => {
        if (!socket.connected) {
          resolve({ ok: false, error: 'Sem conexão. Tentando reconectar…' });
          return;
        }
        const done = (a: Ack<T>) => resolve(a);
        const s = socket.timeout(8000) as unknown as {
          emit: (ev: string, ...args: unknown[]) => void;
        };
        const cb = (err: unknown, a: Ack<T>) => done(err ? { ok: false, error: 'O servidor não respondeu.' } : a);
        if (payload === undefined) s.emit(event, cb);
        else s.emit(event, payload, cb);
      }),
    [socket],
  );

  // Conexão, reconexão automática e retomada da sessão
  useEffect(() => {
    const resume = async () => {
      void syncClock(socket);
      const s = sessionRef.current;
      if (!s) return;
      const r = await emit<SessionInfo>('room:resume', s);
      if (!r.ok) {
        setSession(null);
        setState(null);
        if (r.error === 'SESSION_EXPIRED') setNotice('A sala em que você estava não existe mais.');
      }
    };
    const onConnect = () => {
      setConn('online');
      void resume();
    };
    const onDisconnect = () => setConn('offline');
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    const onReconnecting = () => setConn('connecting');
    socket.io.on('reconnect_attempt', onReconnecting);
    socket.on('state', (v) => setState(v));
    socket.on('kicked', (reason) => {
      setSession(null);
      setState(null);
      setNotice(reason);
    });
    socket.on('session:replaced', () => {
      setNotice('Sua sessão foi aberta em outra aba ou aparelho.');
    });
    if (socket.connected) onConnect();

    // Volta do segundo plano (celular bloqueado): força reconexão imediata
    const onVisible = () => {
      if (document.visibilityState === 'visible' && !socket.connected) socket.connect();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      socket.removeAllListeners();
      socket.io.off('reconnect_attempt', onReconnecting);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [socket, emit, setSession]);

  const act = useCallback(
    async <T,>(event: keyof ClientToServer, payload?: unknown): Promise<Ack<T>> => {
      if (busyRef.current[event]) return { ok: false, error: 'BUSY' };
      busyRef.current = { ...busyRef.current, [event]: true };
      setBusy(busyRef.current);
      try {
        const r = await emit<T>(event, payload);
        if (!r.ok && r.error && r.error !== 'BUSY') showToast(r.error);
        return r;
      } finally {
        busyRef.current = { ...busyRef.current, [event]: false };
        setBusy(busyRef.current);
      }
    },
    [emit, showToast],
  );

  const create = useCallback(
    async (name: string) => {
      const r = await act<SessionInfo>('room:create', { name });
      if (r.ok && r.data) setSession(r.data);
      return r.ok;
    },
    [act, setSession],
  );

  const join = useCallback(
    async (code: string, name: string) => {
      const r = await act<SessionInfo>('room:join', { code, name });
      if (r.ok && r.data) setSession(r.data);
      return r.ok;
    },
    [act, setSession],
  );

  const leave = useCallback(async () => {
    await emit('room:leave');
    setSession(null);
    setState(null);
    const url = new URL(location.href);
    url.searchParams.delete('sala');
    history.replaceState(null, '', url);
  }, [emit, setSession]);

  const value: GameCtx = {
    state: session ? state : null,
    conn,
    session,
    busy,
    toast,
    notice,
    showToast,
    clearNotice: () => setNotice(null),
    act,
    create,
    join,
    leave,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useGame() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useGame fora do GameProvider');
  return c;
}

/** Atalhos derivados do estado. */
export function useRoom() {
  const { state } = useGame();
  if (!state) throw new Error('sem sala');
  const me = state.players.find((p) => p.id === state.youId)!;
  const isHost = state.hostId === state.youId;
  const current = state.turn ? state.players.find((p) => p.id === state.turn!.playerId) ?? null : null;
  const isMyTurn = state.turn?.playerId === state.youId;
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? '?';
  return { state, me, isHost, current, isMyTurn, nameOf };
}

export function inviteLink(code: string) {
  const base = import.meta.env.VITE_PUBLIC_URL || location.origin;
  return `${base.replace(/\/$/, '')}/?sala=${code}`;
}
