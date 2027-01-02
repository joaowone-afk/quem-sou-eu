import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BOARD, CITIES, ROUTES, ROUTE_POINTS, cityName } from '../game/map';
import type { GameState, Route } from '../game/types';
import { CARD_STYLE, symbolPath } from './theme';
import { Terrain } from './terrain';

const TWIN_OFFSET = 10;
const SLOT_H = 14;

interface Geo { x: number; y: number; angle: number; len: number; slot: number; mx: number; my: number; x2: number; y2: number }
const GEO: Geo[] = ROUTES.map((r) => {
  const a = CITIES[r.a];
  const b = CITIES[r.b];
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
  const off = r.twin === null ? 0 : r.twin > r.id ? -TWIN_OFFSET : TWIN_OFFSET;
  const pad = 15;
  const x = a.x + ux * pad - uy * off;
  const y = a.y + uy * pad + ux * off;
  const len = d - pad * 2;
  return {
    x, y, len, slot: len / r.length, angle: (Math.atan2(uy, ux) * 180) / Math.PI,
    mx: x + (ux * len) / 2, my: y + (uy * len) / 2, x2: x + ux * len, y2: y + uy * len,
  };
});

function routeAt(x: number, y: number, reach: number): number | null {
  let best: number | null = null;
  let bestD = reach;
  GEO.forEach((g, id) => {
    const [vx, vy] = [g.x2 - g.x, g.y2 - g.y];
    const t = Math.max(0, Math.min(1, ((x - g.x) * vx + (y - g.y) * vy) / (vx * vx + vy * vy)));
    const d = Math.hypot(x - g.x - vx * t, y - g.y - vy * t);
    if (d < bestD) { bestD = d; best = id; }
  });
  return best;
}

interface RouteProps { route: Route; owner?: string; can: boolean; active: boolean; closed: boolean; fresh: boolean }

const RouteView = memo(({ route, owner, can, active, closed, fresh }: RouteProps) => {
  const g = GEO[route.id];
  const st = CARD_STYLE[route.color];
  const symbol = symbolPath(route.color);
  const slots = Array.from({ length: route.length }, (_, i) => i * g.slot + 2);
  const w = g.slot - 4;
  return (
    <g data-route={route.id} className={`route${can ? ' can' : ''}${active ? ' active' : ''}${closed ? ' closed' : ''}${fresh ? ' fresh' : ''}`}>
      <g transform={`translate(${g.x} ${g.y}) rotate(${g.angle})`}>
        <rect className="halo" x={-2} y={-SLOT_H / 2 - 4} width={g.len + 4} height={SLOT_H + 8} rx="7" />
        {slots.map((x, i) => owner ? (
          <g key={`o${i}`} className="wagon" style={{ animationDelay: `${i * 90}ms` }}>
            <rect x={x - 1} y={-10} width={w + 2} height={20} rx="5" fill={owner} stroke="#fff" strokeWidth="2.400" />
            <rect x={x + 2} y={-7.500} width={w - 4} height={4} rx="2" fill="#fff" opacity=".35" />
            {[0.2, 0.5, 0.8].map((k) => <rect key={k} x={x + w * k - 3} y={-1} width="6" height="5" rx="1" fill="#fff" opacity=".92" />)}
          </g>
        ) : (
          <g key={i}>
            <rect x={x} y={-SLOT_H / 2} width={w} height={SLOT_H} rx="3" fill={st.base} stroke="#2b3a38" strokeWidth="1.600" />
            <path d={`M${x + 3} ${SLOT_H / 2 - 3}h${w - 6}`} stroke={st.dark} strokeWidth="2" strokeLinecap="round" opacity=".7" />
            {symbol && route.length > 1 && (i === 0 || i === route.length - 1) && (
              <path d={symbol} fill={st.ink} fillRule="evenodd" transform={`translate(${x + w / 2 - 5} -5.500) scale(.42)`} />
            )}
          </g>
        ))}
      </g>
      {!owner && (
        <g transform={`translate(${g.mx} ${g.my})`}>
          <circle r="8" fill="#fff" stroke="#2b3a38" strokeWidth="1.400" /><text className="pts" y="3.800">{ROUTE_POINTS[route.length]}</text>
        </g>
      )}
      {fresh && (
        <g transform={`translate(${g.mx} ${g.my})`} className="burst">
          <circle r="30" fill="none" stroke="#fff" strokeWidth="6" />
          <text y="-16">+{ROUTE_POINTS[route.length]}</text>
        </g>
      )}
    </g>
  );
});

export interface BoardProps {
  game: GameState;
  claimable: Set<number>;
  closed: Set<number>;
  selected: number | null;
  fresh: number | null;
  /** cidades dos objetivos em aberto do jogador visível */
  targets: Set<number>;
  links: { a: number; b: number }[];
  focus: number | null;
  onPick: (routeId: number | null) => void;
}

