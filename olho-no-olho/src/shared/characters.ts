// Personagens originais. Cada um precisa ter um conjunto de respostas diferente
// dos demais (conferido em test/game.test.ts).

export type HairColor = 'preto' | 'castanho' | 'loiro' | 'ruivo' | 'branco';
export type HairStyle = 'curto' | 'longo' | 'cacheado' | 'careca';

export type Trait =
  | 'oculos' | 'chapeu' | 'brincos' | 'barba' | 'bigode' | 'sardas'
  | 'dentes' | 'olhosAzuis' | 'narigao' | 'gravata';

export interface Character {
  id: number;
  name: string;
  woman: boolean;
  skin: 0 | 1 | 2 | 3;
  hair: HairColor;
  style: HairStyle;
  traits: Trait[];
}

type Row = [string, 'm' | 'h', Character['skin'], HairColor, HairStyle, Trait[]];

const ROWS: Row[] = [
  ['Bia', 'm', 1, 'castanho', 'longo', ['oculos', 'dentes']],
  ['Caio', 'h', 0, 'loiro', 'curto', ['sardas', 'dentes', 'olhosAzuis']],
  ['Dandara', 'm', 3, 'preto', 'cacheado', ['brincos', 'dentes']],
  ['Enzo', 'h', 2, 'preto', 'curto', ['chapeu', 'dentes']],
  ['Flora', 'm', 0, 'ruivo', 'longo', ['sardas', 'chapeu', 'olhosAzuis']],
  ['Gael', 'h', 1, 'ruivo', 'cacheado', ['oculos', 'barba', 'bigode']],
  ['Heitor', 'h', 0, 'branco', 'careca', ['bigode', 'oculos', 'gravata']],
  ['Iara', 'm', 2, 'preto', 'longo', ['brincos', 'narigao']],
  ['Jonas', 'h', 3, 'preto', 'careca', ['barba', 'brincos', 'dentes']],
  ['Kátia', 'm', 0, 'loiro', 'cacheado', ['oculos', 'brincos', 'olhosAzuis']],
  ['Lia', 'm', 1, 'preto', 'curto', ['sardas', 'gravata']],
  ['Murilo', 'h', 1, 'castanho', 'curto', ['bigode', 'narigao']],
  ['Nina', 'm', 3, 'castanho', 'cacheado', ['chapeu', 'brincos']],
  ['Otávio', 'h', 0, 'branco', 'curto', ['barba', 'bigode', 'chapeu', 'olhosAzuis']],
  ['Pietra', 'm', 1, 'loiro', 'curto', ['chapeu', 'oculos']],
  ['Raul', 'h', 2, 'castanho', 'careca', ['oculos', 'narigao', 'dentes']],
  ['Sofia', 'm', 0, 'castanho', 'curto', ['dentes', 'brincos', 'olhosAzuis']],
  ['Téo', 'h', 1, 'loiro', 'cacheado', ['gravata', 'dentes']],
  ['Úrsula', 'm', 2, 'branco', 'curto', ['oculos', 'brincos', 'narigao']],
  ['Vitor', 'h', 0, 'ruivo', 'curto', ['gravata', 'oculos', 'sardas']],
  ['Wanda', 'm', 0, 'branco', 'longo', ['gravata', 'olhosAzuis', 'dentes']],
  ['Yuri', 'h', 2, 'loiro', 'longo', ['barba', 'narigao']],
  ['Zeca', 'h', 3, 'branco', 'cacheado', ['bigode', 'chapeu', 'dentes']],
  ['Manu', 'm', 2, 'ruivo', 'cacheado', ['sardas', 'dentes', 'narigao']],
];

export const CHARACTERS: Character[] = ROWS.map(([name, g, skin, hair, style, traits], id) => ({
  id, name, woman: g === 'm', skin, hair, style, traits,
}));

export interface Question {
  id: string;
  group: string;
  text: string;
  test: (c: Character) => boolean;
}

const has = (t: Trait) => (c: Character) => c.traits.includes(t);
const color = (h: HairColor) => (c: Character) => c.style !== 'careca' && c.hair === h;

export const QUESTIONS: Question[] = [
  { id: 'mulher', group: 'Pessoa', text: 'É mulher?', test: (c) => c.woman },
  { id: 'careca', group: 'Cabelo', text: 'É careca?', test: (c) => c.style === 'careca' },
  { id: 'longo', group: 'Cabelo', text: 'Tem cabelo comprido?', test: (c) => c.style === 'longo' },
  { id: 'cacheado', group: 'Cabelo', text: 'Tem cabelo cacheado?', test: (c) => c.style === 'cacheado' },
  { id: 'preto', group: 'Cabelo', text: 'Tem cabelo preto?', test: color('preto') },
  { id: 'castanho', group: 'Cabelo', text: 'Tem cabelo castanho?', test: color('castanho') },
  { id: 'loiro', group: 'Cabelo', text: 'Tem cabelo loiro?', test: color('loiro') },
  { id: 'ruivo', group: 'Cabelo', text: 'Tem cabelo ruivo?', test: color('ruivo') },
  { id: 'branco', group: 'Cabelo', text: 'Tem cabelo branco?', test: color('branco') },
  { id: 'azuis', group: 'Rosto', text: 'Tem olhos azuis?', test: has('olhosAzuis') },
  { id: 'narigao', group: 'Rosto', text: 'Tem nariz grande?', test: has('narigao') },
  { id: 'dentes', group: 'Rosto', text: 'Está mostrando os dentes?', test: has('dentes') },
  { id: 'sardas', group: 'Rosto', text: 'Tem sardas?', test: has('sardas') },
  { id: 'barba', group: 'Rosto', text: 'Tem barba?', test: has('barba') },
  { id: 'bigode', group: 'Rosto', text: 'Tem bigode?', test: has('bigode') },
  { id: 'oculos', group: 'Acessórios', text: 'Usa óculos?', test: has('oculos') },
  { id: 'chapeu', group: 'Acessórios', text: 'Usa chapéu?', test: has('chapeu') },
  { id: 'brincos', group: 'Acessórios', text: 'Usa brincos?', test: has('brincos') },
  { id: 'gravata', group: 'Acessórios', text: 'Usa gravata-borboleta?', test: has('gravata') },
];
