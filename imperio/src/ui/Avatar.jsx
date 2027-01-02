// Retratos originais dos seis personagens, desenhados em SVG.
const INK = '#14213d';

const PEOPLE = {
  estela: {
    skin: '#c98456',
    back: <path d="M12 34c0-16 8-24 20-24s20 8 20 24v14H12z" fill="#5b2a1c" />,
    front: <><path d="M17 27c3-10 9-13 16-12 7 0 12 4 14 12-8-1-13-3-17-7-3 4-7 6-13 7z" fill="#5b2a1c" /><ellipse cx="32" cy="13" rx="19" ry="5" fill="#ffc62e" /><path d="M21 12c1-8 21-8 22 0z" fill="#ffc62e" /><path d="M21 12h22" stroke="#ff4d3d" strokeWidth="3" /><circle cx="17" cy="40" r="2.3" fill="#fff" /><circle cx="47" cy="40" r="2.3" fill="#fff" /></>,
    clothes: '#2f9e5b', lips: '#c2253a',
  },
  tobias: {
    skin: '#f2c29b',
    back: <path d="M15 32c-2-12 6-20 17-20s19 8 17 20z" fill="#d9dde6" />,
    front: <><path d="M17 27c1-9 8-13 15-13s14 4 15 13c-9-6-20-7-30 0z" fill="#d9dde6" /><path d="M20 42c4-4 9-4 12-1 3-3 8-3 12 1-3 4-9 4-12 1-3 3-9 3-12-1z" fill="#d9dde6" /><circle cx="40" cy="32" r="5.6" fill="none" stroke="#ffc62e" strokeWidth="2" /><path d="M45 35l2 13" stroke="#ffc62e" strokeWidth="1.5" /></>,
    clothes: '#6b2340', tie: '#ffc62e', noMouth: true,
  },
  nina: {
    skin: '#8d5533',
    back: <><circle cx="16" cy="24" r="10" fill="#1c1430" /><circle cx="48" cy="24" r="10" fill="#1c1430" /><circle cx="32" cy="18" r="13" fill="#1c1430" /></>,
    front: <><path d="M17 28c3-9 9-12 15-12s12 3 15 12c-9-5-21-5-30 0z" fill="#1c1430" /><rect x="18" y="28" width="12" height="9" rx="3.5" fill="#9be7ff" fillOpacity=".55" stroke={INK} strokeWidth="2" /><rect x="34" y="28" width="12" height="9" rx="3.5" fill="#9be7ff" fillOpacity=".55" stroke={INK} strokeWidth="2" /><path d="M30 31h4" stroke={INK} strokeWidth="2" /></>,
    clothes: '#00a9c7', lips: '#7a2b2b',
  },
  onofre: {
    skin: '#a8683f',
    back: null,
    front: <><path d="M15 27c0-11 8-17 17-17s17 6 17 17z" fill="#ffb800" /><rect x="11" y="25" width="42" height="4.5" rx="2.2" fill="#e59400" /><path d="M29 10h6v15h-6z" fill="#ffd34d" /><path d="M22 41c5-4 15-4 20 0-2 3-6 2-10 2s-8 1-10-2z" fill="#3a2416" /></>,
    clothes: '#ff7a2f', noMouth: true,
  },
  coral: {
    skin: '#f6d0b1',
    back: <path d="M13 50c-4-22 3-40 19-40s23 18 19 40z" fill="#f2553d" />,
    front: <><path d="M17 29c0-10 7-15 17-15 8 0 13 6 13 15-5-2-9-6-11-10-4 6-11 9-19 10z" fill="#f2553d" /><path d="M17 31c0-2 13-2 14 0 1 8-13 9-14 0zM33 31c1-2 14-2 14 0-1 9-15 8-14 0z" fill={INK} /><path d="M30 31h4" stroke={INK} strokeWidth="2" /><path d="M23 52c5 4 13 4 18 0" stroke="#fff" strokeWidth="3" strokeDasharray=".1 4" strokeLinecap="round" fill="none" /></>,
    clothes: '#e8468f', lips: '#d11f3a',
  },
  falcao: {
    skin: '#e2aa7c',
    back: null,
    front: <><path d="M16 29c-2-13 6-19 17-19 10 0 17 7 15 19-2-5-4-8-6-9-7 2-15 2-21 0-2 2-4 5-5 9z" fill={INK} /><path d="M20 28l9 2M44 28l-9 2" stroke={INK} strokeWidth="2.6" strokeLinecap="round" /><path d="M19 37c0 10 6 14 13 14s13-4 13-14c-2 4-5 5-8 4h-10c-3 1-6 0-8-4z" fill={INK} fillOpacity=".8" /></>,
    clothes: '#27324f', tie: '#ff4d3d', lips: '#e2aa7c',
  },
};

export function Avatar({ character, color, size = 48 }) {
  const p = PEOPLE[character] || PEOPLE.estela;
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" style={{ background: color }}>
      {p.back}
      <path d="M10 66c0-11 9-16 22-16s22 5 22 16z" fill={p.clothes} />
      <rect x="27" y="42" width="10" height="11" fill={p.skin} />
      {p.tie && <path d="M24 51l8 5 8-5 2 13H22z" fill="#fff" />}
      {p.tie && <path d="M30 54h4l2 10h-8z" fill={p.tie} />}
      <circle cx="16.5" cy="34" r="3.5" fill={p.skin} /><circle cx="47.5" cy="34" r="3.5" fill={p.skin} />
      <rect x="17" y="15" width="30" height="33" rx="14" fill={p.skin} />
      <circle cx="25.5" cy="33" r="2.1" fill={INK} /><circle cx="38.5" cy="33" r="2.1" fill={INK} />
      {!p.noMouth && <path d="M27 42.5c3 2.5 7 2.5 10 0" stroke={p.lips} strokeWidth="2.4" fill="none" strokeLinecap="round" />}
      {p.front}
    </svg>
  );
}
