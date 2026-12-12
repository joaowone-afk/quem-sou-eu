import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import type { CategoryInfo, Character } from '../../shared/protocol.js';

interface RawCategory {
  id: string;
  name: string;
  emoji?: string;
  items: string[];
}

const here = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_FILE = path.resolve(here, '../data/characters.json');

export class CharacterBank {
  readonly categories: CategoryInfo[];
  private byCategory = new Map<string, Character[]>();

  constructor(file = process.env.CHARACTERS_FILE || DEFAULT_FILE) {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { categories: RawCategory[] };
    const seen = new Set<string>();
    this.categories = [];
    for (const c of raw.categories) {
      const list: Character[] = [];
      for (const rawName of c.items) {
        const name = rawName.trim();
        const key = normalize(name);
        if (!name || seen.has(key)) {
          console.warn(`[personagens] ignorando duplicado/vazio: "${rawName}" (${c.id})`);
          continue;
        }
        seen.add(key);
        list.push({ name, category: c.id });
      }
      this.byCategory.set(c.id, list);
      this.categories.push({ id: c.id, name: c.name, emoji: c.emoji ?? '⭐', count: list.length });
    }
  }

  get total(): number {
    return this.categories.reduce((s, c) => s + c.count, 0);
  }

  isValidCategory(id: string): boolean {
    return this.byCategory.has(id);
  }

  poolSize(categoryIds: string[]): number {
    return categoryIds.reduce((s, id) => s + (this.byCategory.get(id)?.length ?? 0), 0);
  }

  /**
   * Sorteia `n` personagens únicos das categorias escolhidas.
   * Evita, quando possível, os nomes em `avoid` (usados em partidas anteriores da sala).
   */
  draw(n: number, categoryIds: string[], avoid: Set<string> = new Set()): Character[] {
    const pool = categoryIds.flatMap((id) => this.byCategory.get(id) ?? []);
    if (pool.length < n) throw new Error('POOL_TOO_SMALL');
    const fresh = shuffle(pool.filter((c) => !avoid.has(c.name)));
    const used = shuffle(pool.filter((c) => avoid.has(c.name)));
    return [...fresh, ...used].slice(0, n);
  }
}

export function shuffle<T>(arr: T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}
