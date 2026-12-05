import { createRequire } from "node:module";
import { normalizeWord } from "../engine/primitives/normalize.js";
import { shuffle } from "../utils/helpers.js";
import { configFor, failure } from "./shared.js";

const require = createRequire(import.meta.url);
const WORDS = [
  ...new Set(
    require("../data/prompts/codenames.json").map((entry) =>
      String(entry.text || "").toLowerCase(),
    ),
  ),
].filter(Boolean);

const BOARD_SIZE = 25;

const MODES = {
  standard: {
    label: "Standard",
    description: "Fifteen words to find and nine turns to do it",
    targets: 9,
    shared: 3,
    assassins: 3,
    tokens: 9,
    clueMs: 75_000,
    guessMs: 75_000,
    resultMs: 5_000,
  },
  tight: {
    label: "Tight",
    description: "The same board, only seven turns between you",
    targets: 9,
    shared: 3,
    assassins: 3,
    tokens: 7,
    clueMs: 60_000,
    guessMs: 60_000,
    resultMs: 5_000,
  },
};

function cards() {
  return shuffle(WORDS)
    .slice(0, BOARD_SIZE)
    .map((word, index) => ({ index, word, revealed: false, color: null }));
}

// Each key has its own nine agents and the two keys share three of them, so
// together the pair must find fifteen words. A shared set would let the
// guesser read every target off their own key and make clues pointless.
function splitTargets(perKey, shared) {
  const indices = shuffle([...Array(BOARD_SIZE).keys()]);
  const common = indices.slice(0, shared);
  const rest = indices.slice(shared);
  const mine = rest.slice(0, perKey - shared);
  const theirs = rest.slice(perKey - shared, perKey * 2 - shared * 2);
  return [[...common, ...mine], [...common, ...theirs]];
}

function pickAssassins(count, excluded) {
  const pool = [...Array(BOARD_SIZE).keys()].filter(
    (index) => !excluded.includes(index),
  );
  return shuffle(pool).slice(0, count);
}

function keyFor(state, playerId) {
  const targets = state.targets[playerId] || [];
  const assassins = state.assassins[playerId] || [];
  return state.board.map((card) => {
    if (targets.includes(card.index)) return "target";
    if (assassins.includes(card.index)) return "assassin";
    return "neutral";
  });
}

function allTargets(state) {
  return [...new Set(state.order.flatMap((playerId) => state.targets[playerId] || []))];
}

function partnerOf(state, playerId) {
  return state.order.find((other) => other !== playerId) || null;
}

function beginTurn(state) {
  state.phase = "clue";
  state.clue = null;
  state.last = null;
  state.reason = null;
  state.endsAt = Date.now() + configFor(MODES, state.modeKey).clueMs;
}

function finish(room, state, won, reason) {
  const points = won ? 300 : state.foundIds.length * 40;
  for (const playerId of state.order) {
    if (room.players.has(playerId)) {
      room.scores[playerId] = Number(room.scores[playerId] || 0) + points;
    }
  }
  state.won = won;
  state.reason = reason;
  state.done = true;
  state.phase = "results";
  state.endsAt = null;
  return "results";
}

function endTurn(room, state, reason, cost) {
  state.tokens = Math.max(0, state.tokens - cost);
  if (state.tokens <= 0) return finish(room, state, false, "out_of_tokens");
  state.phase = "result";
  state.reason = reason;
  state.endsAt = Date.now() + configFor(MODES, state.modeKey).resultMs;
  return undefined;
}

// The clue giver's key decides every reveal, as on the table: a word that is
// an assassin on the guesser's own side is just a bystander on this turn.
function reveal(state, index, clueGiverId) {
  const card = state.board[index];
  const targets = state.targets[clueGiverId] || [];
  const assassins = state.assassins[clueGiverId] || [];
  card.color = targets.includes(index)
    ? "target"
    : assassins.includes(index)
      ? "assassin"
      : "neutral";
  card.revealed = true;
  if (card.color === "target" && !state.foundIds.includes(index)) {
    state.foundIds.push(index);
  }
  state.last = { index, word: card.word, color: card.color };
  return card;
}

function boardView(state) {
  return state.board.map((card) => ({
    index: card.index,
    word: card.word,
    revealed: card.revealed,
    color: card.revealed ? card.color : null,
  }));
}

