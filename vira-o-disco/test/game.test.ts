import { describe, expect, it } from 'vitest';
import { apply, createState, join, needsCard, roleOf, slotIsCorrect, trackId, viewFor, type State } from '../src/worker/game';
import { artistMatches, songMatches } from '../src/worker/match-text';
import { BET_WINDOW_MS, FLIP_MS, LISTEN_MS, SPOTIFY_LOAD_MS, type Action, type Card, type Role } from '../src/shared/types';

const LISTEN_TOTAL = FLIP_MS + SPOTIFY_LOAD_MS + LISTEN_MS;
const ALL = new Set<Role>(['host', 'team1', 'team2']);

class Sim {
  s: State = createState('ABCDEF', 'H', 0);
  now = 1000;
  seq = 0;
  constructor(dj = false) {
    join(this.s, 'team1', '  Os   Azuis ', 'T1');
    join(this.s, 'team2', '', 'T2');
    if (dj) join(this.s, 'dj', undefined, 'D');
    this.do('host', { a: 'start' });
  }
  card(year: number): Card {
    const id = String(++this.seq).padStart(22, 'x');
    return { id: `c${this.seq}`, number: this.seq, title: `Titulo ${this.seq}`, artist: `Artista ${this.seq}`, year, genre: 'MPB', spotifyUrl: `https://open.spotify.com/track/${id}`, spotifyUri: `spotify:track:${id}` };
  }
  do(role: Role, act: Action, year = 2000) {
    return apply(this.s, role, act, { now: this.now, card: needsCard(act) ? this.card(year) : undefined, newId: () => 'm1' });
  }
  toPlace(year: number) {
    this.do('host', { a: 'round' }, year);
    const team = `team${this.s.round!.team}` as Role;
    this.do(this.s.djToken ? 'dj' : team, { a: 'scan', text: this.s.round!.card.spotifyUrl });
    this.now += LISTEN_TOTAL;
    this.do(team, { a: 'listenDone' });
    return team;
  }
  play(year: number, slot: number, o: { bet?: boolean; ok?: boolean } = {}) {
    const team = this.toPlace(year);
    if (o.ok) this.do(team, { a: 'answer', song: 'a', artist: 'b' });
    this.do(team, { a: 'slot', slot });
    if (o.bet) this.do(team === 'team1' ? 'team2' : 'team1', { a: 'bet' });
    this.now += BET_WINDOW_MS;
    this.do(team, { a: 'confirm' });
    return this.do('host', { a: 'reveal', songOk: !!o.ok, artistOk: !!o.ok });
  }
  years(t: 1 | 2) { return this.s.teams[t].timeline.map((c) => c.year); }
  view(r: Role) { return viewFor(this.s, r, ALL, this.now); }
}

describe('posição cronológica', () => {
  const tl = [{ year: 1980 }, { year: 1990 }, { year: 2000 }];
  it('segue o exemplo das regras (1995)', () => {
    expect([0, 1, 2, 3].map((i) => slotIsCorrect(tl, i, 1995))).toEqual([false, false, true, false]);
  });
  it('anos iguais valem dos dois lados', () => {
    expect([0, 1, 2, 3].map((i) => slotIsCorrect(tl, i, 1990))).toEqual([false, true, true, false]);
  });
  it('linha vazia aceita qualquer ano', () => expect(slotIsCorrect([], 0, 1950)).toBe(true));
});

