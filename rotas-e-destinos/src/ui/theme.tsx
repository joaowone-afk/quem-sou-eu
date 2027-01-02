import type { Card, RouteColor } from '../game/types';

export const PLAYER_COLORS = [
  { name: 'Carmim', value: '#c81e3a' }, { name: 'Cobalto', value: '#1f55d0' }, { name: 'Jade', value: '#0b8a5f' },
  { name: 'Violeta', value: '#7d32c4' }, { name: 'Tangerina', value: '#e8730c' }, { name: 'Grafite', value: '#2b2f36' },
];

/** base = cor da carta/rota, dark = sombra, ink = desenho por cima */
export const CARD_STYLE: Record<RouteColor | 'loco', { base: string; dark: string; ink: string }> = {
  red: { base: '#dc3b34', dark: '#a3211f', ink: '#fff' },
  blue: { base: '#2f76d2', dark: '#1c4f9b', ink: '#fff' },
  green: { base: '#3c9a4a', dark: '#256c33', ink: '#fff' },
  yellow: { base: '#f5c81e', dark: '#c0950a', ink: '#40310a' },
  black: { base: '#34383f', dark: '#15181c', ink: '#fff' },
  white: { base: '#fbfbf7', dark: '#c3c9c9', ink: '#31444a' },
  orange: { base: '#f58a25', dark: '#bb5d0c', ink: '#3b1c02' },
  pink: { base: '#ee7fb4', dark: '#bb4a82', ink: '#4a0f2b' },
  gray: { base: '#9aa5a6', dark: '#6a7678', ink: '#1f2b2d' },
  loco: { base: '#0e3b43', dark: '#072228', ink: '#fff' },
};

/** Símbolo próprio de cada cor (caixa 24×24): permite jogar sem distinguir as cores. */
const SYMBOLS: Record<Card, string> = {
  red: 'M12 2 21 12 12 22 3 12Z',
  blue: 'M2 9c3.300-4 6.700-4 10 0s6.700 4 10 0v4c-3.300 4-6.700 4-10 0S5.300 9 2 13ZM2 17c3.300-4 6.700-4 10 0s6.700 4 10 0v3c-3.300 4-6.700 4-10 0s-6.700-4-10 0Z',
  green: 'M4 20C3 9 9 3 21 3c0 12-6 18-14 16l7-9-9 11Z',
  yellow: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10ZM11 1h2v4h-2ZM11 19h2v4h-2ZM1 11h4v2H1ZM19 11h4v2h-4ZM4 5.400 5.400 4l2.800 2.800-1.400 1.400ZM15.800 17.200l1.400-1.400L20 18.600 18.600 20ZM4 18.600l2.800-2.800 1.400 1.400L5.400 20ZM15.800 6.800 18.600 4 20 5.400l-2.800 2.800Z',
  black: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
  white: 'M12 1.500l3.100 6.900 7.500.800-5.600 5 1.600 7.400L12 17.800l-6.600 3.800L7 14.200l-5.600-5 7.500-.800Z',
  orange: 'M12 3 22.500 21h-21Z',
  pink: 'M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 8-10 13Z',
  loco: 'M3 5h8v2h-1v3h6V5h4v5h1v7H3ZM5 7v4h3V7ZM6 18.500a2.500 2.500 0 1 0 .100 0ZM17 18.500a2.500 2.500 0 1 0 .100 0ZM11.500 18.500a2.500 2.500 0 1 0 .100 0Z',
};

export const symbolPath = (c: RouteColor | 'loco') => (c === 'gray' ? null : SYMBOLS[c]);

export function Symbol({ card, size = 14, fill }: { card: Card; size?: number; fill?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d={SYMBOLS[card]} fill={fill ?? CARD_STYLE[card].ink} fillRule="evenodd" />
    </svg>
  );
}

const RAINBOW: Card[] = ['red', 'orange', 'yellow', 'green', 'blue', 'pink'];

