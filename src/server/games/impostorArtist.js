import { createRequire } from "node:module";
import { answersMatch } from "../engine/primitives/normalize.js";
import { appendStroke, publicStrokes } from "../engine/primitives/canvas.js";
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
const WORDS = require("../data/prompts/impostorArtist.json");

const PALETTE = [
  "#23182f",
  "#E0533D",
  "#2F6FE0",
  "#0F9D76",
  "#A449D6",
  "#C99700",
  "#D6457F",
  "#2C9FB0",
];

const MODES = {
  classic: {
    label: "Classic",
    description: "Two laps of one line each, then find the fake",
    strokeMs: 20_000,
    voteMs: 20_000,
    stealMs: 20_000,
    revealMs: 9_000,
    rounds: 3,
  },
  quick: {
    label: "Quick",
    description: "Shorter turns and two rounds",
    strokeMs: 15_000,
    voteMs: 15_000,
    stealMs: 15_000,
    revealMs: 7_000,
    rounds: 2,
  },
};

function colorFor(state, playerId) {
  const index = state.turnOrder.indexOf(playerId);
  return PALETTE[(index < 0 ? 0 : index) % PALETTE.length];
}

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
  state.phase = "draw";
  state.item = choosePrompt(WORDS, state);
  state.fakerId = active[Math.floor(Math.random() * active.length)].id;
  state.turnOrder = active.map((player) => player.id);
  state.turnIndex = 0;
  state.turnId = state.turnOrder[0];
  state.strokes = [];
  state.votes = {};
  state.accusedId = null;
  state.caught = false;
  state.noConsensus = false;
  state.tally = [];
  state.voters = [];
  state.reveal = null;
  state.endsAt = Date.now() + config.strokeMs;
  return undefined;
}

function turnName(room, state) {
  const id = state.turnId ? state.turnOrder[state.turnIndex % state.turnOrder.length] : null;
  return id ? room.players.get(id)?.name || "Player" : "";
}

function advanceTurn(room, state) {
  const config = configFor(MODES, room.mode);
  state.turnIndex += 1;
  const total = state.turnOrder.length * state.laps;
  if (!state.turnOrder.length || state.turnIndex >= total) {
    state.phase = "vote";
    state.turnId = null;
    state.endsAt = Date.now() + config.voteMs;
    return;
  }
  state.turnId = state.turnOrder[state.turnIndex % state.turnOrder.length];
  state.endsAt = Date.now() + config.strokeMs;
}

function finishRound(room, state, guess) {
  const points = new Map();
  const word = state.item?.text || "";
  const category = state.item?.category || "";
  const stealCorrect = Boolean(guess && answersMatch(guess, word));

  if (state.caught) {
    for (const player of activePlayers(room)) {
      if (player.id === state.fakerId) continue;
      addPoints(room, points, player.id, 1);
    }
    if (stealCorrect) addPoints(room, points, state.fakerId, 2);
  } else {
    addPoints(room, points, state.fakerId, 3);
  }
  commitPoints(room, points);

  state.reveal = {
    word,
    category,
    fakerId: state.fakerId,
    fakerName: room.players.get(state.fakerId)?.name || "Player",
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
  state.caught = Boolean(accusedId && accusedId === state.fakerId);
  state.noConsensus = top.length !== 1;
  state.tally = publicTally(room, counts);
  state.voters = votesByVoter(room, validVotes);

  if (state.caught && room.players.get(state.fakerId)?.connected) {
    state.phase = "steal";
    state.endsAt = Date.now() + configFor(MODES, room.mode).stealMs;
    return;
  }
  finishRound(room, state, null);
}

const impostorArtist = {
  id: "impostor-artist",
  name: "Impostor Artist",
  description: "Everyone but one player knows the word. Add one line at a time.",
  emoji: "🖌️",
  accent: "coral",
  tag: "Draw",
  minPlayers: 2,
  maxPlayers: 12,
  recommendedPlayers: 3,
  playerNote: "Best with 3 or more: with two players one of you is always the fake.",
  modes: MODES,

  init(room, mode) {
    room.mode = mode in MODES ? mode : "classic";
    const state = {
      phase: "draw",
      round: 0,
      rounds: configFor(MODES, room.mode).rounds,
      item: null,
      fakerId: null,
      turnOrder: [],
      turnIndex: 0,
      turnId: null,
      laps: 2,
      strokes: [],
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

    if (state.phase === "draw" && event.type === "stroke") {
      if (playerId !== state.turnId) {
        throw failure("not_your_turn", "Wait for your turn to draw");
      }
      const stroke = appendStroke(state, {
        ...event.stroke,
        color: colorFor(state, playerId),
        width: 4,
      });
      if (!stroke) throw failure("stroke_rejected", "That line could not be drawn");
      advanceTurn(room, state);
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
      if (playerId !== state.fakerId) {
        throw failure("not_faker", "Only the fake artist can guess");
      }
      const guess = String(event.value ?? "").trim().slice(0, 60);
      if (!guess) throw failure("guess_required", "Type the word you think it was");
      finishRound(room, state, guess);
    }
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";
    if (state.phase === "draw") {
      advanceTurn(room, state);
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

    const turnIndex = state.turnOrder.indexOf(playerId);
    const wasTheirTurn = playerId === state.turnId;
    if (turnIndex !== -1) {
      state.turnOrder.splice(turnIndex, 1);
      if (turnIndex < state.turnIndex) state.turnIndex -= 1;
    }

    if (playerId === state.fakerId || activePlayers(room).length < 2) {
      state.done = true;
      return "results";
    }
    if (state.phase === "draw" && wasTheirTurn) {
      advanceTurn(room, state);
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
    const isFaker = viewerId === state.fakerId;
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
      isFaker,
      category: state.item?.category || "",
      strokes: publicStrokes(state),
      turnName: turnName(room, state),
      isMyTurn: viewerId === state.turnId,
      turnMs: config.strokeMs,
      turnIndex: state.turnIndex + 1,
      totalTurns: state.turnOrder.length * state.laps,
    };

    if (state.phase === "draw") {
      return { ...base, word: isFaker ? null : state.item?.text || "" };
    }
    if (state.phase === "vote") {
      return {
        ...base,
        word: null,
        myVote: state.votes[viewerId] || null,
        votesSubmitted: Object.keys(state.votes).length,
        totalVoters: active.length,
      };
    }
    if (state.phase === "steal") {
      return {
        ...base,
        word: null,
        isGuessing: isFaker,
        stealMs: config.stealMs,
      };
    }
    return { ...base, word: state.reveal?.word || null, reveal: state.reveal };
  },

  publicFor(room) {
    const state = room.state;
    const base = {
      phase: state.phase,
      round: state.round,
      rounds: state.rounds,
      mode: room.mode,
      strokes: publicStrokes(state),
      turnName: turnName(room, state),
    };
    if (state.phase === "draw" || state.phase === "steal") return base;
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

export default impostorArtist;