describe('sala', () => {
  it('não aceita dois celulares no mesmo time', () => {
    const s = createState('A', 'H', 0);
    join(s, 'team1', 'x', 'a');
    expect(() => join(s, 'team1', 'y', 'b')).toThrow(/ocupado/);
    expect(() => apply(s, 'host', { a: 'start' }, { now: 0 })).toThrow(/dois times/);
  });
  it('identifica a sessão só pelo token', () => {
    const g = new Sim();
    expect(roleOf(g.s, 'H')).toBe('host');
    expect(roleOf(g.s, 'T2')).toBe('team2');
    expect(roleOf(g.s, 'zzz')).toBeNull();
    expect(roleOf(g.s, null)).toBeNull();
    expect(g.s.teams[1].name).toBe('Os Azuis');
  });
  it('liberar a vaga invalida o token e mantém cartas e moedas', () => {
    const g = new Sim();
    g.play(1990, 0, { ok: true });
    g.do('host', { a: 'free', role: 'team1' });
    expect(roleOf(g.s, 'T1')).toBeNull();
    join(g.s, 'team1', undefined, 'N');
    expect([g.years(1), g.s.teams[1].coins]).toEqual([[1990], 1]);
  });
});

describe('rodada', () => {
  it('acerto guarda, erro descarta e os turnos alternam', () => {
    const g = new Sim();
    g.play(1990, 0); g.play(1970, 0);
    expect(g.s.round!.team).toBe(2);
    g.play(2000, 0); // depois de 1990, mas pôs antes
    expect(g.s.round!.result).toMatchObject({ correct: false, outcome: 'discarded', cardTo: null });
    g.play(1980, 1);
    expect([g.years(1), g.years(2)]).toEqual([[1990], [1970, 1980]]);
  });
  it('só aceita o QR da carta atual, e só do leitor', () => {
    const g = new Sim();
    g.do('host', { a: 'round' });
    const url = g.s.round!.card.spotifyUrl;
    expect(() => g.do('team2', { a: 'scan', text: url })).toThrow(/leitor/);
    expect(() => g.do('team1', { a: 'scan', text: 'https://exemplo.com' })).toThrow(/não é de uma carta/);
    expect(() => g.do('team1', { a: 'scan', text: `https://open.spotify.com/track/${'z'.repeat(22)}` })).toThrow(/não é a carta/);
    g.do('team1', { a: 'scan', text: url + '?si=1' });
    expect(g.s.phase).toBe('listen');
  });
  it('os 10 s são do servidor e a pausa congela o tempo', () => {
    const g = new Sim();
    g.do('host', { a: 'round' });
    g.do('host', { a: 'skipScan' });
    g.now += 5000;
    expect(() => g.do('team1', { a: 'listenDone' })).toThrow(/tocando/);
    g.do('host', { a: 'pause' });
    expect(() => g.do('host', { a: 'swapCard' })).toThrow(/pausada/);
    g.now += 60_000;
    g.do('host', { a: 'resume' });
    expect(() => g.do('team1', { a: 'listenDone' })).toThrow(/tocando/);
    g.now += LISTEN_TOTAL;
    g.do('team1', { a: 'listenDone' });
    expect(g.s.phase).toBe('place');
  });
  it('com DJ, só ele escaneia', () => {
    const g = new Sim(true);
    g.do('host', { a: 'round' });
    expect(() => g.do('team1', { a: 'scan', text: g.s.round!.card.spotifyUrl })).toThrow(/leitor/);
    g.do('dj', { a: 'scan', text: g.s.round!.card.spotifyUrl });
    expect(g.view('team1').round!.track).toBeNull();
    expect(g.view('dj').round!.track).not.toBeNull();
  });
  it('repete a música no máximo 2 vezes', () => {
    const g = new Sim();
    g.do('host', { a: 'round' }); g.do('host', { a: 'skipScan' });
    g.do('team1', { a: 'replay' }); g.do('team1', { a: 'replay' });
    expect(() => g.do('team1', { a: 'replay' })).toThrow(/Limite/);
  });
});

