// Personagens originais. Nenhum pode ter a mesma aparência de outro (conferido em test/game.test.ts).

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
