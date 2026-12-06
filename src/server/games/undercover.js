import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { answersMatch } from "../engine/primitives/normalize.js";
import { allSubmitted } from "../engine/primitives/textSubmit.js";
import {
  allVoted,
  publicTally,
  tally,
  topTargets,
  votesByVoter,
} from "../engine/primitives/vote.js";
import { shuffle } from "../utils/helpers.js";
import {
  activePlayers,
  addPoints,
  choosePrompt,
  commitPoints,
  configFor,
  failure,
  pointsList,
} from "./shared.js";

const require = createRequire(import.meta.url);
const PAIRS = require("../data/prompts/undercover.json");

const MODES = {
  classic: {
    label: "Classic",
    description: "Clue, argue, then let the undercover steal it back",
    clueMs: 30_000,
    discussMs: 25_000,
    voteMs: 20_000,
    stealMs: 20_000,
    revealMs: 9_000,
    rounds: 3,
  },
  quick: {
    label: "Quick",
    description: "Two fast rounds with a shorter argument",
    clueMs: 18_000,
    discussMs: 15_000,
    voteMs: 12_000,
    stealMs: 15_000,
    revealMs: 7_000,
    rounds: 2,
  },
};

function beginRound(room, state) {
  if (state.round >= state.rounds) {
    state.done = true;
    return "results";
  }
  const active = activePlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
  if (active.length < 2) {
    state.done = true;
    return "results";
  }
  const config = configFor(MODES, room.mode);
  state.round += 1;
  state.phase = "clue";
  state.pair = choosePrompt(PAIRS, state);
  state.undercoverId = active[Math.floor(Math.random() * active.length)].id;
  state.answers = {};
  state.clues = [];
  state.clueAuthors = {};
  state.votes = {};
  state.steal = null;
  state.reveal = null;
  state.endsAt = Date.now() + config.clueMs;
  return undefined;
}

function buildClues(state) {
  state.clueAuthors = {};
  state.clues = shuffle(
    Object.entries(state.answers).map(([playerId, answer]) => {
      const clueId = randomUUID();
      state.clueAuthors[clueId] = playerId;
      return { id: clueId, answer };
    }),
  );
}

function beginDiscussion(room, state) {
  buildClues(state);
  state.phase = "discuss";
  state.endsAt = Date.now() + configFor(MODES, room.mode).discussMs;
}

function finishRound(room, state, guess) {
  const points = new Map();
  const civilian = state.pair?.civilian || "";
  const undercoverWord = state.pair?.undercover || "";
  const stealCorrect = Boolean(guess && answersMatch(guess, civilian));

  if (state.caught) {
    for (const player of activePlayers(room)) {
      if (player.id === state.undercoverId) continue;
      addPoints(room, points, player.id, 1);
    }
    if (stealCorrect) addPoints(room, points, state.undercoverId, 2);
  } else {
    addPoints(room, points, state.undercoverId, 3);
  }
  commitPoints(room, points);

  state.reveal = {
    civilian,
    undercoverWord,
    undercoverId: state.undercoverId,
    undercoverName: room.players.get(state.undercoverId)?.name || "Player",
    accusedId: state.accusedId,
    accusedName: state.accusedId
      ? room.players.get(state.accusedId)?.name || "Player"
      : null,
    caught: state.caught,
    noConsensus: state.noConsensus,
    tally: state.tally,
    voters: state.voters,
    steal: { guess: guess || null, correct: stealCorrect },
    clues: state.clues.map((clue) => {
      const playerId = state.clueAuthors[clue.id];
      return {
        playerId,
        name: room.players.get(playerId)?.name || "Player",
        answer: clue.answer,
      };
    }),
    roundPoints: pointsList(room, points),
  };
  state.phase = "reveal";
  state.endsAt = Date.now() + configFor(MODES, room.mode).revealMs;
}

function resolveVote(room, state) {
  const validVotes = Object.fromEntries(
    Object.entries(state.votes).filter(
      ([voterId, targetId]) =>
        room.players.get(voterId)?.connected &&
        room.players.get(targetId)?.connected &&
        voterId !== targetId,
    ),
  );
  const counts = tally(validVotes);
  const top = topTargets(counts);
  const accusedId = top.length === 1 ? top[0] : null;

  state.accusedId = accusedId;
  state.caught = Boolean(accusedId && accusedId === state.undercoverId);
  state.noConsensus = top.length !== 1;
  state.tally = publicTally(room, counts);
  state.voters = votesByVoter(room, validVotes);

  if (state.caught && room.players.get(state.undercoverId)?.connected) {
    state.phase = "steal";
    state.endsAt = Date.now() + configFor(MODES, room.mode).stealMs;
    return;
  }
  finishRound(room, state, null);
}

