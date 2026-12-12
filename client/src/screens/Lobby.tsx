import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button, Card, Toggle } from '../components/ui';
import { TopBar } from '../components/TopBar';
import { inviteLink, useGame, useRoom } from '../lib/game';
import { LIMITS, type PublicPlayer } from '../../../shared/protocol';

export function Lobby() {
  const { state, isHost, me } = useRoom();
  const { act, busy, leave } = useGame();
  const enough = state.players.length >= LIMITS.minPlayers;

  return (
    <div className="safe-pad mx-auto flex min-h-full max-w-xl flex-col gap-4 pb-32">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <TopBar title={isHost ? 'Você é o HOST 👑' : 'Sala de espera'} />
        </div>
        <button type="button" onClick={() => void leave()} className="h-10 shrink-0 rounded-full bg-white/10 px-3 text-sm font-bold ring-1 ring-white/15 active:scale-95">
          Sair da sala
        </button>
      </div>

      <SharePanel code={state.code} />

      <Card>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl">
            Jogadores <span className="text-white/50">({state.players.length})</span>
          </h2>
          {isHost && state.players.length > 2 && (
            <Button size="sm" variant="ghost" onClick={() => act('host:shuffle')} loading={busy['host:shuffle']}>
              🔀 Embaralhar
            </Button>
          )}
        </div>
        {isHost ? (
          <p className="mb-3 text-sm text-white/60">Arraste pela alça ☰ (ou use as setas) para definir a ordem dos turnos.</p>
        ) : (
          <p className="mb-3 text-sm text-white/60">O HOST define a ordem em que cada um vai jogar.</p>
        )}
        <PlayerList players={state.players} />
      </Card>

      {isHost ? (
        <HostSettings />
      ) : (
        <Card className="text-center">
          <div className="text-4xl anim-wobble">⏳</div>
          <p className="mt-2 font-display text-xl">Aguardando o HOST iniciar a partida…</p>
          <p className="mt-1 text-sm text-white/60">
            Categorias: {state.settings.categories.length === state.categories.length ? 'todas' : state.categories.filter((c) => state.settings.categories.includes(c.id)).map((c) => c.name).join(', ')}
          </p>
        </Card>
      )}

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-ink via-ink/95 to-transparent px-4 pt-6 pb-[max(env(safe-area-inset-bottom),1rem)]">
        <div className="pointer-events-auto mx-auto max-w-xl">
          {isHost ? (
            <Button size="xl" variant="lime" className="w-full anim-pulse" disabled={!enough} loading={busy['host:start']} onClick={() => act('host:start')}>
              {enough ? '▶ Iniciar partida' : `Aguardando jogadores (mín. ${LIMITS.minPlayers})`}
            </Button>
          ) : (
            <div className="rounded-3xl bg-panel2 py-4 text-center font-display text-lg">
              Você é <span className="text-yellow">{me.name}</span> • posição {state.players.findIndex((p) => p.id === me.id) + 1}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function SharePanel({ code }: { code: string }) {
  const { showToast } = useGame();
  const link = inviteLink(code);
  const [showQr, setShowQr] = useState(true);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link copiado! ✅');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Link copiado! ✅');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: 'QUEM SOU EU?', text: `Entra na minha sala do QUEM SOU EU? Código: ${code}`, url: link });
    } catch {
      /* cancelado */
    }
  };

  return (
    <Card className="anim-rise">
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-stretch">
        <div className="flex-1 text-center sm:text-left">
          <div className="text-sm font-bold text-white/60">CÓDIGO DA SALA</div>
          <div data-testid="room-code" className="font-display text-6xl tracking-[0.2em] text-yellow">
            {code}
          </div>
          <div className="mt-1 break-all rounded-xl bg-black/30 px-3 py-2 text-xs text-white/70">{link}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button size="sm" variant="yellow" onClick={copy}>
              📋 Copiar link
            </Button>
            {'share' in navigator && (
              <Button size="sm" variant="violet" onClick={share}>
                📤 Compartilhar
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setShowQr((v) => !v)}>
              {showQr ? 'Ocultar QR' : 'Mostrar QR'}
            </Button>
          </div>
        </div>
        {showQr && (
          <div className="shrink-0 rounded-2xl bg-white p-3">
            <QRCodeSVG value={link} size={156} level="M" />
          </div>
        )}
      </div>
    </Card>
  );
}

