-- GroupLore: bring the hosted Supabase project up to the current app schema.
--
-- Why this file exists: the hosted database predates the newer migrations. Its
-- game_sessions_game_type_check rejects every game added since, and the recap /
-- progression / lore / moderation tables are missing, so starting one of the new
-- games fails with a 500 (23514 constraint violation).
--
-- How to run it: Supabase Dashboard -> SQL Editor -> New query -> paste this whole
-- file -> Run. It is idempotent, so re-running it is safe.
--
-- What it does:
--   1. Replaces game_sessions_game_type_check with the full current game list
--      (same list as supabase/schema.sql).
--   2. Creates the tables the server writes to but which do not exist yet:
--      session_recaps, player_game_ratings, player_rivalries, group_achievements,
--      lore_packs, moderation_reports.
--   3. Leaves them service-role only (RLS on, no anon/authenticated grants), the
--      same way the rest of the server-owned tables are set up.

BEGIN;

-- 1. Game types -------------------------------------------------------------

ALTER TABLE public.game_sessions
  DROP CONSTRAINT IF EXISTS game_sessions_game_type_check;

ALTER TABLE public.game_sessions
  ADD CONSTRAINT game_sessions_game_type_check
  CHECK (game_type IN (
    'overrated-underrated',
    'guess-impostor',
    'five-second',
    'best-friend-test',
    'most-likely-to',
    'liars-bar',
    'cheat',
    'skull-duel',
    'blackjack-showdown',
    'higher-or-lower',
    'avoid-the-answer',
    'hive-mind',
    'odd-one-out',
    'bluff',
    'lie-detector',
    'grid-duel',
    'hidden-grid',
    'hot-takes',
    'would-you-rather',
    'caption-this',
    'wavelength',
    'category-rush',
    'roast-battle',
    'acronym-wars',
    'pitch-perfect',
    'mad-libs',
    'two-truths',
    'fact-or-fiction',
    'fill-the-blank',
    'connections',
    'survey-says',
    'scattergories',
    'pattern-memory',
    'reaction-duel',
    'story-chain',
    'password',
    'boggle-rush',
    'buzzer-trivia',
    'liars-dice',
    'blur-guess',
    'codenames',
    'codenames-duet',
    'blind-sketch',
    'duel-bracket',
    'chameleon',
    'spyfall',
    'closest-wins',
    'timeline',
    'rank-it',
    'speed-trivia',
    'flag-rush',
    'emoji-decode',
    'just-one',
    'split-or-steal',
    'auction-bluff',
    'bomb-party',
    'word-chain',
    'type-race',
    'wordle-race',
    'hot-potato',
    'the-mind',
    'draw-guess',
    'draw-telephone',
    'bad-artist',
    'werewolf',
    'resistance',
    'undercover',
    'impostor-artist',
    'impostor-dance'
  ));

-- 2. Recaps, progression, rivalry and lore packs ---------------------------

CREATE TABLE IF NOT EXISTS public.session_recaps (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE CASCADE,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  game_type TEXT NOT NULL,
  mode TEXT,
  winner_name TEXT,
  winner_names TEXT[] DEFAULT '{}',
  highlights JSONB DEFAULT '[]',
  scores JSONB DEFAULT '[]',
  share_id TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_session_recaps_group
  ON public.session_recaps(group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_session_recaps_session
  ON public.session_recaps(session_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.player_game_ratings (
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  game_type TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 1000,
  games_played INTEGER NOT NULL DEFAULT 0,
  wins INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (group_id, user_id, game_type)
);

CREATE TABLE IF NOT EXISTS public.player_rivalries (
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_a UUID NOT NULL,
  user_b UUID NOT NULL,
  games INTEGER NOT NULL DEFAULT 0,
  a_wins INTEGER NOT NULL DEFAULT 0,
  b_wins INTEGER NOT NULL DEFAULT 0,
  draws INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (group_id, user_a, user_b)
);

CREATE TABLE IF NOT EXISTS public.group_achievements (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  earned_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (group_id, user_id, key)
);

CREATE INDEX IF NOT EXISTS idx_group_achievements_group
  ON public.group_achievements(group_id, earned_at DESC);

CREATE TABLE IF NOT EXISTS public.lore_packs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  group_id UUID REFERENCES public.groups(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'approved', 'archived')),
  version INTEGER NOT NULL DEFAULT 1,
  prompts JSONB NOT NULL DEFAULT '[]',
  answers JSONB NOT NULL DEFAULT '[]',
  created_by UUID,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_lore_packs_group
  ON public.lore_packs(group_id, created_at DESC);

-- 3. Moderation reports -----------------------------------------------------

CREATE TABLE IF NOT EXISTS public.moderation_reports (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  session_id UUID REFERENCES public.game_sessions(id) ON DELETE SET NULL,
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  reporter_user_id UUID,
  target_user_id UUID,
  reporter_name TEXT NOT NULL,
  target_name TEXT NOT NULL,
  reason TEXT NOT NULL CHECK (reason IN ('harassment', 'hate', 'sexual', 'spam', 'other')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_moderation_reports_session
  ON public.moderation_reports(session_id);
CREATE INDEX IF NOT EXISTS idx_moderation_reports_created
  ON public.moderation_reports(created_at DESC);

-- 4. Service-role only -----------------------------------------------------

ALTER TABLE public.session_recaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_game_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_rivalries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lore_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.moderation_reports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.session_recaps, public.player_game_ratings,
  public.player_rivalries, public.group_achievements, public.lore_packs,
  public.moderation_reports FROM anon, authenticated;

COMMIT;

-- Verification (optional, run separately):
--   SELECT pg_get_constraintdef(oid) FROM pg_constraint
--    WHERE conname = 'game_sessions_game_type_check';
--   SELECT table_name FROM information_schema.tables
--    WHERE table_schema = 'public'
--      AND table_name IN ('session_recaps', 'player_game_ratings',
--        'player_rivalries', 'group_achievements', 'lore_packs',
--        'moderation_reports');
