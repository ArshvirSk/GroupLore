import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { allSubmitted, normalizeText } from "../engine/primitives/textSubmit.js";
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
const PROMPTS = require("../data/prompts/bluff.json");

// A two-option vote is a coin flip. Small rooms are topped up with house lies
// sampled from other answers in the same bank, so a duo always gets a real
// three-way choice without any new content.
const MIN_OPTIONS = 3;

const MODES = {
  classic: {
    label: "Classic",
    description: "Five rounds of lies, with house lies filling out a small table",
    writeMs: 30_000,
    voteMs: 20_000,
    revealMs: 9_000,
    rounds: 5,
  },
  quick: {
    label: "Quick",
    description: "Three faster rounds",
    writeMs: 18_000,
    voteMs: 12_000,
    revealMs: 7_000,
    rounds: 3,
  },
};

function houseLies(state, count, taken, realKey) {
  const picked = [];
  const pool = shuffle(
    PROMPTS.filter((prompt) => prompt.id !== state.prompt?.id),
  );
  for (const item of pool) {
    const text = String(item.answer ?? "").trim().slice(0, 120);
    const key = normalizeText(text);
    if (!key || key === realKey || taken.has(key)) continue;
    picked.push(text);
    if (picked.length >= count) break;
  }
  return picked;
}

function beginRound(room, state) {
  state.round += 1;
  state.phase = "write";
  state.prompt = choosePrompt(PROMPTS, state);
  state.bluffs = {};
  state.choices = [];
  state.votes = {};
  state.reveal = null;
  state.exactMatches = [];
  state.roundPoints = [];
  state.houseLies = 0;
  state.endsAt = Date.now() + configFor(MODES, room.mode).writeMs;
}

function buildChoices(room, state) {
  const config = configFor(MODES, room.mode);
  const realKey = normalizeText(state.prompt.answer);
  const byKey = new Map();
  const choices = [
    {
      id: randomUUID(),
      text: state.prompt.answer,
      authors: [],
      house: false,
    },
  ];
  state.exactMatches = [];

  for (const [playerId, rawText] of Object.entries(state.bluffs)) {
    if (!room.players.has(playerId)) continue;
    const text = String(rawText).trim();
    const key = normalizeText(text);
    if (!key) continue;
    if (key === realKey) {
      state.exactMatches.push(playerId);
      continue;
    }
    const existing = byKey.get(key);
    if (existing) {
      if (!existing.authors.includes(playerId)) existing.authors.push(playerId);
      continue;
    }
    const choice = { id: randomUUID(), text, authors: [playerId], house: false };
    byKey.set(key, choice);
    choices.push(choice);
  }

  state.houseLies = 0;
  if (choices.length < MIN_OPTIONS) {
    const fillers = houseLies(state, MIN_OPTIONS - choices.length, byKey, realKey);
    for (const text of fillers) {
      const choice = { id: randomUUID(), text, authors: [], house: true };
      byKey.set(normalizeText(text), choice);
      choices.push(choice);
      state.houseLies += 1;
    }
  }

  state.choices = shuffle(choices);
  state.phase = "vote";
  state.endsAt = Date.now() + config.voteMs;

  if (state.choices.length === 1) {
    resolveVotes(room, state);
  }
}

function resolveVotes(room, state) {
  const config = configFor(MODES, room.mode);
  const votesByChoice = new Map();
  for (const [voterId, choiceId] of Object.entries(state.votes)) {
    if (!room.players.has(voterId)) continue;
    if (!votesByChoice.has(choiceId)) votesByChoice.set(choiceId, []);
    votesByChoice.get(choiceId).push(voterId);
  }

  const points = new Map();
  for (const playerId of state.exactMatches) addPoints(room, points, playerId, 1);

  const revealChoices = state.choices.map((choice) => {
    const voterIds = votesByChoice.get(choice.id) || [];
    const isReal = !choice.house && choice.authors.length === 0;
    if (isReal) {
      for (const voterId of voterIds) addPoints(room, points, voterId, 2);
    } else if (!choice.house) {
      for (const authorId of choice.authors) {
        addPoints(room, points, authorId, voterIds.length);
      }
    }
    return {
      id: choice.id,
      text: choice.text,
      isReal,
      isHouse: choice.house,
      authors: choice.authors.map((playerId) => ({
        playerId,
        name: room.players.get(playerId)?.name || "Player",
      })),
      votes: voterIds.length,
      voters: voterIds.map((playerId) => ({
        playerId,
        name: room.players.get(playerId)?.name || "Player",
      })),
    };
  });

  commitPoints(room, points);

  state.roundPoints = pointsList(room, points);
  state.reveal = {
    question: state.prompt?.question || "",
    realAnswer: state.prompt?.answer || "",
    choices: revealChoices,
    houseLies: state.houseLies,
    exactMatches: state.exactMatches.map((playerId) => ({
      playerId,
      name: room.players.get(playerId)?.name || "Player",
    })),
    roundPoints: state.roundPoints,
  };
  state.phase = "reveal";
  state.endsAt = Date.now() + config.revealMs;
}