function PlayerList({ players }: { players: PublicPlayer[] }) {
  const { isHost } = useRoom();
  const { act } = useGame();
  const [items, setItems] = useState(players.map((p) => p.id));
  useEffect(() => setItems(players.map((p) => p.id)), [players]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const commit = (next: string[]) => {
    setItems(next); // atualização otimista
    void act('host:reorder', { order: next });
  };
  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    commit(arrayMove(items, items.indexOf(String(e.active.id)), items.indexOf(String(e.over.id))));
  };
  const move = (id: string, dir: -1 | 1) => {
    const i = items.indexOf(id);
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    commit(arrayMove(items, i, j));
  };

  const byId = new Map(players.map((p) => [p.id, p]));
  const ordered = items.map((id) => byId.get(id)).filter(Boolean) as PublicPlayer[];

  if (!isHost) {
    return (
      <ul className="space-y-2">
        {ordered.map((p, i) => (
          <PlayerRow key={p.id} p={p} index={i} />
        ))}
      </ul>
    );
  }
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2" data-testid="player-list">
          {ordered.map((p, i) => (
            <SortableRow key={p.id} p={p} index={i} total={ordered.length} onMove={move} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

const ROW_COLORS = ['bg-pink', 'bg-cyan', 'bg-yellow', 'bg-lime', 'bg-violet', 'bg-coral'];

function PlayerRow({ p, index, children, handle }: { p: PublicPlayer; index: number; children?: React.ReactNode; handle?: React.ReactNode }) {
  const { state } = useRoom();
  return (
    <li className="flex items-center gap-2 rounded-2xl bg-panel2 p-2 pr-2 ring-1 ring-white/5">
      {handle}
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl font-display text-lg text-ink ${ROW_COLORS[index % ROW_COLORS.length]}`}>
        {index + 1}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg font-extrabold leading-tight">
          {p.name}
          {p.id === state.youId && <span className="ml-1 text-sm font-bold text-white/50">(você)</span>}
        </span>
        <span className="flex items-center gap-2 text-xs text-white/60">
          <span className={`inline-block h-2 w-2 rounded-full ${p.connected ? 'bg-lime' : 'bg-coral'}`} />
          {p.connected ? 'conectado' : 'desconectado'}
          {p.isHost && <span className="rounded-full bg-yellow px-2 font-bold text-ink">👑 HOST</span>}
        </span>
      </span>
      {children}
    </li>
  );
}

function SortableRow({ p, index, total, onMove }: { p: PublicPlayer; index: number; total: number; onMove: (id: string, d: -1 | 1) => void }) {
  const { act, busy } = useGame();
  const { state } = useRoom();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: p.id });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(p.name);
  const style = { transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 10 : undefined, opacity: isDragging ? 0.85 : 1 };

  const save = async () => {
    const r = await act('host:rename', { playerId: p.id, name: draft });
    if (r.ok) setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex items-center gap-2 rounded-2xl bg-panel2 p-2 ring-2 ring-violet">
        <input
          autoFocus
          value={draft}
          maxLength={LIMITS.nameMax}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
          className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 font-bold text-ink outline-none"
        />
        <Button size="sm" variant="lime" onClick={save} loading={busy['host:rename']}>
          ✓
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          ✕
        </Button>
      </li>
    );
  }

  return (
    <div ref={setNodeRef} style={style}>
      <PlayerRow
        p={p}
        index={index}
        handle={
          <button
            type="button"
            aria-label={`Arrastar ${p.name}`}
            className="grid h-10 w-8 shrink-0 cursor-grab touch-none place-items-center rounded-lg text-xl text-white/50 active:cursor-grabbing active:bg-white/10"
            {...attributes}
            {...listeners}
          >
            ☰
          </button>
        }
      >
        <div className="flex shrink-0 items-center gap-1">
          <div className="flex flex-col">
            <button type="button" aria-label="Subir" disabled={index === 0} onClick={() => onMove(p.id, -1)} className="h-5 w-7 rounded text-xs text-white/70 disabled:opacity-20 active:bg-white/10">
              ▲
            </button>
            <button type="button" aria-label="Descer" disabled={index === total - 1} onClick={() => onMove(p.id, 1)} className="h-5 w-7 rounded text-xs text-white/70 disabled:opacity-20 active:bg-white/10">
              ▼
            </button>
          </div>
          <button type="button" aria-label={`Renomear ${p.name}`} onClick={() => { setDraft(p.name); setEditing(true); }} className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 active:scale-90">
            ✏️
          </button>
          {p.id !== state.youId && (
            <button
              type="button"
              aria-label={`Tornar ${p.name} HOST`}
              onClick={() => confirm(`Passar a função de HOST para ${p.name}?`) && act('host:transfer', { playerId: p.id })}
              className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 active:scale-90"
            >
              👑
            </button>
          )}
          {p.id !== state.youId && (
            <button
              type="button"
              aria-label={`Remover ${p.name}`}
              onClick={() => confirm(`Remover ${p.name} da sala?`) && act('host:kick', { playerId: p.id })}
              className="grid h-9 w-9 place-items-center rounded-xl bg-coral/80 active:scale-90"
            >
              🗑️
            </button>
          )}
        </div>
      </PlayerRow>
    </div>
  );
}

function HostSettings() {
  const { state } = useRoom();
  const { act } = useGame();
  const s = state.settings;
  const all = s.categories.length === state.categories.length;
  const pool = state.categories.filter((c) => s.categories.includes(c.id)).reduce((n, c) => n + c.count, 0);

  const toggleCat = (id: string) => {
    const next = s.categories.includes(id) ? s.categories.filter((c) => c !== id) : [...s.categories, id];
    if (next.length === 0) return;
    void act('host:settings', { categories: next });
  };

  return (
    <Card className="space-y-4">
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-2xl">Categorias</h2>
          <button
            type="button"
            className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold active:scale-95"
            onClick={() => act('host:settings', { categories: all ? [state.categories[0].id] : state.categories.map((c) => c.id) })}
          >
            {all ? 'Limpar' : 'Selecionar todas'}
          </button>
        </div>
        <div className="flex flex-wrap gap-2" data-testid="categories">
          {state.categories.map((c) => {
            const on = s.categories.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleCat(c.id)}
                className={`rounded-full px-3 py-1.5 text-sm font-bold transition active:scale-95 ${on ? 'bg-violet text-white ring-2 ring-white/30' : 'bg-white/5 text-white/50 ring-1 ring-white/10'}`}
              >
                {c.emoji} {c.name}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-white/50">{pool} personagens disponíveis no sorteio.</p>
      </div>

      <div className="space-y-2">
        <h2 className="font-display text-2xl">Regras</h2>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white/5 p-1">
          {(['majority', 'individual'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => act('host:settings', { answerMode: m })}
              className={`rounded-xl px-2 py-2 text-sm font-bold ${s.answerMode === m ? 'bg-cyan text-ink' : 'text-white/60'}`}
            >
              {m === 'majority' ? '📊 Resposta predominante' : '👥 Respostas individuais'}
            </button>
          ))}
        </div>
        <Toggle
          checked={s.showCurrentToOthers}
          onChange={(v) => act('host:settings', { showCurrentToOthers: v })}
          label="Mostrar o personagem da vez aos outros"
          hint="Ajuda quem responde a lembrar o personagem durante o turno."
        />
        <Toggle
          checked={s.allowLateJoin}
          onChange={(v) => act('host:settings', { allowLateJoin: v })}
          label="Permitir entrada com a partida em andamento"
          hint="Quem entrar depois vai para o fim da fila."
        />
      </div>
    </Card>
  );
}
