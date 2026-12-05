import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { getGame } from "../games/index.js";
import undercover from "../games/undercover.js";
import impostorArtist from "../games/impostorArtist.js";
import impostorDance from "../games/impostorDance.js";

const require = createRequire(import.meta.url);

function makeRoom(count, mode = "classic") {
  const players = new Map();
  for (let index = 0; index < count; index += 1) {
    const id = `p${index + 1}`;
    players.set(id, {
      id,
      name: `Player ${index + 1}`,
      connected: true,
      joinedAt: index,
    });
  }
  return {
    id: "session-impostor-variants",
    groupId: "group-impostor-variants",
    players,
    mode,
    scores: Object.fromEntries([...players.keys()].map((id) => [id, 0])),
    state: null,
  };
}

const others = (room, excludeId) =>
  [...room.players.keys()].filter((id) => id !== excludeId);

test("the impostor variants are registered", () => {
  for (const id of ["undercover", "impostor-artist", "impostor-dance"]) {
    assert.ok(getGame(id), `${id} is not registered`);
  }
});

test("undercover deals two different words and keeps both secret", () => {
  const room = makeRoom(4);
  const state = undercover.init(room, "classic");
  const undercoverId = state.undercoverId;
  const crewId = others(room, undercoverId)[0];

  assert.equal(state.phase, "clue");
  const crewView = undercover.viewFor(room, crewId);
  const undercoverView = undercover.viewFor(room, undercoverId);

  assert.equal(crewView.isUndercover, false);
  assert.equal(undercoverView.isUndercover, true);
  assert.equal(crewView.word, state.pair.civilian);
  assert.equal(undercoverView.word, state.pair.undercover);
  assert.notEqual(crewView.word, undercoverView.word);

  const publicClue = JSON.stringify(undercover.publicFor(room));
  assert.equal(publicClue.includes(state.pair.civilian), false);
  assert.equal(publicClue.includes(state.pair.undercover), false);
  assert.equal(publicClue.includes(undercoverId), false);
});

test("undercover pays the crew for a catch and the steal for a correct guess", () => {
  const room = makeRoom(4);
  const state = undercover.init(room, "classic");
  const undercoverId = state.undercoverId;
  const crew = others(room, undercoverId);

  for (const playerId of room.players.keys()) {
    undercover.onEvent(room, playerId, { type: "clue", value: "something vague" });
  }
  assert.equal(state.phase, "discuss");
  assert.equal(state.clues.length, 4);
  assert.equal(JSON.stringify(state.clues).includes(undercoverId), false);
  assert.equal("playerId" in state.clues[0], false);

  undercover.onPhaseEnd(room);
  assert.equal(state.phase, "vote");

  for (const playerId of room.players.keys()) {
    undercover.onEvent(room, playerId, {
      type: "vote",
      targetPlayerId: playerId === undercoverId ? crew[0] : undercoverId,
    });
  }
  assert.equal(state.phase, "steal");
  assert.equal("word" in undercover.publicFor(room), false);

  undercover.onEvent(room, undercoverId, {
    type: "steal",
    value: state.pair.civilian,
  });

  assert.equal(state.phase, "reveal");
  assert.equal(state.reveal.caught, true);
  assert.equal(state.reveal.steal.correct, true);
  assert.equal(room.scores[undercoverId], 2);
  for (const playerId of crew) assert.equal(room.scores[playerId], 1);

  undercover.onPhaseEnd(room);
  assert.equal(state.phase, "clue");
  assert.equal(state.round, 2);
});

test("undercover who is never caught takes the round", () => {
  const room = makeRoom(3);
  const state = undercover.init(room, "classic");
  const undercoverId = state.undercoverId;
  const crew = others(room, undercoverId);

  undercover.onPhaseEnd(room);
  undercover.onPhaseEnd(room);
  assert.equal(state.phase, "vote");

  const targets = { [undercoverId]: crew[0], [crew[0]]: crew[1], [crew[1]]: crew[0] };
  for (const playerId of room.players.keys()) {
    undercover.onEvent(room, playerId, {
      type: "vote",
      targetPlayerId: targets[playerId],
    });
  }

  assert.equal(state.phase, "reveal");
  assert.equal(state.reveal.caught, false);
  assert.equal(room.scores[undercoverId], 3);
  for (const playerId of crew) assert.equal(room.scores[playerId], 0);
});