function publicView(room, state) {
  const config = configFor(MODES, room.mode);
  const total = activePlayers(room).length;

  if (state.phase === "write") {
    return {
      phase: "write",
      round: state.round,
      rounds: state.rounds,
      question: state.prompt?.question || "",
      submitted: Object.keys(state.bluffs).length,
      total,
      writeMs: config.writeMs,
      minOptions: MIN_OPTIONS,
    };
  }

  if (state.phase === "vote") {
    return {
      phase: "vote",
      round: state.round,
      rounds: state.rounds,
      question: state.prompt?.question || "",
      choices: state.choices.map((choice) => ({
        id: choice.id,
        text: choice.text,
      })),
      submitted: Object.keys(state.votes).length,
      total,
    };
  }

  return {
    phase: "reveal",
    round: state.round,
    rounds: state.rounds,
    question: state.prompt?.question || "",
    reveal: state.reveal,
  };
}

const lieDetector = {
  id: "lie-detector",
  name: "Lie Detector",
  description:
    "Write a lie so convincing the room cannot find the truth. House lies keep two players honest.",
  emoji: "🔍",
  accent: "teal",
  tag: "Social deduction",
  minPlayers: 2,
  maxPlayers: 8,
  modes: MODES,

  init(room, mode) {
    room.mode = mode in MODES ? mode : "classic";
    const state = {
      phase: "write",
      round: 0,
      rounds: configFor(MODES, room.mode).rounds,
      prompt: null,
      bluffs: {},
      choices: [],
      votes: {},
      reveal: null,
      exactMatches: [],
      roundPoints: [],
      houseLies: 0,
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

    if (state.phase === "write" && event.type === "bluff") {
      if (state.bluffs[playerId] !== undefined) {
        throw failure("already_written", "You already wrote a lie");
      }
      const text = String(event.value ?? "").trim().slice(0, 120);
      if (!text) throw failure("answer_required", "Write a lie first");
      state.bluffs[playerId] = text;
      if (allSubmitted(activePlayers(room), state.bluffs)) {
        buildChoices(room, state);
      }
      return;
    }

    if (state.phase === "vote" && event.type === "vote") {
      if (state.votes[playerId] !== undefined) {
        throw failure("already_voted", "You already voted");
      }
      const choiceId = String(event.choiceId || "");
      const choice = state.choices.find((item) => item.id === choiceId);
      if (!choice) throw failure("invalid_choice", "That answer is not in play");
      if (choice.authors.includes(playerId)) {
        throw failure("cannot_vote_own_lie", "You cannot vote for your own lie");
      }
      state.votes[playerId] = choiceId;
      if (allSubmitted(activePlayers(room), state.votes)) {
        resolveVotes(room, state);
      }
    }
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";

    if (state.phase === "write") {
      buildChoices(room, state);
      return;
    }
    if (state.phase === "vote") {
      resolveVotes(room, state);
      return;
    }
    if (state.phase === "reveal") {
      if (state.round >= state.rounds) {
        state.done = true;
        return "results";
      }
      beginRound(room, state);
    }
  },

  onPlayerLeave(room, playerId) {
    const state = room.state;
    if (!state || state.done) return;
    delete state.bluffs[playerId];
    delete state.votes[playerId];

    if (activePlayers(room).length < 2) {
      state.done = true;
      return "results";
    }
    if (state.phase === "write" && allSubmitted(activePlayers(room), state.bluffs)) {
      buildChoices(room, state);
      return;
    }
    if (state.phase === "vote" && allSubmitted(activePlayers(room), state.votes)) {
      resolveVotes(room, state);
    }
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const data = publicView(room, state);
    if (state.phase === "write") {
      return { ...data, youSubmitted: state.bluffs[viewerId] !== undefined };
    }
    if (state.phase === "vote") {
      const myChoice = state.choices.find((choice) =>
        choice.authors.includes(viewerId),
      );
      return {
        ...data,
        myChoiceId: myChoice?.id || null,
        myVote: state.votes[viewerId] || null,
      };
    }
    return data;
  },

  publicFor(room) {
    return publicView(room, room.state);
  },
};

export default lieDetector;
