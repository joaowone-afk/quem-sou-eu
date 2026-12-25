/** Comparação tolerante de títulos/artistas. É só uma SUGESTÃO: quem valida é o host. */
export function normalize(s: string): string {
  return s
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[([].*?[)\]]/g, ' ')
    .replace(/\b(feat|ft|part)\b.*$/, ' ')
    .replace(/&/g, ' e ')
    .replace(/['’`.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim().replace(/^(the|a|o|os|as) (?=\S)/, '');
}

function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function close(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return distance(a, b) <= Math.floor(Math.max(a.length, b.length) * 0.2);
}

export const songMatches = (guess: string, title: string) => close(normalize(guess), normalize(title));

/** Aceita qualquer um dos artistas creditados ("Queen & David Bowie" → "Queen"). */
export function artistMatches(guess: string, artist: string): boolean {
  const g = normalize(guess);
  if (close(g, normalize(artist))) return true;
  return artist.split(/\s*(?:,|&|\be\b|\bfeat\.?|\bpart\.?|\bx\b)\s*/i).some((p) => p.length > 1 && close(g, normalize(p)));
}
