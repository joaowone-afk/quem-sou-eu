import { memo } from 'react';
import { BOARD, CITIES, ROUTES } from '../game/map';

type P = [number, number];

/** Curva fechada suave (Catmull-Rom → Bézier) passando pelos pontos. */
function smooth(pts: P[]): string {
  const n = pts.length;
  let d = `M${pts[0]}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    d += `C${[p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]]
      .map((v) => v.toFixed(1)).join(' ')}`;
  }
  return `${d}Z`;
}

const LAND = smooth([
  [60, 130], [150, 105], [205, 45], [330, 38], [440, 92], [530, 40], [680, 42], [800, 66], [900, 26], [1060, 24], [1140, 88],
  [1240, 92], [1320, 38], [1430, 55], [1425, 150], [1375, 225], [1440, 300], [1455, 385], [1395, 440], [1425, 535], [1345, 605],
  [1262, 625], [1250, 690], [1350, 735], [1342, 815], [1230, 838], [1130, 800], [1075, 850], [965, 876], [860, 848], [795, 905],
  [680, 902], [612, 815], [530, 862], [420, 878], [345, 800], [250, 782], [200, 878], [85, 872], [88, 770], [140, 715], [90, 655],
  [60, 560], [95, 465], [70, 390], [95, 300], [45, 215],
]);
const ISLANDS = [
  smooth([[28, 300], [44, 290], [52, 330], [34, 352]]), smooth([[1170, 875], [1230, 868], [1250, 900], [1190, 918]]),
  smooth([[1400, 660], [1450, 650], [1462, 700], [1420, 716]]), smooth([[262, 850], [300, 842], [318, 880], [275, 902]]),
];
const LAKE = smooth([[688, 520], [722, 500], [764, 508], [778, 545], [742, 566], [700, 556]]);
const LAKE2 = smooth([[520, 190], [560, 178], [582, 200], [550, 220], [522, 212]]);
const HIGHLAND = smooth([[820, 60], [1000, 30], [1120, 110], [1090, 250], [1020, 340], [900, 330], [850, 220], [800, 180]]);
const FOREST = smooth([[190, 300], [330, 300], [470, 330], [480, 470], [390, 640], [260, 620], [180, 520], [170, 390]]);
const DESERT = smooth([[900, 640], [1010, 600], [1190, 640], [1230, 720], [1130, 790], [1060, 842], [950, 862], [870, 800]]);
const FIELDS = smooth([[560, 620], [700, 610], [780, 660], [740, 780], [640, 800], [560, 840], [440, 850], [420, 740], [480, 650]]);

const distToRoute = (x: number, y: number) => Math.min(...ROUTES.map((r) => {
  const a = CITIES[r.a];
  const b = CITIES[r.b];
  const [vx, vy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(x - a.x - vx * t, y - a.y - vy * t);
}));
const nearLabel = (x: number, y: number) => CITIES.some((c) => {
  const w = c.name.length * 8.6;
  const x0 = c.x + c.dx - (c.anchor === 'middle' ? w / 2 : c.anchor === 'end' ? w : 0);
  return x > x0 - 16 && x < x0 + w + 16 && y > c.y + c.dy - 20 && y < c.y + c.dy + 30;
});

interface Deco { kind: 'peak' | 'tree' | 'dune' | 'hill'; x: number; y: number; s: number }
const ZONES: { kind: Deco['kind']; cx: number; cy: number; rx: number; ry: number; n: number; gap: number }[] = [
  { kind: 'peak', cx: 960, cy: 170, rx: 150, ry: 150, n: 190, gap: 34 },
  { kind: 'tree', cx: 325, cy: 455, rx: 150, ry: 165, n: 320, gap: 21 },
  { kind: 'tree', cx: 700, cy: 120, rx: 100, ry: 60, n: 70, gap: 22 },
  { kind: 'tree', cx: 1290, cy: 420, rx: 85, ry: 130, n: 80, gap: 24 },
  { kind: 'dune', cx: 1050, cy: 710, rx: 150, ry: 120, n: 90, gap: 34 },
  { kind: 'hill', cx: 620, cy: 700, rx: 180, ry: 130, n: 80, gap: 36 },
  { kind: 'hill', cx: 215, cy: 745, rx: 75, ry: 60, n: 40, gap: 36 },
];
const DECOS: Deco[] = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out: Deco[] = [];
  for (const z of ZONES) {
    for (let i = 0; i < z.n; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd());
      const x = z.cx + Math.cos(a) * r * z.rx;
      const y = z.cy + Math.sin(a) * r * z.ry;
      const clear = z.kind === 'peak' ? 30 : 22;
      if (y < 78 && z.kind === 'peak') continue;
      if (distToRoute(x, y) < clear || distToRoute(x, y - 12) < clear - 4 || nearLabel(x, y)) continue;
      if (out.some((o) => Math.hypot(o.x - x, o.y - y) < z.gap)) continue;
      out.push({ kind: z.kind, x, y, s: 0.85 + rnd() * 0.45 });
    }
  }
  return out.sort((p, q) => p.y - q.y);
})();

function Decoration({ kind, x, y, s }: Deco) {
  const t = `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${s.toFixed(2)})`;
  if (kind === 'peak') return (
    <g transform={t}>
      <path d="M-24 12 0-30 25 12Z" fill="#9b9484" /><path d="M0-30 25 12H4L-5-6Z" fill="#756f66" />
      <path d="M0-30-9-14l6-3 4 5 5-5 4 5Z" fill="#fff" />
    </g>
  );
  if (kind === 'tree') return (
    <g transform={t}>
      <ellipse cx="3" cy="9" rx="8" ry="3" fill="#6f8a4f" /><path d="M0-14C8-8 9 8 0 8S-8-8 0-14Z" fill="#4d7f4a" />
      <path d="M0-14C8-8 9 8 0 8Z" fill="#37653c" />
    </g>
  );
  if (kind === 'dune') return (
    <g transform={t}><path d="M-22 8C-10-8 2-8 22 8Z" fill="#dba860" /><path d="M-4-4C2-4 12 0 22 8H4C6 2 2-2-4-4Z" fill="#c58d45" /></g>
  );
  return (
    <g transform={t}><path d="M-20 8C-12-10 8-10 20 8Z" fill="#a9b66a" /><path d="M0-5.500C8-5 15 0 20 8H6C6 2 4-2 0-5.500Z" fill="#8d9c52" /></g>
  );
}

/** Ilustração do mapa. Não muda durante a partida. */
export const Terrain = memo(() => (
  <g>
    <defs>
      <linearGradient id="sea" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#3f9aa1" /><stop offset="1" stopColor="#23707c" /></linearGradient>
      <linearGradient id="land" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#e6e2c0" /><stop offset="1" stopColor="#ecd9a2" /></linearGradient>
      <clipPath id="landClip"><path d={LAND} /></clipPath>
    </defs>
    <rect x={-1500} y={-1500} width={BOARD.w + 3000} height={BOARD.h + 3000} fill="url(#sea)" />
    {[46, 30, 15].map((w, i) => <path key={w} d={LAND} fill="none" stroke="#fff" strokeWidth={w * 2} strokeLinejoin="round" opacity={0.07 + i * 0.03} />)}
    {[...Array(26)].map((_, i) => (
      <path key={i} d={`M${(i * 397) % 1500} ${i % 2 ? 20 + ((i * 53) % 920) : 905 + ((i * 17) % 50)}q7-7 14 0t14 0`} fill="none" stroke="#fff" strokeWidth="2" opacity=".28" />
    ))}
    <path d={LAND} fill="#14525c" transform="translate(7 11)" opacity=".55" />
    {ISLANDS.map((d, i) => <path key={i} d={d} fill="#e9dcae" stroke="#fff" strokeWidth="3" />)}
    <path d={LAND} fill="url(#land)" stroke="#fffbe8" strokeWidth="5" />
    <g clipPath="url(#landClip)">
      <path d={HIGHLAND} fill="#cfcab4" /><path d={FOREST} fill="#bccb92" /><path d={DESERT} fill="#efcb8a" /><path d={FIELDS} fill="#d5d491" />
      <path d="M735 535C770 620 700 640 690 700S760 780 640 830 600 900 560 900" fill="none" stroke="#56a7ad" strokeWidth="8" strokeLinecap="round" />
      <path d="M985 130C960 190 1010 260 985 320S1010 380 1000 500 1080 640 1180 660 1260 650 1330 660" fill="none" stroke="#56a7ad" strokeWidth="7" strokeLinecap="round" />
      <path d="M550 200C520 240 540 310 520 360S460 470 420 520 420 660 240 800" fill="none" stroke="#56a7ad" strokeWidth="6" strokeLinecap="round" />
    </g>
    {[LAKE, LAKE2].map((d) => <path key={d} d={d} fill="#56a7ad" stroke="#fffbe8" strokeWidth="3" />)}
    {DECOS.map((d, i) => <Decoration key={i} {...d} />)}
    {/* rosa dos ventos */}
    <g transform="translate(62 72) scale(.8)" opacity=".9">
      <circle r="38" fill="none" stroke="#fff" strokeWidth="2" opacity=".6" />
      <path d="M0-46 8 0H-8Z" fill="#ff5a36" /><path d="M0 46 8 0H-8ZM-46 0 0-7V7ZM46 0 0-7V7Z" fill="#fff" />
      <text y="-52" textAnchor="middle" className="compass">N</text>
    </g>
  </g>
));