const undercover = {
  id: "undercover",
  name: "Undercover",
  description: "Everyone shares a word. One player has a similar one. Blend in.",
  emoji: "🕵️",
  accent: "grape",
  tag: "Social",
  minPlayers: 2,
  maxPlayers: 12,
  recommendedPlayers: 3,
  playerNote: "Best with 3 or more: with two players one of you is always the undercover.",
  modes: MODES,

  init(room, mode) {
    room.mode = mode in MODES ? mode : "classic";
    const state = {
      phase: "clue",
      round: 0,
      rounds: configFor(MODES, room.mode).rounds,
      pair: null,
      undercoverId: null,
      answers: {},
      clues: [],
      clueAuthors: {},
      votes: {},
      accusedId: null,
      caught: false,
      noConsensus: false,
      tally: [],
      voters: [],
      steal: null,
      reveal: null,
      usedPromptIds: [],
      done: false,
      endsAt: null,
    };
    room.state = state;
    beginRound(room, state);
    return state;
  },

  onEvent(room, playerId, event) {
    const state = room.state;
    if (!state || state.done) return "results";

    if (state.phase === "clue" && event.type === "clue") {
      if (state.answers[playerId] !== undefined) {
        throw failure("already_clued", "You already sent a clue");
      }
      const answer = String(event.value ?? "").trim().slice(0, 60);
      if (!answer) throw failure("clue_required", "Type one word or a short clue");
      state.answers[playerId] = answer;
      if (allSubmitted(activePlayers(room), state.answers)) beginDiscussion(room, state);
      return;
    }

    if (state.phase === "vote" && event.type === "vote") {
      if (state.votes[playerId] !== undefined) {
        throw failure("already_voted", "You already voted");
      }
      const targetId = String(event.targetPlayerId || "");
      const target = room.players.get(targetId);
      if (!target || !target.connected) {
        throw failure("invalid_target", "That player is not in the room");
      }
      if (targetId === playerId) throw failure("cannot_vote_self", "Pick someone else");
      state.votes[playerId] = targetId;
      if (allVoted(activePlayers(room), state.votes)) resolveVote(room, state);
      return;
    }

    if (state.phase === "steal" && event.type === "steal") {
      if (playerId !== state.undercoverId) {
        throw failure("not_undercover", "Only the undercover can guess");
      }
      const guess = String(event.value ?? "").trim().slice(0, 60);
      if (!guess) throw failure("guess_required", "Type the word you think they had");
      finishRound(room, state, guess);
    }
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";
    const config = configFor(MODES, room.mode);
    if (state.phase === "clue") {
      beginDiscussion(room, state);
      return;
    }
    if (state.phase === "discuss") {
      state.phase = "vote";
      state.endsAt = Date.now() + config.voteMs;
      return;
    }
    if (state.phase === "vote") {
      resolveVote(room, state);
      return;
    }
    if (state.phase === "steal") {
      finishRound(room, state, null);
      return;
    }
    if (state.phase === "reveal") return beginRound(room, state);
    return undefined;
  },

  onPlayerLeave(room, playerId) {
    const state = room.state;
    if (!state || state.done) return;
    delete state.answers[playerId];
    delete state.votes[playerId];

    if (playerId === state.undercoverId || activePlayers(room).length < 2) {
      state.done = true;
      return "results";
    }
    if (state.phase === "clue" && allSubmitted(activePlayers(room), state.answers)) {
      beginDiscussion(room, state);
      return;
    }
    if (state.phase === "vote" && allVoted(activePlayers(room), state.votes)) {
      resolveVote(room, state);
    }
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const config = configFor(MODES, room.mode);
    const active = activePlayers(room);
    const isUndercover = viewerId === state.undercoverId;
    const word = isUndercover
      ? state.pair?.undercover || ""
      : state.pair?.civilian || "";
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
      isUndercover,
      submitted: Object.keys(state.answers).length,
      total: active.length,
      youSubmitted: state.answers[viewerId] !== undefined,
      clueMs: config.clueMs,
    };

    if (state.phase === "clue") return { ...base, word };
    if (state.phase === "discuss") {
      return { ...base, word, clues: state.clues, discussMs: config.discussMs };
    }
    if (state.phase === "vote") {
      return {
        ...base,
        word,
        clues: state.clues,
        myVote: state.votes[viewerId] || null,
        votesSubmitted: Object.keys(state.votes).length,
        totalVoters: active.length,
      };
    }
    if (state.phase === "steal") {
      return {
        ...base,
        word,
        isGuessing: isUndercover,
        stealMs: config.stealMs,
      };
    }
    return { ...base, word, clues: state.clues, reveal: state.reveal };
  },

  publicFor(room) {
    const state = room.state;
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
      submitted: Object.keys(state.answers).length,
      total: activePlayers(room).length,
    };
    if (state.phase === "clue") return base;
    if (state.phase === "discuss") return { ...base, clues: state.clues };
    if (state.phase === "vote") {
      return {
        ...base,
        clues: state.clues,
        votesSubmitted: Object.keys(state.votes).length,
        totalVoters: activePlayers(room).length,
      };
    }
    if (state.phase === "steal") return base;
    return { ...base, clues: state.clues, reveal: state.reveal };
  },
};

export default undercover;
