import type { Difficulty, NarratorMode, Style, StyleChoice } from '../../engine/types';

export const AVATARS: { id: string; name: string }[] = [
  ['raposa', 'Raposa'], ['coruja', 'Coruja'], ['gato', 'Gato'], ['coelho', 'Coelho'], ['polvo', 'Polvo'], ['astronauta', 'Astronauta'],
  ['dragao', 'Dragão'], ['pinguim', 'Pinguim'], ['robo', 'Robô'], ['fantasma', 'Fantasma'], ['sapo', 'Sapo'], ['leao', 'Leão'],
].map(([id, name]) => ({ id, name }));

export const COLORS = [
  { value: '#e5483d', name: 'Vermelho' }, { value: '#2f7fd6', name: 'Azul' }, { value: '#f2b134', name: 'Amarelo' }, { value: '#3a9d5d', name: 'Verde' },
  { value: '#8b55c9', name: 'Roxo' }, { value: '#f07f2e', name: 'Laranja' }, { value: '#e66aa5', name: 'Rosa' }, { value: '#1f2a33', name: 'Preto' },
];

export const cardSrc = (id: string) => `./cards/${id}.webp`;
export const avatarSrc = (id: string) => `./art/avatar-${id}.webp`;

export const MODES: { value: NarratorMode; name: string; text: string }[] = [
  { value: 'human', name: 'Narrador humano', text: 'A cada rodada, um jogador diferente cria a pista.' },
  { value: 'ai', name: 'Narrador IA', text: 'A IA observa as ilustrações e cria todas as pistas. Todos jogam e votam.' },
  { value: 'alternate', name: 'Alternar', text: 'Uma rodada com um jogador, outra com a IA.' },
  { value: 'custom', name: 'Escolher rodadas', text: 'Você marca em quais rodadas a IA narra.' },
];
export const DIFFICULTIES: { value: Difficulty; name: string }[] = [{ value: 'facil', name: 'Fácil' }, { value: 'medio', name: 'Médio' }, { value: 'dificil', name: 'Difícil' }];
export const STYLE_NAMES: Record<Style, string> = { enigmatico: 'Enigmático', poetico: 'Poético', engracado: 'Engraçado', cultural: 'Cultural', emocional: 'Emocional', desafiador: 'Desafiador' };
export const STYLE_CHOICES = [{ value: 'variado', name: 'Variado' }, ...Object.entries(STYLE_NAMES).map(([value, name]) => ({ value, name }))] as { value: StyleChoice; name: string }[];
