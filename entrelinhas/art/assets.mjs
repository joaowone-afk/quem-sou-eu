// Capa, verso das cartas, tabuleiro, avatares e ícone. Uso: node art/assets.mjs [nomes...]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, execSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import * as L from './lib.mjs';
import * as M from './motifs.mjs';
import { TRACK_POINTS } from './track.mjs';
const { at, c, e, p, l, r, rep, rnd, pick, sky, stars, swirls, aurora, moon, fall, layer, hills, peaks, sea, clouds, cloud, cloudsea, many, glow, shadow, star, lt, dk, sh, lg, rg, mir, spiral } = L;

const openBook = (x, y, s) => at(x, y, s, p('M-150 6Q-76 -26 0 4Q76 -26 150 6V-54Q76 -88 0 -54Q-76 -88 -150 -54Z', '#8f2f45') + p('M-142 -2Q-72 -34 0 -4V-58Q-72 -92 -142 -60Z', lg(['#fff6e2', '#e8cfa8'], 0)) + p('M142 -2Q72 -34 0 -4V-58Q72 -92 142 -60Z', lg(['#e8cfa8', '#fff6e2'], 0)) + rep(4, (i) => l(`M-126 ${-50 + i * 11}Q-70 ${-76 + i * 11} -16 ${-50 + i * 11}M126 ${-50 + i * 11}Q70 ${-76 + i * 11} 16 ${-50 + i * 11}`, '#c9a77c', 1.6)));