/** Frente de uma carta de transporte. */
export function CardFace({ card }: { card: Card }) {
  const st = CARD_STYLE[card];
  return (
    <svg className="card" viewBox="0 0 60 84" aria-hidden>
      <rect width="60" height="84" rx="6" fill="#fff" />
      <rect x="3" y="3" width="54" height="78" rx="4" fill={st.base} />
      {card === 'loco' && RAINBOW.map((c, i) => <rect key={c} x={3 + i * 9} y="3" width="9" height="62" fill={CARD_STYLE[c].base} />)}
      <path d="M3 62c14-9 36-9 54 0v15a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" fill={st.dark} />
      {card === 'loco' ? (
        <>
          <circle cx="30" cy="35" r="23" fill={st.base} stroke="#fff" strokeWidth="2.500" />
          <path d={SYMBOLS.loco} fill="#fff" fillRule="evenodd" transform="translate(11.500 16) scale(1.550)" />
        </>
      ) : <path d={SYMBOLS[card]} fill={st.ink} fillRule="evenodd" transform="translate(16.800 9) scale(1.100)" />}
      {/* vagão */}
      {card !== 'loco' && (
        <g>
          <path d="M9 46c0-4 2-6 6-6h30c4 0 6 2 6 6v17H9Z" fill={st.dark} />
          <path d="M9 46c0-4 2-6 6-6h30c4 0 6 2 6 6v1H9Z" fill="#fff" opacity=".35" />
          <path d="M14 50h8v7h-8ZM26 50h8v7h-8ZM38 50h8v7h-8Z" fill="#fff" opacity=".85" />
        </g>
      )}
      <path d="M5 67h50M5 73h50" stroke="#fff" strokeWidth="1.500" opacity=".45" />
      {card !== 'loco' && [16, 24, 36, 44].map((x) => <circle key={x} cx={x} cy="64" r="3.400" fill="#15181c" stroke="#fff" strokeWidth="1" />)}
    </svg>
  );
}

export function CardBack({ kind = 'train' }: { kind?: 'train' | 'ticket' }) {
  const bg = kind === 'train' ? '#ff5a36' : '#f5c81e';
  const ink = kind === 'train' ? '#fff' : '#0e3b43';
  return (
    <svg className="card" viewBox="0 0 60 84" aria-hidden>
      <rect width="60" height="84" rx="6" fill="#fff" />
      <rect x="3" y="3" width="54" height="78" rx="4" fill={bg} />
      {kind === 'train' ? (
        <>
          <path d="M22 78 28 6M38 78 32 6" stroke={ink} strokeWidth="2.500" />
          {[14, 23, 33, 44, 56, 69].map((y, i) => <path key={y} d={`M${24 - i * 1.800} ${y}h${12 + i * 3.600}`} stroke={ink} strokeWidth={1.800 + i * 0.300} />)}
        </>
      ) : (
        <>
          <path d="M16 62C10 44 46 48 42 27" fill="none" stroke={ink} strokeWidth="3" strokeDasharray="5 4" />
          <circle cx="16" cy="64" r="6" fill={ink} /><circle cx="16" cy="64" r="2.500" fill={bg} />
          <path d="M42 33c-7-8-9-11-9-14a9 9 0 0 1 18 0c0 3-2 6-9 14Z" fill={ink} /><circle cx="42" cy="19" r="3.500" fill={bg} />
        </>
      )}
    </svg>
  );
}

/** Vaguãozinho na cor do jogador. */
export const Wagon = ({ color, size = 30 }: { color: string; size?: number }) => (
  <svg viewBox="0 0 40 24" width={size} height={size * 0.6} aria-hidden>
    <path d="M2 8c0-3 2-5 5-5h26c3 0 5 2 5 5v11H2Z" fill={color} stroke="#fff" strokeWidth="2" />
    <path d="M7 8h6v5H7ZM17 8h6v5h-6ZM27 8h6v5h-6Z" fill="#fff" opacity=".9" />
    <circle cx="10" cy="20" r="3.200" fill="#fff" /><circle cx="30" cy="20" r="3.200" fill="#fff" />
  </svg>
);
