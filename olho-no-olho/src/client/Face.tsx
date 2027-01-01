import type { Character, HairColor } from '../shared/characters';

const SKIN = ['#f7d3b5', '#e8b58a', '#b9805a', '#7c4f36'];
const HAIR: Record<HairColor, string> = {
  preto: '#1d1a1c', castanho: '#7a4522', loiro: '#f2c94c', ruivo: '#d9541e', branco: '#eef0f4',
};
const INK = '#2a1d18';

/** Retrato desenhado em SVG a partir das características do personagem. */
export function Face({ c }: { c: Character }) {
  const has = (t: Character['traits'][number]) => c.traits.includes(t);
  const skin = SKIN[c.skin];
  const hair = HAIR[c.hair];
  const line = { stroke: INK, strokeWidth: 1.5 };

  return (
    <svg viewBox="0 0 100 110" role="img" aria-label={c.name}>
      {/* cabelo atrás do rosto */}
      {c.style === 'longo' && <path d="M18 52Q14 12 50 12t32 40l4 44q-14 6-22-2H36q-8 8-22 2z" fill={hair} {...line} />}
      {c.style === 'cacheado' && (
        <g fill={hair} {...line}>
          {[[24, 38], [30, 24], [44, 17], [58, 17], [71, 24], [77, 39], [21, 54], [79, 55], [24, 69], [76, 70]].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="11" />
          ))}
        </g>
      )}

      {/* ombros, orelhas e rosto */}
      <path d="M16 110q4-22 34-22t34 22z" fill={c.woman ? '#c0457a' : '#2f6f9f'} {...line} />
      <g fill={skin} {...line}>
        <circle cx="23" cy="57" r="6" />
        <circle cx="77" cy="57" r="6" />
        <ellipse cx="50" cy="55" rx="27" ry="33" />
      </g>

      {/* franja */}
      {(c.style === 'curto' || c.style === 'longo') && (
        <path d="M23 50Q20 20 50 20t27 30q-6-14-13-18-14 12-34 10-5 2-7 8z" fill={hair} {...line} />
      )}
      {c.style === 'cacheado' && (
        <g fill={hair}>
          {[[34, 29], [43, 25], [52, 24], [61, 26], [68, 31]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="7" />)}
        </g>
      )}
      {c.style === 'careca' && <path d="M36 30q7-6 16-5" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth="3" strokeLinecap="round" />}

      {/* olhos e sobrancelhas */}
      <g>
        {[39, 61].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy="52" rx="5.5" ry="4.5" fill="#fff" {...line} strokeWidth="1" />
            <circle cx={x} cy="52" r="3" fill={has('olhosAzuis') ? '#1e88e5' : '#4e2e1c'} />
            <circle cx={x} cy="52" r="1.2" fill="#000" />
            <path d={`M${x - 6} 44q6-4 12 0`} fill="none" stroke={c.style === 'careca' || c.hair === 'branco' ? '#8d8f96' : hair} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        ))}
      </g>

      {has('narigao')
        ? <path d="M48 52q-1 10-7 16 3 7 11 5 9 1 8-7-2-6-7-14z" fill={skin} {...line} />
        : <path d="M50 58q-2 6-4 7 3 2 6 1" fill="none" {...line} />}

      {has('sardas') && (
        <g fill="#a0522d">
          {[[31, 61], [35, 65], [30, 67], [69, 61], [65, 65], [70, 67]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" />)}
        </g>
      )}

      {has('barba') && <path d="M24 60q2 12 8 12 7-6 18-3 11-3 18 3 6 0 8-12-1 34-26 34T24 60z" fill={hair} {...line} />}

      {has('dentes') ? (
        <g>
          <path d="M38 75q12 14 24 0z" fill="#fff" {...line} />
          <path d="M44 75v5m6-5v6.5m6-6.5v5" stroke={INK} strokeWidth=".8" />
        </g>
      ) : (
        <path d="M41 77q9 6 18 0" fill="none" stroke="#8c2f2a" strokeWidth="3" strokeLinecap="round" />
      )}

      {has('bigode') && <path d="M50 70q-6-4-11 0t-8 0q3 9 11 6 5-1 8-3 3 2 8 3 8 3 11-6-3 4-8 0t-11 0z" fill={hair} {...line} />}

      {has('oculos') && (
        <g fill="#bfe3ff" fillOpacity=".25" stroke="#222" strokeWidth="2.5">
          <circle cx="39" cy="52" r="9" />
          <circle cx="61" cy="52" r="9" />
          <path d="M48 51h4M30 51l-7 2M70 51l7 2" fill="none" />
        </g>
      )}

      {has('brincos') && (
        <g fill="#ffca28" {...line} strokeWidth="1">
          <circle cx="22" cy="68" r="4.5" />
          <circle cx="78" cy="68" r="4.5" />
        </g>
      )}

      {has('chapeu') && (
        <g {...line}>
          <path d="M28 30q0-27 22-27t22 27z" fill="#2e7d5b" />
          <path d="M28 24h44v7H28z" fill="#f4d35e" />
          <ellipse cx="50" cy="31" rx="36" ry="5" fill="#2e7d5b" />
        </g>
      )}

      {has('gravata') && (
        <g fill="#e53935" {...line}>
          <path d="M50 96l-15-8v17zM50 96l15-8v17z" />
          <circle cx="50" cy="96" r="4" />
        </g>
      )}
    </svg>
  );
}