const scenes = {
  cover: () => [
    sky('#0c2f42', '#12586a', '#2f8f8c', '#f0a67c', '#f6cf96'), stars(110, 420), swirls('#2f8f9a', 5, 330), moon(88, 262, 40, '#ffedc0'),
    clouds(5, 250, 420, '#f7c8b0', 0.5, 1),
    at(300, 690, 2.3, M.tree('#e85d4a')), at(130, 430, 0.9, M.whale('#2b6f9e'), { rot: -12 }), at(70, 352, 0.4, M.spout(), { rot: -12 }),
    at(455, 560, 0.95, M.castle('#f3dcc0', '#c23c54')), at(150, 620, 0.8, M.lighthouse()), at(420, 330, 0.75, M.balloonHot()), at(250, 330, 0.5, M.paperplane(), { rot: -10 }),
    at(520, 420, 0.5, M.bird('#f2b134', { fly: 1 })), at(330, 250, 0.4, M.bird('#e85d4a', { fly: 1 }), { flip: true }),
    clouds(6, 610, 680, '#fbe3c4', 0.8, 1.3),
    glow(300, 690, 290, '#fff0c0', 0.75), layer(760, '#1c5f63', 16, 5, 40), shadow(300, 800, 260), openBook(300, 812, 1.55),
    at(214, 742, 0.72, M.fox()), at(392, 742, 0.8, M.person({ c: '#f2b134', hat: 'wiz' })), at(300, 734, 0.6, M.rabbit()),
    fall(28, 'fly', ['#ffe28a', '#ffd0b0'], 380, 800), layer(868, '#0d3a40', 10, 5, 50),
  ],
  back: () => [
    r(0, 0, 600, 900, lg(['#14555c', '#0c3640'], 90)), swirls('#1d6a70', 9, 870), stars(60, 900, '#f7d98e'),
    `<g fill="none" stroke="#f2b76a">${'<rect x="26" y="26" width="548" height="848" rx="30" stroke-width="6"/><rect x="44" y="44" width="512" height="812" rx="20" stroke-width="2"/>'}</g>`,
    ...[0, 180].map((a) => `<g transform="rotate(${a} 300 450)">${at(300, 372, 1.15, M.moonFace('#f8d9a0'), { rot: -20 })}${rep(7, (i) => star(120 + i * 60, 205 - Math.sin((i / 6) * 3.14) * 88, i === 3 ? 20 : 9, '#f2b76a', 4, 0.3))}${at(90, 180, 0.7, M.feather('#e85d4a'), { rot: -40 })}${at(510, 180, 0.7, M.feather('#e85d4a'), { rot: 40 })}</g>`),
    l('M70 450C150 400 200 500 300 450S450 400 530 450', '#f2b76a', 5), l('M70 462C150 412 200 512 300 462S450 412 530 462', '#e85d4a', 2.5),
  ],
  board: () => {
    const Y = 90, pts = TRACK_POINTS.map(([x, y]) => [x, y + Y]);
    let d = `M-20 ${pts[0][1] + 8}L${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], turn = (i - 1) % 6 === 0 && i > 1, out = x > 300 ? 62 : -62; d += turn ? `C${a + out} ${b} ${x + out} ${y} ${x} ${y}` : `C${(a + x) / 2} ${b} ${(a + x) / 2} ${y} ${x} ${y}`; }
    return [
      sky('#1b4a66', '#2f7f92', '#7fc0b4', '#f6d3a0', '#f2b48c', '#e8a080'), stars(70, 260), swirls('#2f7f92', 3, 220), moon(110, 140, 30),
      at(330, 190, 0.5, M.balloonHot()), at(210, 175, 0.36, M.whale('#e8846a'), { rot: -10 }),
      cloudsea(190, '#cfe6e0', 1), at(548, 200, 0.62, M.castle('#fdeacb', '#d94f4a')), glow(545, 150, 110, '#fff0b0', 0.6),
      peaks(400, '#5f93a0', 6, 130), at(300, 330, 0.34, M.dragon('#e85d4a')), layer(385, '#8fc2a0', 14, 5), many(9, 400, 425, 0.3, 0.42, () => M.pine('#2f7f78')), at(60, 420, 0.45, M.windmill()),
      layer(505, '#e6b866', 14, 5, 20), many(8, 520, 545, 0.34, 0.46, () => M.tree(pick(['#e0704a', '#d99a3a', '#5f9a5f']))), at(300, 548, 0.42, M.deer()),
      `<g>${sea(590, '#3f9aa6', 4)}</g>`, at(330, 640, 0.34, M.boat()), at(90, 655, 0.3, M.turtle()), at(500, 650, 0.3, M.paperboat()),
      layer(672, '#79b06a', 12, 5, 30), at(390, 700, 0.4, M.house()), at(440, 704, 0.34, M.house('#f0d0c0', '#3f7f9a')), many(6, 770, 808, 0.4, 0.5, () => M.mush(pick(['#d8433f', '#e89a3a', '#8a5ac0']))), at(300, 800, 0.42, M.fox()),
      `<g filter="url(#land)">${l(d, '#7a4a3a', 27, 'opacity=".35" transform="translate(0 5)"')}${l(d, '#fbe9c8', 23)}</g>`, l(d, '#c98f5e', 2, 'stroke-dasharray="2 11" opacity=".9"'),
    ];
  },
  icon: () => [sky('#0c2f42', '#14616b', '#2f8f8c', '#f0a67c'), stars(30, 420), glow(300, 470, 300, '#fff0c0', 0.7), at(300, 400, 2, M.moonFace()), star(430, 290, 26, '#ffe28a', 4, 0.3), star(150, 330, 16, '#ffe28a', 4, 0.3), openBook(300, 690, 1.75)],
};

const BG = [['#f2b76a', '#d9605a'], ['#2f7f92', '#163f58'], ['#f6a89a', '#c2496a'], ['#9fd3c0', '#2f7f78'], ['#f7d27a', '#e0813a'], ['#8a7ac8', '#3a2f6a']];
const body = (motif, x, y, s, o) => ({ motif, x, y, s, o });
const AV = {
  raposa: body(() => M.fox(), 285, 590, 3.3), coruja: body(() => M.owl(), 300, 590, 2.9), gato: body(() => M.cat(), 290, 600, 3.2), coelho: body(() => M.rabbit(), 290, 600, 3),
  polvo: body(() => M.octopus(), 300, 600, 2.9), astronauta: body(() => M.astronaut(), 300, 680, 2.9), dragao: body(() => M.dragon(), 260, 590, 2.1), pinguim: body(() => M.penguin(), 300, 620, 3.3),
  robo: body(() => M.robot(), 300, 640, 2.9), fantasma: body(() => M.ghost(), 300, 620, 3.2), sapo: body(() => M.frog(), 300, 590, 3.6), leao: body(() => M.lion(), 290, 600, 2.9),
};
Object.entries(AV).forEach(([k, a], i) => { scenes['av-' + k] = () => [sky(...BG[i % 6], BG[i % 6][1]), stars(24, 600), swirls(BG[i % 6][0], 2, 500), layer(590, dk(BG[i % 6][1], 0.25), 8), at(a.x, a.y + 20, a.s, a.motif())]; });

const OUT = new URL('../public/art/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const SPEC = { cover: [0, 900, 1.8, 'cover.webp'], back: [0, 900, 1, 'back.webp'], board: [90, 720, 2, 'board.webp'], icon: [150, 600, 0.8534, 'icon.png'] };
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const browser = await pw.chromium.launch();
const want = process.argv.slice(2), names = Object.keys(scenes).filter((n) => !want.length || want.some((w) => n.startsWith(w)));
await Promise.all(names.map(async (n) => {
  const [y, h, k, file, x = 0, w = 600] = SPEC[n] ?? [235, 430, 0.6, n.replace('av-', 'avatar-') + '.webp', 85, 430];
  L.begin(300 + Object.keys(scenes).indexOf(n));
  const html = `<body style="margin:0">${L.svg(scenes[n]().flat(9).join(''))}`;
  const pg = await browser.newPage({ viewport: { width: 600, height: 900 }, deviceScaleFactor: k });
  await pg.setContent(html);
  const tmp = `${tmpdir()}/el-asset-${process.pid}-${n}.png`;
  for (let t = 1; ; t++) {
    writeFileSync(tmp, await pg.screenshot({ clip: { x, y, width: w, height: h }, omitBackground: true }));
    try { execFileSync('python3', [new URL('save.py', import.meta.url).pathname, tmp, OUT + file, '82']); break; } catch (err) { if (t === 8) throw err; await pg.waitForTimeout(250 * t); }
  }
  rmSync(tmp);
}));
await browser.close();
console.log('ok', names.length);
