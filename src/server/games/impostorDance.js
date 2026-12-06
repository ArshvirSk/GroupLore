import { createRequire } from "node:module";
import { answersMatch } from "../engine/primitives/normalize.js";
import {
  allVoted,
  publicTally,
  tally,
  topTargets,
  votesByVoter,
} from "../engine/primitives/vote.js";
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
const MOVES = require("../data/prompts/danceMoves.json");

const MODES = {
  classic: {
    label: "Classic",
    description: "Perform in the room, then vote out the impostor",
    performMs: 60_000,
    voteMs: 20_000,
    stealMs: 20_000,
    revealMs: 9_000,
    rounds: 3,
  },
  quick: {
    label: "Quick",
    description: "Shorter performances and two rounds",
    performMs: 40_000,
    voteMs: 15_000,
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
  state.phase = "perform";
  state.item = choosePrompt(MOVES, state);
  state.impostorId = active[Math.floor(Math.random() * active.length)].id;
  state.votes = {};
  state.accusedId = null;
  state.caught = false;
  state.noConsensus = false;
  state.tally = [];
  state.voters = [];
  state.reveal = null;
  state.endsAt = Date.now() + config.performMs;
  return undefined;
}

function finishRound(room, state, guess) {
  const points = new Map();
  const move = state.item?.move || "";
  const stealCorrect = Boolean(guess && answersMatch(guess, move));

  if (state.caught) {
    for (const player of activePlayers(room)) {
      if (player.id === state.impostorId) continue;
      addPoints(room, points, player.id, 1);
    }
    if (stealCorrect) addPoints(room, points, state.impostorId, 2);
  } else {
    addPoints(room, points, state.impostorId, 3);
  }
  commitPoints(room, points);

  state.reveal = {
    move,
    how: state.item?.how || "",
    category: state.item?.category || "",
    impostorId: state.impostorId,
    impostorName: room.players.get(state.impostorId)?.name || "Player",
    accusedId: state.accusedId,
    accusedName: state.accusedId
      ? room.players.get(state.accusedId)?.name || "Player"
      : null,
    caught: state.caught,
    noConsensus: state.noConsensus,
    tally: state.tally,
    voters: state.voters,
    steal: { guess: guess || null, correct: stealCorrect },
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
  state.caught = Boolean(accusedId && accusedId === state.impostorId);
  state.noConsensus = top.length !== 1;
  state.tally = publicTally(room, counts);
  state.voters = votesByVoter(room, validVotes);

  if (state.caught && room.players.get(state.impostorId)?.connected) {
    state.phase = "steal";
    state.endsAt = Date.now() + configFor(MODES, room.mode).stealMs;
    return;
  }
  finishRound(room, state, null);
}

const impostorDance = {
  id: "impostor-dance",
  name: "Impostor Dance",
  description: "Only one player does not know the move. Perform it and blend in.",
  emoji: "💃",
  accent: "honey",
  tag: "Social",
  minPlayers: 2,
  maxPlayers: 12,
  recommendedPlayers: 3,
  playerNote: "Best with 3 or more: with two players one of you is always the impostor.",
  modes: MODES,

  init(room, mode) {
    room.mode = mode in MODES ? mode : "classic";
    const state = {
      phase: "perform",
      round: 0,
      rounds: configFor(MODES, room.mode).rounds,
      item: null,
      impostorId: null,
      votes: {},
      accusedId: null,
      caught: false,
      noConsensus: false,
      tally: [],
      voters: [],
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
      if (playerId !== state.impostorId) {
        throw failure("not_impostor", "Only the impostor can guess");
      }
      const guess = String(event.value ?? "").trim().slice(0, 60);
      if (!guess) throw failure("guess_required", "Name the move you think it was");
      finishRound(room, state, guess);
    }
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";
    const config = configFor(MODES, room.mode);
    if (state.phase === "perform") {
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
    delete state.votes[playerId];

    if (playerId === state.impostorId || activePlayers(room).length < 2) {
      state.done = true;
      return "results";
    }
    if (state.phase === "vote" && allVoted(activePlayers(room), state.votes)) {
      resolveVote(room, state);
    }
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const config = configFor(MODES, room.mode);
    const active = activePlayers(room);
    const isImpostor = viewerId === state.impostorId;
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
      isImpostor,
      category: state.item?.category || "",
      performers: active.length,
      performMs: config.performMs,
    };

    if (state.phase === "perform") {
      return {
        ...base,
        move: isImpostor ? null : state.item?.move || "",
        how: isImpostor ? null : state.item?.how || "",
        hint: isImpostor ? state.item?.hint || "" : null,
      };
    }
    if (state.phase === "vote") {
      return {
        ...base,
        move: null,
        myVote: state.votes[viewerId] || null,
        votesSubmitted: Object.keys(state.votes).length,
        totalVoters: active.length,
      };
    }
    if (state.phase === "steal") {
      return { ...base, move: null, isGuessing: isImpostor, stealMs: config.stealMs };
    }
    return { ...base, move: state.reveal?.move || null, reveal: state.reveal };
  },

  publicFor(room) {
    const state = room.state;
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
    };
    if (state.phase === "perform" || state.phase === "steal") return base;
    if (state.phase === "vote") {
      return {
        ...base,
        votesSubmitted: Object.keys(state.votes).length,
        totalVoters: activePlayers(room).length,
      };
    }
    return { ...base, reveal: state.reveal };
  },
};

export default impostorDance;
