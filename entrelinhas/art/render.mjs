// Renderiza as cartas em WebP. Uso: node art/render.mjs [ids...] | --sheet arquivo.png [ids...] | --motifs arquivo.png
import { createRequire } from 'node:module';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFile, execSync } from 'node:child_process';
import * as L from './lib.mjs';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = require(execSync('npm root -g').toString().trim() + '/playwright'); }
const args = process.argv.slice(2), browser = await pw.chromium.launch();
const out = new URL('../public/cards/', import.meta.url).pathname;
if (args[0] === '--motifs') {
  const M = await import('./motifs.mjs'); const skip = ['eye', 'hat', 'mill'];
  const names = Object.keys(M).filter((k) => !skip.includes(k)); const cols = 13, cw = 150;
  L.begin(1); let b = `<rect width="3000" height="3000" fill="#6a7fa8"/>`;
  names.forEach((k, i) => { b += L.at((i % cols) * cw + 75, Math.floor(i / cols) * cw + 125, 0.62, M[k]()) + `<text x="${(i % cols) * cw + 5}" y="${Math.floor(i / cols) * cw + 146}" font-size="13">${k}</text>`; });
  const h = Math.ceil(names.length / cols) * cw, pg = await browser.newPage({ viewport: { width: cols * cw, height: h } });
  await pg.setContent(`<body style="margin:0">${L.svg(b).replace(/viewBox="[^"]*" width="\d+" height="\d+"/, `viewBox="0 0 ${cols * cw} ${h}" width="${cols * cw}" height="${h}"`).replace(/<rect width="600".*$/, '</svg>')}`);
  await pg.screenshot({ path: args[1] });
} else {
  const { CARDS } = await import('./cards.mjs');
  const sheet = args[0] === '--sheet' ? args[1] : null;
  const ids = args.slice(sheet ? 2 : 0).flatMap((a) => { const [x, y] = a.split('-').map(Number); return y ? Array.from({ length: y - x + 1 }, (_, i) => x + i) : [x]; });
  const list = (ids.length ? ids : CARDS.map((_, i) => i + 1)).filter((n) => CARDS[n - 1]);
  const draw = (n) => { L.begin(n); return L.svg([CARDS[n - 1]()].flat(9).join('')); };
  mkdirSync(out, { recursive: true });
  const jobs = [...list], shots = {};
  await Promise.all(Array.from({ length: 4 }, async () => {
    const pg = await browser.newPage({ viewport: { width: 600, height: 900 }, deviceScaleFactor: sheet ? 0.5 : 1.28 });
    for (let n; (n = jobs.shift()); ) {
      await pg.setContent(`<body style="margin:0">${draw(n)}`);
      const tmp = `/tmp/el-${process.pid}-${n}.png`;
      for (let t = 1; ; t++) {
        // O fundo transparente denuncia qualquer trecho que o navegador não terminou de pintar.
        shots[n] = await pg.screenshot({ omitBackground: true }); writeFileSync(tmp, shots[n]);
        const ok = await new Promise((done) => execFile('python3', [new URL('save.py', import.meta.url).pathname, tmp, sheet ? tmp + '.webp' : `${out}${String(n).padStart(3, '0')}.webp`, '80'], (e) => done(!e)));
        if (ok) break;
        if (t === 8) throw new Error(`carta ${n} ficou incompleta`);
        await pg.waitForTimeout(250 * t);
      }
      rmSync(tmp); if (sheet) rmSync(tmp + '.webp');
    }
  }));
  if (sheet) { const pg = await browser.newPage({ viewport: { width: 1500, height: Math.ceil(list.length / 7) * 325 } });
    await pg.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(7,1fr);gap:4px;font:12px sans-serif;color:#fff">${list.map((n) => `<div><img src="data:image/png;base64,${shots[n].toString('base64')}" style="width:100%;display:block;height:308px;object-fit:contain">${n}</div>`).join('')}`);
    await pg.waitForTimeout(300); await pg.screenshot({ path: sheet }); }
  console.log('ok', list.length);
}
await browser.close();
