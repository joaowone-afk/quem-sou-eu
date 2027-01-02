// Versão plana do tabuleiro, usada quando o aparelho não tem WebGL. Mesma interface pública da cena 3D.
import { PROPERTY_INDEXES } from '../engine/board.js';
import { SIZE, tileAt, pointOn, pawnSpot } from './layout.js';
import { drawBoard } from './texture.js';

const pct = (n) => `${(n / SIZE) * 100}%`;
const LEVEL = ['', '1', '2', '3', 'P', 'H'];

export class FlatBoard {
  constructor(host, { onTile }) {
    this.speed = 1;
    this.pawns = new Map();
    this.marks = new Map();
    this.root = document.createElement('div');
    this.root.className = 'flat-board';
    this.root.addEventListener('click', (e) => {
      const r = this.root.getBoundingClientRect();
      const tile = tileAt(((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE);
      if (tile !== null) onTile?.(tile);
    });
    this.diceEl = document.createElement('output');
    this.diceEl.className = 'flat-dice';
    this.root.append(this.diceEl);
    host.append(this.root);
  }
  async init() { this.root.prepend(await drawBoard(2048)); }
  wait(ms) { return new Promise((r) => setTimeout(r, ms / this.speed)); }
  setInsets({ left, right, top, bottom }) { this.root.parentElement.style.padding = `${top}px ${right}px ${bottom}px ${left}px`; }
  setView() {}
  resetCamera() {}
  unfocus() {}
  coins() {}
  screenOf(pid) {
    const el = this.pawns.get(pid);
    if (!el) return null;
    const a = el.getBoundingClientRect(); const b = this.root.parentElement.getBoundingClientRect();
    return [a.left - b.left + a.width / 2, a.top - b.top];
  }
  async roll(d) { this.diceEl.textContent = '…'; await this.wait(700); this.diceEl.textContent = `${d[0]} + ${d[1]}`; await this.wait(300); }
  move(pid, spot) { const el = this.pawns.get(pid); if (el) { el.style.left = pct(spot[0]); el.style.top = pct(spot[1]); } }
  async walk(pid, from, steps, dir, onStep) {
    for (let k = 1; k <= steps; k++) { const t = (from + k * dir + 40) % 40; this.move(pid, pawnSpot(t, 0, 1, false)); await this.wait(200); onStep?.(t); }
  }
  async jump(pid, to, jailed) { this.move(pid, pawnSpot(to, 0, 1, jailed)); await this.wait(700); }
  async topple(pid) { this.pawns.get(pid)?.remove(); await this.wait(600); }
  sync(state) {
    for (const p of state.players) {
      if (p.bankrupt) { this.pawns.get(p.id)?.remove(); continue; }
      if (!this.pawns.has(p.id)) {
        const el = document.createElement('b');
        el.className = 'flat-pawn'; el.textContent = p.name[0]; el.style.background = p.color;
        this.root.append(el); this.pawns.set(p.id, el);
      }
      const mates = state.players.filter((x) => !x.bankrupt && x.pos === p.pos && !x.jail === !p.jail);
      this.move(p.id, pawnSpot(p.pos, mates.indexOf(p), mates.length, p.jail > 0));
    }
    for (const i of PROPERTY_INDEXES) {
      const prop = state.props[i];
      let el = this.marks.get(i);
      if (prop.owner === null) { el?.remove(); this.marks.delete(i); continue; }
      if (!el) { el = document.createElement('i'); el.className = 'flat-mark'; this.root.append(el); this.marks.set(i, el); }
      const [x, y] = pointOn(i, 0.5, 0.9);
      Object.assign(el.style, { left: pct(x), top: pct(y), background: state.players[prop.owner].color, opacity: prop.mortgaged ? 0.4 : 1 });
      el.textContent = prop.mortgaged ? '–' : LEVEL[prop.level];
    }
  }
  dispose() { this.root.remove(); }
}
