import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Ack, ClientEvent, RoomView, SessionInfo } from '../../../shared/protocol';
import { syncClock } from './clock';
import { RoomConn, apiUrl, type ConnStatus } from './conn';

export type { ConnStatus };
const SESSION_KEY = 'qse:session';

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
  act: <T = unknown>(event: ClientEvent, payload?: unknown) => Promise<Ack<T>>;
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
  const [conn, setConn] = useState<ConnStatus>('idle');
  const [session, setSessionState] = useState<SessionInfo | null>(loadSession);
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const sessionRef = useRef(session);
  const busyRef = useRef<Record<string, boolean>>({});
  const toastTimer = useRef<number>();
  const resumeRef = useRef<() => void>(() => {});

  const setSession = useCallback((s: SessionInfo | null) => {
    sessionRef.current = s;
    setSessionState(s);
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  }, []);

  const socket = useMemo(
    () =>
      new RoomConn({
        open: () => resumeRef.current(),
        status: setConn,
        state: (v) => setState(v),
        kicked: (reason) => {
          sessionRef.current = null;
          localStorage.removeItem(SESSION_KEY);
          setSessionState(null);
          setState(null);
          setNotice(reason);
        },
        replaced: () => setNotice('Sua sessão foi aberta em outra aba ou aparelho.'),
      }),
    [],
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Ao (re)conectar: sincroniza relógio e retoma a sessão salva
  resumeRef.current = () => {
    void syncClock(socket);
    const s = sessionRef.current;
    if (!s) return;
    void socket.emit<SessionInfo>('room:resume', { playerId: s.playerId, token: s.token }).then((r) => {
      if (!r.ok && r.error === 'SESSION_EXPIRED') {
        setSession(null);
        setState(null);
        socket.close();
        setNotice('A sala em que você estava não existe mais.');
      }
    });
  };

  // Sessão salva (ex.: recarregou a página) → conecta à sala dela
  useEffect(() => {
    if (session) void socket.connect(session.code);
  }, [session, socket]);

  const act = useCallback(
    async <T,>(event: ClientEvent, payload?: unknown): Promise<Ack<T>> => {
      if (busyRef.current[event]) return { ok: false, error: 'BUSY' };
      busyRef.current = { ...busyRef.current, [event]: true };
      setBusy(busyRef.current);
      try {
        const r = await socket.emit<T>(event, payload);
        if (!r.ok && r.error && r.error !== 'BUSY') showToast(r.error);
        return r;
      } finally {
        busyRef.current = { ...busyRef.current, [event]: false };
        setBusy(busyRef.current);
      }
    },
    [socket, showToast],
  );

  /** Abre a conexão com a sala e executa a entrada (criar ou entrar). */
  const enter = useCallback(
    async (code: string, event: 'room:create' | 'room:join', name: string) => {
      const opened = await socket.connect(code);
      if (!opened) {
        socket.close();
        showToast('Não foi possível conectar ao servidor. Verifique sua internet.');
        return false;
      }
      const r = await act<SessionInfo>(event, { name });
      if (r.ok && r.data) {
        setSession(r.data);
        return true;
      }
      socket.close();
      return false;
    },
    [socket, act, setSession, showToast],
  );

  const create = useCallback(
    async (name: string) => {
      if (busyRef.current.create) return false;
      busyRef.current = { ...busyRef.current, create: true };
      setBusy(busyRef.current);
      try {
        const res = await fetch(apiUrl('/api/rooms'), { method: 'POST' }).catch(() => null);
        if (!res?.ok) {
          showToast('Não foi possível criar a sala. Verifique sua internet.');
          return false;
        }
        const { code } = (await res.json()) as { code: string };
        return await enter(code, 'room:create', name);
      } finally {
        busyRef.current = { ...busyRef.current, create: false };
        setBusy(busyRef.current);
      }
    },
    [enter, showToast],
  );

  const join = useCallback(
    async (code: string, name: string) => {
      if (busyRef.current.join) return false;
      busyRef.current = { ...busyRef.current, join: true };
      setBusy(busyRef.current);
      try {
        return await enter(code.toUpperCase(), 'room:join', name);
      } finally {
        busyRef.current = { ...busyRef.current, join: false };
        setBusy(busyRef.current);
      }
    },
    [enter],
  );

  const leave = useCallback(async () => {
    await socket.emit('room:leave');
    socket.close();
    setSession(null);
    setState(null);
    const url = new URL(location.href);
    url.searchParams.delete('sala');
    history.replaceState(null, '', url);
  }, [socket, setSession]);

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