describe('moedas e apostas', () => {
  it('moeda exige música E artista certos, e resposta enviada', () => {
    const g = new Sim();
    const judge = (songOk: boolean, artistOk: boolean, answer: boolean) => {
      const t = g.toPlace(2000);
      if (answer) g.do(t, { a: 'answer', song: 'x', artist: 'y' });
      g.do(t, { a: 'slot', slot: 0 }); g.now += BET_WINDOW_MS; g.do(t, { a: 'confirm' });
      g.do('host', { a: 'reveal', songOk, artistOk });
      return g.s.round!.result!.coin;
    };
    expect([judge(true, false, true), judge(false, true, true), judge(true, true, false), judge(true, true, true)]).toEqual([false, false, false, true]);
  });
  const ready = () => {
    const g = new Sim();
    g.play(1990, 0, { ok: true }); g.play(1990, 0, { ok: true });
    return g;
  };
  it('roubo: aposta certa leva a carta na posição correta e gasta a moeda', () => {
    const g = ready();
    g.play(1970, 1, { bet: true });
    expect(g.s.round!.result).toMatchObject({ outcome: 'stolen', cardTo: 2 });
    expect([g.years(1), g.years(2), g.s.teams[2].coins]).toEqual([[1990], [1970, 1990], 0]);
  });
  it('aposta perdida gasta a moeda e a carta fica com quem acertou', () => {
    const g = ready();
    g.play(2005, 1, { bet: true });
    expect([g.years(1), g.years(2), g.s.teams[2].coins]).toEqual([[1990, 2005], [1990], 0]);
  });
  it('bloqueia aposta sem moeda, repetida, do próprio time, na 1ª carta e depois de confirmar', () => {
    const g = new Sim();
    g.toPlace(1990);
    expect(() => g.do('team2', { a: 'bet' })).toThrow(/moeda/);
    g.s.teams[2].coins = 2;
    expect(() => g.do('team2', { a: 'bet' })).toThrow(/primeira carta/);
    g.do('team1', { a: 'slot', slot: 0 }); g.do('team1', { a: 'confirm' });
    g.do('host', { a: 'reveal', songOk: false, artistOk: false });
    g.play(1990, 0);
    g.toPlace(1995);
    expect(() => g.do('team1', { a: 'bet' })).toThrow(/adversário/);
    g.do('team2', { a: 'bet' });
    expect(() => g.do('team2', { a: 'bet' })).toThrow(/já tem/);
    g.do('team1', { a: 'slot', slot: 0 }); g.now += BET_WINDOW_MS; g.do('team1', { a: 'confirm' });
    g.s.round!.bet = false;
    expect(() => g.do('team2', { a: 'bet' })).toThrow();
  });
  it('dá tempo de apostar após cada mudança de posição', () => {
    const g = ready();
    g.toPlace(2005);
    g.do('team1', { a: 'slot', slot: 0 }); g.now += BET_WINDOW_MS;
    g.do('team1', { a: 'slot', slot: 1 });
    expect(() => g.do('team1', { a: 'confirm' })).toThrow(/apostar/);
  });
  it('trocar a carta devolve a aposta e mantém a vez', () => {
    const g = ready();
    g.toPlace(2005); g.do('team2', { a: 'bet' });
    g.do('host', { a: 'swapCard' });
    expect(g.s.round).toMatchObject({ bet: false, team: 1, n: 3 });
    expect(g.s.teams[2].coins).toBe(1);
  });
});

