import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Button, Toggle } from './ui';
import { inviteLink, useGame } from '../lib/game';

/** Controles do HOST durante a partida: liberar entrada, remover jogador travado, transferir HOST. */
export function HostMenuButton() {
  const { state, act, busy } = useGame();
  const [open, setOpen] = useState(false);
  if (!state || state.hostId !== state.youId || state.phase === 'lobby') return null;
  const link = inviteLink(state.code);
  return (
    <>
      <button
        type="button"
        aria-label="Menu do HOST"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 place-items-center rounded-full bg-yellow/90 text-lg text-ink active:scale-90"
      >
        👑
      </button>
      {open && (
        <div className="fixed inset-0 z-[70] grid place-items-end bg-black/70 sm:place-items-center" onClick={() => setOpen(false)}>
          <div className="anim-rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-panel p-5 ring-1 ring-white/10 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-2xl">👑 Menu do HOST</h2>
              <button className="rounded-full bg-white/10 px-3 py-1 font-bold" onClick={() => setOpen(false)}>
                Fechar
              </button>
            </div>
            <Toggle
              checked={state.settings.allowLateJoin}
              onChange={(v) => act('host:settings', { allowLateJoin: v })}
              label="Permitir entrada com a partida em andamento"
              hint="Quem entrar agora recebe um personagem e joga no fim da fila."
            />
            {state.settings.allowLateJoin && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl bg-white/5 p-3">
                <div className="rounded-xl bg-white p-2">
                  <QRCodeSVG value={link} size={88} />
                </div>
                <div className="min-w-0 text-sm">
                  <div className="font-display text-2xl tracking-widest text-yellow">{state.code}</div>
                  <div className="break-all text-white/60">{link}</div>
                </div>
              </div>
            )}
            <h3 className="mt-4 mb-2 font-bold text-white/70">Jogadores</h3>
            <ul className="space-y-2">
              {state.players
                .filter((p) => p.id !== state.youId)
                .map((p) => (
                  <li key={p.id} className="flex items-center gap-2 rounded-2xl bg-panel2 p-2">
                    <span className={`h-2 w-2 rounded-full ${p.connected ? 'bg-lime' : 'bg-coral'}`} />
                    <span className="min-w-0 flex-1 truncate font-bold">
                      {p.name} {p.finished && '✅'} {state.turn?.playerId === p.id && '▶'}
                    </span>
                    <Button size="sm" variant="ghost" loading={busy['host:transfer']} onClick={() => confirm(`Passar a função de HOST para ${p.name}?`) && act('host:transfer', { playerId: p.id })}>
                      Tornar HOST
                    </Button>
                    <Button size="sm" variant="coral" loading={busy['host:kick']} onClick={() => confirm(`Remover ${p.name} da partida?`) && act('host:kick', { playerId: p.id })}>
                      Remover
                    </Button>
                  </li>
                ))}
            </ul>
            <p className="mt-3 text-xs text-white/50">Remover o jogador da vez passa o turno para o próximo da ordem.</p>
          </div>
        </div>
      )}
    </>
  );
}