test("impostor artist gives the faker only a category and enforces turn order", () => {
  const room = makeRoom(3);
  const state = impostorArtist.init(room, "classic");
  const fakerId = state.fakerId;
  const notFaker = others(room, fakerId)[0];

  const fakerView = impostorArtist.viewFor(room, fakerId);
  const artistView = impostorArtist.viewFor(room, notFaker);
  assert.equal(fakerView.isFaker, true);
  assert.equal(fakerView.word, null);
  assert.ok(fakerView.category.length > 0);
  assert.equal(artistView.word, state.item.text);
  assert.equal(artistView.category, state.item.category);

  const publicDraw = JSON.stringify(impostorArtist.publicFor(room));
  assert.equal(publicDraw.includes(state.item.text), false);
  assert.equal(publicDraw.includes(fakerId), false);

  const waitingId = others(room, state.turnId)[0];
  assert.throws(
    () =>
      impostorArtist.onEvent(room, waitingId, {
        type: "stroke",
        stroke: { points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }] },
      }),
    /your turn/i,
  );

  const totalTurns = state.turnOrder.length * state.laps;
  for (let index = 0; index < totalTurns; index += 1) {
    impostorArtist.onEvent(room, state.turnId, {
      type: "stroke",
      stroke: {
        points: [
          { x: 0.1 + index / 100, y: 0.2 },
          { x: 0.2 + index / 100, y: 0.3 },
        ],
      },
    });
  }

  assert.equal(state.phase, "vote");
  assert.equal(state.strokes.length, totalTurns);
});

test("impostor artist pays artists on a catch and the faker on a correct steal", () => {
  const room = makeRoom(3);
  const state = impostorArtist.init(room, "classic");
  const fakerId = state.fakerId;
  const artists = others(room, fakerId);

  impostorArtist.onPhaseEnd(room);
  while (state.phase === "draw") impostorArtist.onPhaseEnd(room);
  assert.equal(state.phase, "vote");

  for (const playerId of room.players.keys()) {
    impostorArtist.onEvent(room, playerId, {
      type: "vote",
      targetPlayerId: playerId === fakerId ? artists[0] : fakerId,
    });
  }
  assert.equal(state.phase, "steal");
  assert.equal("word" in impostorArtist.publicFor(room), false);

  impostorArtist.onEvent(room, fakerId, { type: "steal", value: state.item.text });

  assert.equal(state.phase, "reveal");
  assert.equal(state.reveal.caught, true);
  assert.equal(state.reveal.steal.correct, true);
  assert.equal(room.scores[fakerId], 2);
  for (const playerId of artists) assert.equal(room.scores[playerId], 1);
});

test("impostor artist payouts favour a faker who is never caught", () => {
  const room = makeRoom(3);
  const state = impostorArtist.init(room, "classic");
  const fakerId = state.fakerId;
  const artists = others(room, fakerId);

  while (state.phase === "draw") impostorArtist.onPhaseEnd(room);
  const targets = { [fakerId]: artists[0], [artists[0]]: artists[1], [artists[1]]: artists[0] };
  for (const playerId of room.players.keys()) {
    impostorArtist.onEvent(room, playerId, {
      type: "vote",
      targetPlayerId: targets[playerId],
    });
  }

  assert.equal(state.phase, "reveal");
  assert.equal(state.reveal.caught, false);
  assert.equal(room.scores[fakerId], 3);
  for (const playerId of artists) assert.equal(room.scores[playerId], 0);
});

test("impostor dance hides the move and gives the impostor a hint", () => {
  const room = makeRoom(4);
  const state = impostorDance.init(room, "classic");
  const impostorId = state.impostorId;
  const dancerId = others(room, impostorId)[0];

  const impostorView = impostorDance.viewFor(room, impostorId);
  const dancerView = impostorDance.viewFor(room, dancerId);
  assert.equal(impostorView.isImpostor, true);
  assert.equal(impostorView.move, null);
  assert.ok(impostorView.hint.length > 0);
  assert.equal(dancerView.move, state.item.move);
  assert.equal(dancerView.hint, null);

  const publicPerform = JSON.stringify(impostorDance.publicFor(room));
  assert.equal(publicPerform.includes(state.item.move), false);
  assert.equal(publicPerform.includes(impostorId), false);

  impostorDance.onPhaseEnd(room);
  assert.equal(state.phase, "vote");

  for (const playerId of room.players.keys()) {
    impostorDance.onEvent(room, playerId, {
      type: "vote",
      targetPlayerId: playerId === impostorId ? dancerId : impostorId,
    });
  }
  assert.equal(state.phase, "steal");

  impostorDance.onEvent(room, impostorId, {
    type: "steal",
    value: state.item.move,
  });
  assert.equal(state.phase, "reveal");
  assert.equal(state.reveal.caught, true);
  assert.equal(room.scores[impostorId], 2);
});

test("the impostor variant banks are complete and have unique ids", () => {
  for (const [file, minimum, fields] of [
    ["../data/prompts/undercover.json", 120, ["civilian", "undercover"]],
    ["../data/prompts/impostorArtist.json", 100, ["text", "category"]],
    ["../data/prompts/danceMoves.json", 60, ["move", "how", "hint"]],
  ]) {
    const items = require(file);
    assert.ok(items.length >= minimum, `${file} has ${items.length}`);
    assert.equal(new Set(items.map((item) => item.id)).size, items.length);
    for (const item of items) {
      for (const field of fields) {
        assert.ok(
          String(item[field] ?? "").trim().length > 0,
          `${item.id} is missing ${field}`,
        );
      }
    }
  }
});
