// Cena 3D do tabuleiro (Three.js). A interface React só chama os métodos públicos.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PROPERTY_INDEXES, kindOf } from '../engine/board.js';
import { SIZE, BAND, CORNER, tileRect, tileAt, pointOn, pawnSpot } from './layout.js';
import { drawBoard } from './texture.js';
import { mat, makePawn, makeBuildings, makeTree, makeSkyscraper, makeDie, dieRotation, PAWN_SCALE } from './pieces.js';

const world = ([x, y], h = 0) => new THREE.Vector3(x - SIZE / 2, h, y - SIZE / 2);
const ease = (t) => 1 - (1 - t) ** 3;
const HOME = { az: 0, el: 0.98, zoom: 1, tx: 0, tz: 0 };
const TOP = { az: 0, el: 1.55, zoom: 1, tx: 0, tz: 0 };

export class BoardScene {
  constructor(canvas, { onTile, quality = 'alta' }) {
    this.canvas = canvas;
    this.onTile = onTile;
    this.speed = 1;
    this.follow = true;
    this.view = '3d';
    this.insets = { left: 0, right: 0, top: 0, bottom: 0 };
    this.tweens = new Set();
    this.pawns = new Map();
    this.marks = new Map();
    this.cam = { ...HOME };
    this.goal = { ...HOME };
    this.high = quality !== 'baixa';

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.high, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.high ? 2 : 1));
    this.renderer.shadowMap.enabled = this.high;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.5, 120);
    this.buildWorld();
    this.bindInput();
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement);
    this.resize();
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => this.frame(now));
  }

  async init() {
    const max = this.renderer.capabilities.maxTextureSize;
    const canvas = await drawBoard(Math.min(max, this.high ? 4096 : 2048));
    if (this.disposed) return;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    this.top.material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.7 });
  }

  buildWorld() {
    const { scene } = this;
    scene.add(new THREE.HemisphereLight('#ffffff', '#d9c9a8', 2.1));
    const sun = new THREE.DirectionalLight('#fff1d6', 2.3);
    sun.position.set(-7, 14, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 32 });
    sun.shadow.radius = 4;
    sun.shadow.normalBias = 0.03;
    scene.add(sun);

    const base = new THREE.Mesh(new RoundedBoxGeometry(SIZE + 0.7, 0.55, SIZE + 0.7, 4, 0.2), mat('#14213d'));
    base.position.y = -0.3;
    const rim = new THREE.Mesh(new RoundedBoxGeometry(SIZE + 0.3, 0.3, SIZE + 0.3, 3, 0.08), mat('#ffb800', { metalness: 0.35, roughness: 0.3 }));
    rim.position.y = -0.155;
    this.top = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), mat('#fffaf0'));
    this.top.rotation.x = -Math.PI / 2;
    this.top.position.y = 0.002;
    for (const m of [base, rim, this.top]) { m.receiveShadow = true; scene.add(m); }

    const at = (object, x, y) => { object.position.copy(world([CORNER + x, CORNER + y])); scene.add(object); };
    [[1.5, 1.6, 0.5, 1.1, '#ff8a2a'], [2.2, 1.45, 0.42, 1.5, '#2f7bff'], [2.85, 1.7, 0.46, 0.85, '#ffffff'], [3.5, 1.4, 0.5, 1.25, '#e8468f'],
      [5.4, 1.45, 0.5, 1.35, '#0fa3a3'], [6.05, 1.7, 0.44, 0.9, '#ffffff'], [6.7, 1.4, 0.48, 1.55, '#8b3fd1'], [7.45, 1.6, 0.46, 1.0, '#ffb800'], [4.45, 1.5, 0.55, 1.85, '#ff4d3d']]
      .forEach(([x, y, w, h, c]) => at(makeSkyscraper(w, h, c), x, y));
    [[1.2, 4.8], [1.5, 5.5], [1.15, 6.3], [1.6, 7], [1.2, 7.7], [2.1, 8], [2.9, 7.95], [3.7, 8.1], [4.5, 7.95], [7.6, 3], [7.7, 3.8], [1.25, 3.1], [1.3, 2.4], [7.75, 2.3], [7.3, 4.5], [1.25, 4]]
      .forEach(([x, y], k) => at(makeTree(0.85 + (k % 3) * 0.2), x, y));
    this.boat = makePawn('barco', '#ff4d3d');
    at(this.boat, 7.5, 6.6);

    this.dice = [makeDie(), makeDie()];
    this.dice.forEach((d, i) => { d.position.copy(world([5.5 + i * 1.2, 7.8], 0.31)); scene.add(d); });
    this.setDice([6, 6]);

    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    this.ring.rotation.x = -Math.PI / 2;
    scene.add(this.ring);
  }

  // ---------- câmera e entrada ----------
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const portrait = w < h;
    if (portrait !== this.portrait) { this.portrait = portrait; this.resetCamera(); }
    const { left, right, top, bottom } = this.insets;
    const freeW = Math.max(120, w - left - right);
    const freeH = Math.max(120, h - top - bottom);
    // Desloca o centro óptico para a área livre entre os painéis.
    this.camera.setViewOffset(w, h, (right - left) / 2, (bottom - top) / 2, w, h);
    const half = Math.tan((this.camera.fov * Math.PI) / 360);
    const byWidth = (SIZE + 1.5) / (2 * half * (freeW / h)) + 3.4;
    const byHeight = (SIZE + 0.4) / (2 * half * (freeH / h)) + 1.2;
    this.distance = Math.max(byWidth, byHeight);
    this.camera.updateProjectionMatrix();
  }
  setInsets(insets) { this.insets = insets; this.resize(); }
  setView(view) { this.view = view; this.resetCamera(); }
  resetCamera() { this.goal = { ...(this.view === 'topo' ? TOP : HOME) }; if (this.portrait && this.view !== 'topo') this.goal.el = 1.25; }
  focus(v) {
    if (!this.follow || this.view === 'topo') return;
    Object.assign(this.goal, { zoom: 0.72, tx: v.x * 0.55, tz: v.z * 0.5 });
    this.focused = true;
  }
  unfocus() { if (this.focused) { Object.assign(this.goal, { zoom: 1, tx: 0, tz: 0 }); this.focused = false; } }

  bindInput() {
    const points = new Map();
    let moved = 0; let pinch = 0;
    const el = this.canvas;
    const down = (e) => { points.set(e.pointerId, [e.clientX, e.clientY]); moved = points.size > 1 ? 99 : 0; pinch = 0; };
    const move = (e) => {
      const p = points.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0]; const dy = e.clientY - p[1];
      points.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (points.size === 2) {
        const [a, b] = [...points.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.goal.zoom = THREE.MathUtils.clamp(this.goal.zoom * (pinch / d), 0.45, 1.2);
        pinch = d;
      } else if (moved > 8 && this.goal.zoom < 0.85) { // com zoom, arrastar desloca o tabuleiro
        const k = (this.distance * this.goal.zoom) / 1500;
        this.goal.tx = THREE.MathUtils.clamp(this.goal.tx - dx * k, -6, 6);
        this.goal.tz = THREE.MathUtils.clamp(this.goal.tz - dy * k, -6, 6);
      } else if (moved > 8) {
        this.goal.az = THREE.MathUtils.clamp(this.goal.az - dx * 0.005, -0.9, 0.9);
        this.goal.el = THREE.MathUtils.clamp(this.goal.el + dy * 0.004, 0.55, 1.55);
      }
    };
    const up = (e) => {
      if (points.delete(e.pointerId) && e.type === 'pointerup' && moved < 8) {
        const tile = this.pickTile(e);
        if (tile !== null) this.onTile?.(tile);
      }
    };
    const wheel = (e) => { e.preventDefault(); this.goal.zoom = THREE.MathUtils.clamp(this.goal.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.45, 1.2); };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', wheel, { passive: false });
    this.unbind = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }
  pickTile(e) {
    const r = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const hit = ray.intersectObject(this.top)[0];
    return hit ? tileAt(hit.point.x + SIZE / 2, hit.point.z + SIZE / 2) : null;
  }
  /** Posição na tela (px) de um jogador, para efeitos em HTML. */
  screenOf(pid) {
    const pawn = this.pawns.get(pid);
    if (!pawn) return null;
    const v = pawn.position.clone().setY(1).project(this.camera);
    const { clientWidth: w, clientHeight: h } = this.canvas;
    return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h];
  }

  // ---------- animação ----------
  tween(ms, step) {
    if (this.disposed) return Promise.resolve();
    return new Promise((resolve) => this.tweens.add({ t: 0, ms: Math.max(1, ms / this.speed), step, resolve }));
  }
  frame(now) {
    const dt = Math.min(100, now - this.last);
    this.last = now;
    for (const tw of [...this.tweens]) {
      tw.t = Math.min(1, tw.t + dt / tw.ms);
      tw.step(tw.t);
      if (tw.t === 1) { this.tweens.delete(tw); tw.resolve(); }
    }
    if (this.demo) Object.assign(this.goal, { az: Math.sin(now / 9000) * 0.6, el: 0.62, zoom: 0.8 });
    const k = 1 - Math.exp(-dt / 190);
    for (const key of Object.keys(this.cam)) this.cam[key] += (this.goal[key] - this.cam[key]) * k;
    const { az, el, zoom, tx, tz } = this.cam;
    const d = this.distance * zoom;
    this.camera.position.set(tx + Math.sin(az) * Math.cos(el) * d, Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d);
    this.camera.lookAt(tx, 0, tz);
    const active = this.pawns.get(this.activeId);
    this.ring.visible = !!active && !this.demo;
    if (active) {
      this.ring.position.set(active.position.x, 0.04, active.position.z);
      this.ring.scale.setScalar(1 + Math.sin(now / 260) * 0.1);
    }
    this.boat.position.y = Math.sin(now / 700) * 0.03 - 0.05;
    this.boat.rotation.y = Math.sin(now / 1900) * 0.3;
    this.renderer.render(this.scene, this.camera);
  }

  setDice([a, b]) { this.dice[0].quaternion.copy(dieRotation(a, 0.35)); this.dice[1].quaternion.copy(dieRotation(b, -0.5)); }
  async roll(values) {
    this.unfocus();
    const side = Math.random() < 0.5 ? -1 : 1;
    await Promise.all(this.dice.map((die, i) => {
      const end = world([5.45 + i * 1.3 + Math.random() * 0.25, 7.55 + Math.random() * 0.5], 0.31);
      const start = world([6.1 + side * 5, 10 + i], 3);
      const target = dieRotation(values[i], (Math.random() - 0.5) * 1.2);
      const axis = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
      const spin = new THREE.Quaternion();
      const turns = 13 + Math.random() * 6;
      return this.tween(1050 + i * 120, (t) => {
        const e = ease(t);
        die.position.lerpVectors(start, end, e);
        die.position.y = 0.31 + (1 - t) ** 1.6 * 3 * Math.abs(Math.cos(t * Math.PI * 2.5)) + (t < 1 ? 0.12 * (1 - t) : 0);
        die.quaternion.copy(target).premultiply(spin.setFromAxisAngle(axis, turns * (1 - e)));
      });
    }));
  }

  place(pid, index, jailed = false) {
    const pawn = this.pawns.get(pid);
    if (!pawn) return;
    pawn.userData.tile = index;
    pawn.userData.jailed = jailed;
    this.arrange();
  }
  arrange(instant = false) {
    const cells = new Map();
    for (const [pid, pawn] of this.pawns) {
      if (pawn.userData.gone) continue;
      const key = `${pawn.userData.tile}${pawn.userData.jailed}`;
      cells.set(key, [...(cells.get(key) || []), pid]);
    }
    for (const list of cells.values()) {
      list.forEach((pid, slot) => {
        const pawn = this.pawns.get(pid);
        const goal = world(pawnSpot(pawn.userData.tile, slot, list.length, pawn.userData.jailed));
        if (instant) { pawn.position.copy(goal); return; }
        const from = pawn.position.clone();
        if (from.distanceTo(goal) > 0.01) this.tween(180, (t) => pawn.position.lerpVectors(from, goal, ease(t)));
      });
    }
  }
  async walk(pid, from, steps, dir, onStep) {
    const pawn = this.pawns.get(pid);
    const ms = steps > 12 ? 95 : 210;
    for (let k = 1; k <= steps; k++) {
      const tile = (from + k * dir + 40) % 40;
      const a = pawn.position.clone();
      const b = world(pawnSpot(tile, 0, 1, false));
      this.focus(b);
      const yaw = pawn.rotation.y;
      let turn = Math.atan2(-(b.z - a.z), b.x - a.x) - yaw;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      await this.tween(ms, (t) => {
        pawn.position.lerpVectors(a, b, t);
        pawn.position.y = Math.sin(t * Math.PI) * 0.42;
        pawn.rotation.y = yaw + turn * ease(t);
        pawn.scale.y = PAWN_SCALE * (1 + Math.sin(t * Math.PI) * 0.12);
      });
      onStep?.(tile);
      if (this.disposed) return;
    }
    this.place(pid, (from + steps * dir + 40) % 40);
  }
  async jump(pid, to, jailed) {
    const pawn = this.pawns.get(pid);
    const a = pawn.position.clone();
    const b = world(pawnSpot(to, 0, 1, jailed));
    this.focus(b);
    await this.tween(900, (t) => {
      pawn.position.lerpVectors(a, b, ease(t));
      pawn.position.y = Math.sin(t * Math.PI) * 3;
      pawn.rotation.y += 0.25;
    });
    this.place(pid, to, jailed);
  }
  coins(pid) {
    const pawn = this.pawns.get(pid);
    if (!pawn) return;
    const geometry = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16);
    for (let k = 0; k < 14; k++) {
      const coin = new THREE.Mesh(geometry, mat('#ffc62e', { metalness: 0.5, roughness: 0.25 }));
      const a = Math.random() * 7; const r = 0.4 + Math.random() * 0.7; const h = 1.2 + Math.random();
      const o = pawn.position.clone();
      this.scene.add(coin);
      this.tween(900 + Math.random() * 300, (t) => {
        coin.position.set(o.x + Math.cos(a) * r * t, 0.3 + Math.sin(t * Math.PI) * h, o.z + Math.sin(a) * r * t);
        coin.rotation.set(t * 12 + k, 0, t * 7);
        coin.scale.setScalar(t > 0.8 ? (1 - t) * 5 + 0.001 : 1);
      }).then(() => this.scene.remove(coin));
    }
  }
  async topple(pid) {
    const pawn = this.pawns.get(pid);
    if (!pawn || pawn.userData.gone) return;
    pawn.userData.gone = true;
    await this.tween(1300, (t) => {
      pawn.rotation.z = Math.min(1, t * 2) ** 2 * (Math.PI / 2);
      pawn.position.y = t < 0.5 ? 0.15 * t : 0.1 - (t - 0.5) * 2;
      pawn.scale.setScalar(t < 0.5 ? PAWN_SCALE : PAWN_SCALE * (2 - t * 2) + 0.001);
    });
    pawn.visible = false;
  }

  // ---------- sincronização com o estado ----------
  sync(state) {
    this.activeId = state.phase === 'over' ? null : state.turn;
    if (this.pawns.size !== state.players.length) {
      for (const p of state.players) {
        const pawn = makePawn(p.pawn, p.color);
        pawn.userData = { tile: p.pos, jailed: p.jail > 0, gone: p.bankrupt };
        pawn.visible = !p.bankrupt;
        this.pawns.set(p.id, pawn);
        this.scene.add(pawn);
      }
      this.setDice(state.dice);
      this.arrange(true);
    }
    for (const p of state.players) {
      const pawn = this.pawns.get(p.id);
      if (!p.bankrupt && (pawn.userData.tile !== p.pos || pawn.userData.jailed !== p.jail > 0)) this.place(p.id, p.pos, p.jail > 0);
    }
    for (const i of PROPERTY_INDEXES) this.syncProperty(i, state.props[i], state.players);
  }
  syncProperty(i, prop, players) {
    const key = `${prop.owner}|${prop.level}|${prop.mortgaged}`;
    const before = this.marks.get(i);
    if (before?.key === key) return;
    if (before) this.scene.remove(before.group);
    const g = new THREE.Group();
    const { side, w, h } = tileRect(i);
    const vertical = side === 'left' || side === 'right';
    if (prop.owner !== null) {
      const { color } = players[prop.owner];
      const strip = new THREE.Mesh(new RoundedBoxGeometry(vertical ? 0.13 : 0.94, 0.1, vertical ? 0.94 : 0.13, 2, 0.04), mat(color));
      strip.position.copy(world(pointOn(i, 0.5, 0.045), 0.05));
      strip.castShadow = true;
      g.add(strip);
      if (prop.mortgaged) {
        const veil = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#14213d', transparent: true, opacity: 0.55 }));
        veil.rotation.x = -Math.PI / 2;
        veil.position.copy(world(pointOn(i, 0.5, 0.5), 0.012));
        g.add(veil);
      }
    }
    if (prop.level) {
      const b = makeBuildings(kindOf(i), prop.level);
      b.position.copy(world(pointOn(i, 0.5, 1 - BAND / 2 / CORNER)));
      if (vertical) b.rotation.y = Math.PI / 2;
      g.add(b);
      if (before && prop.level > before.level) this.tween(520, (t) => { const s = t < 0.7 ? (t / 0.7) * 1.25 : 1.25 - ((t - 0.7) / 0.3) * 0.25; b.scale.set(1, Math.max(0.01, s), 1); });
    }
    this.scene.add(g);
    this.marks.set(i, { key, level: prop.level, group: g });
  }

  dispose() {
    this.disposed = true;
    for (const tw of this.tweens) tw.resolve();
    this.tweens.clear();
    this.unbind();
    this.observer.disconnect();
    this.renderer.setAnimationLoop(null);
    this.renderer.dispose();
  }
}
