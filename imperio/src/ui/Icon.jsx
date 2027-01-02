import * as lucide from 'lucide';

export function Icon({ name, size = 20, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {lucide[name].map(([Tag, attrs], i) => <Tag key={i} {...attrs} />)}
    </svg>
  );
}