const codenamesDuet = {
  id: "codenames-duet",
  name: "Codenames: Duet",
  description:
    "Two players, one board and a key only you can see. Find the words before the tokens run out.",
  emoji: "🤝",
  accent: "grape",
  tag: "Strategy",
  minPlayers: 2,
  maxPlayers: 2,
  modes: MODES,

  init(room, mode) {
    const modeKey = Object.hasOwn(MODES, mode) ? mode : "standard";
    room.mode = modeKey;
    const config = MODES[modeKey];
    const order = [...room.players.keys()].slice(0, 2);
    const [firstTargets, secondTargets] = splitTargets(
      config.targets,
      config.shared,
    );
    const firstAssassins = pickAssassins(config.assassins, firstTargets);
    const secondAssassins = pickAssassins(config.assassins, [
      ...secondTargets,
      ...firstAssassins,
    ]);
    const state = {
      modeKey,
      board: cards(),
      targets: {
        [order[0]]: firstTargets,
        [order[1]]: secondTargets,
      },
      assassins: {
        [order[0]]: firstAssassins,
        [order[1]]: secondAssassins,
      },
      order,
      clueGiverId: order[Math.random() < 0.5 ? 0 : 1],
      phase: "clue",
      clue: null,
      tokens: config.tokens,
      foundIds: [],
      last: null,
      reason: null,
      won: null,
      done: false,
      endsAt: null,
    };
    room.state = state;
    beginTurn(state);
    return state;
  },

  onEvent(room, playerId, event) {
    const state = room.state;
    if (!state || state.done) return "results";
    if (!state.order.includes(playerId)) {
      throw failure("not_seated", "This duel is between two players");
    }
    const isClueGiver = state.clueGiverId === playerId;

    if (state.phase === "clue" && event.type === "clue") {
      if (!isClueGiver) {
        throw failure("only_clue_giver", "Only the clue giver can give a clue");
      }
      const word = String(event.word ?? "").trim().slice(0, 30);
      const number = Number(event.number);
      if (!word || word.split(/\s+/).length !== 1) {
        throw failure("one_word", "The clue must be one word");
      }
      const normalized = normalizeWord(word);
      if (
        state.board.some(
          (card) =>
            normalizeWord(card.word) === normalized ||
            normalizeWord(card.word).startsWith(normalized) ||
            normalized.startsWith(normalizeWord(card.word)),
        )
      ) {
        throw failure("clue_on_board", "That word is too close to a board word");
      }
      if (!Number.isInteger(number) || number < 1 || number > 9) {
        throw failure("invalid_number", "Choose a number from 1 to 9");
      }
      state.clue = { word, number };
      state.phase = "guess";
      state.endsAt = Date.now() + configFor(MODES, state.modeKey).guessMs;
      return undefined;
    }

    if (state.phase === "guess" && event.type === "guess") {
      if (isClueGiver) {
        throw failure("only_guesser", "Only the guesser can pick a word");
      }
      const index = Number(event.index);
      const card = state.board[index];
      if (!card) throw failure("invalid_word", "Pick a word on the board");
      if (card.revealed) {
        throw failure("already_revealed", "That word is already revealed");
      }

      reveal(state, index, state.clueGiverId);
      if (card.color === "assassin") {
        return finish(room, state, false, "assassin");
      }
      if (
        allTargets(state).every((target) => state.foundIds.includes(target))
      ) {
        return finish(room, state, true, "all_found");
      }
      if (card.color === "target") {
        state.endsAt = Date.now() + configFor(MODES, state.modeKey).guessMs;
        return undefined;
      }
      return endTurn(room, state, "miss", 1);
    }

    if (state.phase === "guess" && event.type === "pass") {
      if (isClueGiver) {
        throw failure("only_guesser", "Only the guesser can pass");
      }
      return endTurn(room, state, "pass", 1);
    }

    return undefined;
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";

    if (state.phase === "clue" || state.phase === "guess") {
      return endTurn(room, state, "timeout", 1);
    }

    if (state.phase === "result") {
      state.clueGiverId = partnerOf(state, state.clueGiverId);
      beginTurn(state);
    }
    return undefined;
  },

  onPlayerLeave(room) {
    const state = room.state;
    if (!state || state.done) return;
    if (room.players.size < 2) {
      state.won = false;
      state.reason = "player_left";
      state.done = true;
      return "results";
    }
    return undefined;
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const config = configFor(MODES, state.modeKey);
    const seated = state.order.includes(viewerId);
    const isClueGiver = seated && state.clueGiverId === viewerId;
    const partnerId = partnerOf(state, viewerId);
    return {
      phase: state.phase,
      board: boardView(state),
      found: state.foundIds.length,
      targetCount: allTargets(state).length,
      tokens: state.tokens,
      tokensMax: config.tokens,
      clue: state.clue,
      key: isClueGiver ? keyFor(state, viewerId) : null,
      partnerName: room.players.get(partnerId)?.name || "your partner",
      turnName: room.players.get(state.clueGiverId)?.name || "",
      canClue: isClueGiver && state.phase === "clue",
      canGuess: seated && !isClueGiver && state.phase === "guess",
      last: state.last,
      reason: state.reason,
      won: state.won,
      clueMs: config.clueMs,
      guessMs: config.guessMs,
    };
  },

  publicFor(room) {
    const state = room.state;
    const config = configFor(MODES, state.modeKey);
    return {
      phase: state.phase,
      board: boardView(state),
      found: state.foundIds.length,
      targetCount: allTargets(state).length,
      tokens: state.tokens,
      tokensMax: config.tokens,
      clue: state.clue,
      turnName: room.players.get(state.clueGiverId)?.name || "",
      last: state.last,
      reason: state.reason,
      won: state.won,
    };
  },
};

export default codenamesDuet;
