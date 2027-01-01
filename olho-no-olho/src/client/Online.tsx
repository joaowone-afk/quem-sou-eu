import { useEffect, useRef, useState } from 'react';
import type { Action, View } from '../shared/game';
import type { ClientMsg, ServerMsg } from '../shared/protocol';
import { Board } from './Board';

export function Online({ code }: { code: string }) {
  const [view, setView] = useState<View | null>(null);
  const [rivalOnline, setRivalOnline] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const socket = useRef<WebSocket | null>(null);

  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    let ping: ReturnType<typeof setInterval>;
    const tokenKey = `olho:token:${code}`;

    const connect = () => {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws/${code}`);
      socket.current = ws;
      ws.onopen = () => {
        setConnected(true);
        // sessionStorage: cada aba é um jogador, e recarregar a página volta para a mesma vaga.
        ws.send(JSON.stringify({ t: 'hello', token: sessionStorage.getItem(tokenKey) } satisfies ClientMsg));
        ping = setInterval(() => ws.send('ping'), 25_000);
      };
      ws.onmessage = (ev) => {
        if (ev.data === 'pong') return;
        const msg = JSON.parse(ev.data) as ServerMsg;
        if (msg.t === 'joined') sessionStorage.setItem(tokenKey, msg.token);
        else if (msg.t === 'state') { setView(msg.view); setRivalOnline(msg.rivalOnline); }
        else { stopped = true; setError(msg.error); }
      };
      ws.onclose = () => {
        clearInterval(ping);
        setConnected(false);
        if (!stopped) retry = setTimeout(connect, 1500);
      };
    };
    connect();
    return () => { stopped = true; clearTimeout(retry); clearInterval(ping); socket.current?.close(); };
  }, [code]);

  const act = (action: Action) => {
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify({ t: 'action', action } satisfies ClientMsg));
  };

  if (error) return <main className="p-8 text-center"><p className="mb-4">{error}</p><a className="btn" href="/">Voltar ao início</a></main>;
  if (!view) return <Waiting code={code} connected={connected} />;

  const warning = !connected ? 'Sem conexão. Reconectando…' : !rivalOnline ? 'O rival se desconectou. Esperando voltar…' : '';
  return (
    <Board
      key={view.round}
      view={view}
      act={act}
      rival="o rival"
      storageKey={code}
      banner={warning && <p className="mt-2 rounded-lg bg-rose-600 p-2 text-center text-sm">{warning}</p>}
    />
  );
}

function Waiting({ code, connected }: { code: string; connected: boolean }) {
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/?sala=${code}`;
  const share = async () => {
    if (navigator.share) return navigator.share({ title: 'Olho no Olho', url: link }).catch(() => {});
    await navigator.clipboard?.writeText(link);
    setCopied(true);
  };
  return (
    <main className="mx-auto max-w-sm p-8 text-center">
      <p className="opacity-70">{connected ? 'Esperando a outra pessoa entrar…' : 'Conectando…'}</p>
      <p data-testid="code" className="my-4 text-5xl font-black tracking-widest">{code}</p>
      <p className="mb-4 text-sm break-all opacity-70">{link}</p>
      <button className="btn btn-main w-full" onClick={share}>{copied ? 'Link copiado!' : 'Convidar'}</button>
      <a className="btn mt-2 block" href="/">Cancelar</a>
    </main>
  );
}