export function Board({ game, claimable, closed, selected, fresh, targets, links, focus, onPick }: BoardProps) {
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const view = useRef({ s: 0, x: 0, y: 0 });
  const [hover, setHover] = useState<number | null>(null);

  const size = () => ({ w: svg.current?.clientWidth || 1, h: svg.current?.clientHeight || 1 });
  const fit = () => { const { w, h } = size(); return Math.min(w / BOARD.w, h / BOARD.h); };

  const apply = useCallback(() => {
    const v = view.current;
    const { w, h } = size();
    v.s = Math.max(fit(), Math.min(2.6, v.s));
    const clamp = (pos: number, box: number, full: number) =>
      full <= box ? (box - full) / 2 : Math.min(0, Math.max(box - full, pos));
    v.x = clamp(v.x, w, BOARD.w * v.s);
    v.y = clamp(v.y, h, BOARD.h * v.s);
    layer.current?.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.s})`);
    // rótulos continuam legíveis mesmo com o mapa pequeno
    layer.current?.style.setProperty('--fs', `${Math.max(16, Math.min(23, 11 / v.s))}px`);
  }, []);

  const reset = useCallback(() => {
    const { w, h } = size();
    const f = fit();
    view.current.s = f < 0.5 ? Math.max(f, Math.min(0.58, h / BOARD.h)) : f;
    view.current.x = (w - BOARD.w * view.current.s) / 2;
    view.current.y = (h - BOARD.h * view.current.s) / 2;
    apply();
  }, [apply]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const v = view.current;
    const { w, h } = size();
    const px = cx ?? w / 2;
    const py = cy ?? h / 2;
    const s = Math.max(fit(), Math.min(2.6, v.s * factor));
    v.x = px - ((px - v.x) * s) / v.s;
    v.y = py - ((py - v.y) * s) / v.s;
    v.s = s;
    apply();
  }, [apply]);

  useLayoutEffect(() => {
    let was = 0;
    const ro = new ResizeObserver(() => {
      const { w } = size();
      if (Math.abs(w - was) > 1) reset(); else apply();
      was = w;
    });
    ro.observe(svg.current!);
    return () => ro.disconnect();
  }, [apply, reset]);

  useEffect(() => {
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [zoomAt]);

  // centraliza a rota escolhida fora do mapa (lista de rotas, jogada de bot)
  useEffect(() => {
    if (focus === null) return;
    const { w, h } = size();
    const v = view.current;
    v.x = w / 2 - GEO[focus].mx * v.s;
    v.y = h / 2 - GEO[focus].my * v.s;
    apply();
  }, [focus, apply]);

  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const hit = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const v = view.current;
    return routeAt((e.clientX - r.left - v.x) / v.s, (e.clientY - r.top - v.y) / v.s, Math.max(12, (e.pointerType === 'touch' ? 22 : 11) / v.s));
  };
  const down = (e: React.PointerEvent) => {
    svg.current!.setPointerCapture(e.pointerId);
    if (!pointers.current.size) moved.current = 0;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const move = (e: React.PointerEvent) => {
    const p = pointers.current.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') setHover(hit(e)); return; }
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    moved.current += Math.hypot(dx, dy);
    if (other) {
      const r = svg.current!.getBoundingClientRect();
      const before = Math.hypot(p.x - other.x, p.y - other.y);
      const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
      view.current.x += dx / 2;
      view.current.y += dy / 2;
      if (before > 10) zoomAt(after / before, (e.clientX + other.x) / 2 - r.left, (e.clientY + other.y) / 2 - r.top);
    } else if (moved.current > 6) {
      view.current.x += dx;
      view.current.y += dy;
      apply();
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => {
    const tap = pointers.current.size === 1 && pointers.current.has(e.pointerId) && moved.current <= 6;
    pointers.current.delete(e.pointerId);
    if (tap) onPick(hit(e));
  };

  const colors = useMemo(() => game.players.map((p) => p.color), [game.players]);
  return (
    <div className="board">
      <svg ref={svg} role="img" aria-label="Mapa de Vastamar com cidades e rotas ferroviárias"
        className={hover !== null ? 'hovering' : ''}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={() => setHover(null)}
        onPointerCancel={(e) => pointers.current.delete(e.pointerId)}>
        <g ref={layer}>
          <Terrain />
          {links.map((l, i) => {
            const [a, b] = [CITIES[l.a], CITIES[l.b]];
            return <path key={i} className="link" d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 - (b.y - a.y) * 0.15} ${(a.y + b.y) / 2 + (b.x - a.x) * 0.15} ${b.x} ${b.y}`} />;
          })}
          {ROUTES.map((r) => (
            <RouteView key={r.id} route={r} owner={game.claimed[r.id] === undefined ? undefined : colors[game.claimed[r.id]]}
              can={claimable.has(r.id)} closed={closed.has(r.id)} fresh={fresh === r.id}
              active={selected === r.id || hover === r.id} />
          ))}
          {CITIES.map((c) => {
            const linked = links.some((l) => l.a === c.id || l.b === c.id);
            return (
              <g key={c.id} transform={`translate(${c.x} ${c.y})`} className={`city${linked ? ' linked' : ''}`}>
                {(targets.has(c.id) || linked) && <circle r="18" className="target" />}
                <circle r="12" fill="#14343a" /><circle r="9" fill="#fff" /><circle r="4.500" fill="#ff5a36" />
                <text x={c.dx} y={c.dy} textAnchor={c.anchor}>{cityName(c.id)}</text>
              </g>
            );
          })}
        </g>
      </svg>
      <div className="zoom">
        <button onClick={() => zoomAt(1.35)} aria-label="Aproximar mapa">+</button>
        <button onClick={() => zoomAt(1 / 1.35)} aria-label="Afastar mapa">−</button>
        <button onClick={() => { view.current.s = fit(); apply(); }} aria-label="Ver mapa inteiro">⤢</button>
      </div>
    </div>
  );
}
