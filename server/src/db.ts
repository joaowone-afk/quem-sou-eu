import pg from 'pg';
import type { ResultRow } from '../../shared/protocol.js';

/**
 * Persistência opcional (PostgreSQL / Supabase).
 * As salas vivem em memória no servidor (tempo real); aqui guardamos o histórico das partidas
 * terminadas quando DATABASE_URL estiver definido.
 */
let pool: pg.Pool | null = null;

export async function initDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.log('[db] DATABASE_URL não definido — histórico de partidas desativado.');
    return;
  }
  pool = new pg.Pool({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
    max: 3,
  });
  await pool.query(`
    create table if not exists matches (
      id bigserial primary key,
      room_code text not null,
      match_number int not null,
      finished_at timestamptz not null default now(),
      players int not null,
      results jsonb not null
    )`);
  console.log('[db] conectado; histórico de partidas ativo.');
}

export async function saveMatch(roomCode: string, matchNumber: number, results: ResultRow[]) {
  if (!pool) return;
  try {
    await pool.query('insert into matches (room_code, match_number, players, results) values ($1,$2,$3,$4)', [
      roomCode,
      matchNumber,
      results.length,
      JSON.stringify(results),
    ]);
  } catch (e) {
    console.error('[db] falha ao salvar partida:', (e as Error).message);
  }
}
