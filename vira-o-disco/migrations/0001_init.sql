-- Cartas musicais. Os dados vêm de data/cards.json (npm run db:seed:*).
CREATE TABLE cards (
  id          TEXT PRIMARY KEY,
  number      INTEGER NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  artist      TEXT NOT NULL,
  year        INTEGER NOT NULL CHECK (year BETWEEN 1900 AND 2100),
  genre       TEXT NOT NULL,
  spotify_url TEXT NOT NULL UNIQUE,   -- é também o conteúdo do QR Code da carta
  spotify_uri TEXT NOT NULL UNIQUE,
  active      INTEGER NOT NULL DEFAULT 1,
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_cards_active ON cards (active);

-- Histórico das partidas.
CREATE TABLE matches (
  id          TEXT PRIMARY KEY,
  room_code   TEXT NOT NULL,
  team1_name  TEXT NOT NULL,
  team2_name  TEXT NOT NULL,
  started_at  INTEGER NOT NULL,
  ended_at    INTEGER,
  end_reason  TEXT CHECK (end_reason IN ('target','host')),
  winner      INTEGER CHECK (winner IN (0,1,2)),  -- 0 = empate
  team1_cards INTEGER, team2_cards INTEGER,
  team1_coins INTEGER, team2_coins INTEGER
);
CREATE INDEX idx_matches_started ON matches (started_at);

CREATE TABLE match_rounds (
  match_id  TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  round_no  INTEGER NOT NULL,
  team      INTEGER NOT NULL,
  card_id   TEXT NOT NULL,
  correct   INTEGER NOT NULL,
  coin      INTEGER NOT NULL,
  bet       INTEGER NOT NULL,
  outcome   TEXT NOT NULL CHECK (outcome IN ('kept','stolen','discarded')),
  played_at INTEGER NOT NULL,
  PRIMARY KEY (match_id, round_no)
);

-- Cartas mostradas por partida (inclusive as trocadas). Evita repetir cartas nas partidas
-- seguintes do mesmo host. host_id é um identificador anônimo do aparelho.
CREATE TABLE card_plays (
  host_id   TEXT NOT NULL,
  match_id  TEXT NOT NULL,
  card_id   TEXT NOT NULL,
  played_at INTEGER NOT NULL,
  PRIMARY KEY (match_id, card_id)
);
CREATE INDEX idx_card_plays_host ON card_plays (host_id, played_at);