describe('sigilo', () => {
  it('nenhum time recebe a carta antes da revelação', () => {
    const g = new Sim();
    g.play(1990, 0, { ok: true }); g.play(1990, 0, { ok: true });
    const leak = (r: Role) => {
      const c = g.s.round!.card; const j = JSON.stringify(g.view(r));
      return [c.title, c.artist, c.id].some((x) => j.includes(`"${x}"`)) || (g.view(r).round!.track !== null);
    };
    g.do('host', { a: 'round' }, 1777);
    expect([leak('team1'), leak('team2'), leak('host')]).toEqual([false, false, true]);
    g.do('host', { a: 'skipScan' });
    expect(leak('team2')).toBe(false);
    expect(g.view('team1').round!.card).toBeNull();
    g.now += LISTEN_TOTAL; g.do('team1', { a: 'listenDone' });
    g.do('team1', { a: 'answer', song: 'palpite', artist: 'secreto' });
    expect(JSON.stringify(g.view('team2'))).not.toContain('palpite');
    g.do('team2', { a: 'bet' });
    expect([g.view('team1').round!.bet, g.view('team2').round!.bet, g.view('host').round!.bet]).toEqual([null, true, true]);
    g.do('team1', { a: 'slot', slot: 0 }); g.now += BET_WINDOW_MS; g.do('team1', { a: 'confirm' });
    expect([leak('team1'), leak('team2')]).toEqual([false, false]);
    expect(JSON.stringify(g.view('team1'))).not.toMatch(/1777|suggest":\{/);
    g.do('host', { a: 'reveal', songOk: false, artistOk: false });
    expect(g.view('team1').round!.card!.year).toBe(1777);
  });
  it('times não têm ações de host e os tokens nunca saem', () => {
    const g = new Sim();
    for (const a of ['round', 'pause', 'end', 'swapCard', 'skipScan'] as const) expect(() => g.do('team1', { a })).toThrow(/host/);
    expect(() => g.do('team1', { a: 'reveal', songOk: true, artistOk: true })).toThrow(/host/);
    expect(JSON.stringify(g.view('host'))).not.toMatch(/"T1"|"T2"|"H"/);
  });
});

describe('fim de jogo', () => {
  it('10 cartas vencem, inclusive com carta roubada', () => {
    const g = new Sim();
    for (let i = 0; i < 9; i++) { g.play(1990, 0, { ok: i === 0 }); g.play(1990, 0, { ok: i === 0 }); }
    expect(g.s.winner).toBeNull();
    const fx = g.play(1970, 9, { bet: true });
    expect(fx.map((f) => f.e)).toEqual(['roundDone', 'matchEnded']);
    expect(g.s.usedIds.length).toBe(19);
    expect([g.s.winner, g.s.endReason, g.years(2).length]).toEqual([2, 'target', 10]);
    g.do('host', { a: 'round' });
    expect(g.s.phase).toBe('ended');
    g.do('host', { a: 'rematch' });
    expect([g.s.phase, g.s.starter, g.years(2).length, g.s.usedIds.length]).toEqual(['lobby', 2, 0, 0]);
  });
  it('encerramento manual: mais cartas vence; igualdade é empate, mesmo com moedas', () => {
    const a = new Sim(); a.play(1990, 0, { ok: true }); a.do('host', { a: 'end' });
    expect(a.s.winner).toBe(1);
    const b = new Sim(); b.play(1990, 0, { ok: true }); b.play(1990, 0); b.do('host', { a: 'end' });
    expect(b.s.winner).toBe(0);
  });
});

describe('textos', () => {
  it('tolera acentos, artigos e pequenos erros', () => {
    expect(songMatches('evidencias', 'Evidências')).toBe(true);
    expect(songMatches('Sweet dreams', 'Sweet Dreams (Are Made of This)')).toBe(true);
    expect(songMatches('bilie jean', 'Billie Jean')).toBe(true);
    expect(songMatches('thriller', 'Billie Jean')).toBe(false);
    expect(artistMatches('beatles', 'The Beatles')).toBe(true);
    expect(artistMatches('chitãozinho e xororo', 'Chitãozinho & Xororó')).toBe(true);
    expect(artistMatches('queen', 'Queen & David Bowie')).toBe(true);
    expect(artistMatches('', 'Queen')).toBe(false);
  });
  it('extrai o id só de links oficiais', () => {
    const id = '5ChkMS8OtdzJeqyybCc9R5';
    for (const t of [`https://open.spotify.com/track/${id}`, `https://open.spotify.com/intl-pt/track/${id}?si=a`, `spotify:track:${id}`]) expect(trackId(t)).toBe(id);
    expect(trackId(`https://evil.com/track/${id}`)).toBeNull();
    expect(trackId(`https://open.spotify.com.evil.com/track/${id}`)).toBeNull();
  });
});
