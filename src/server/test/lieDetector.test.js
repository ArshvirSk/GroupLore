import assert from "node:assert/strict";
import test from "node:test";
import lieDetector from "../games/lieDetector.js";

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
    id: "session-test",
    groupId: "group-test",
    players,
    mode,
    scores: Object.fromEntries([...players.keys()].map((id) => [id, 0])),
    state: null,
  };
}

function realChoice(state) {
  return state.choices.find(
    (choice) => !choice.house && choice.authors.length === 0,
  );
}

function houseChoice(state) {
  return state.choices.find((choice) => choice.house);
}

test("lie detector fills a two-player vote up to three options", () => {
  const room = makeRoom(2);
  const state = lieDetector.init(room, "classic");

  assert.equal(state.phase, "write");
  lieDetector.onEvent(room, "p1", { type: "bluff", value: "A lie about the weather" });
  assert.equal(state.phase, "write");
  lieDetector.onEvent(room, "p2", { type: "bluff", value: "A lie about the weather" });

  assert.equal(state.phase, "vote");
  assert.equal(state.houseLies, 1);
  assert.equal(state.choices.length, 3);

  const view = lieDetector.viewFor(room, "p1");
  assert.equal(view.choices.length, 3);
  assert.equal(JSON.stringify(view.choices).includes("house"), false);
});

test("lie detector keeps a vote honest when both players know the answer", () => {
  const room = makeRoom(2);
  const state = lieDetector.init(room, "classic");
  const real = state.prompt.answer;

  lieDetector.onEvent(room, "p1", { type: "bluff", value: real });
  lieDetector.onEvent(room, "p2", { type: "bluff", value: real });

  assert.deepEqual(state.exactMatches, ["p1", "p2"]);
  assert.equal(state.choices.length, 3);
  assert.equal(state.houseLies, 2);

  lieDetector.onEvent(room, "p1", { type: "vote", choiceId: realChoice(state).id });
  lieDetector.onEvent(room, "p2", { type: "vote", choiceId: houseChoice(state).id });

  assert.equal(state.phase, "reveal");
  assert.equal(room.scores.p1, 3);
  assert.equal(room.scores.p2, 1);
  assert.equal(state.reveal.choices.find((choice) => choice.isReal).votes, 1);
});

test("lie detector awards lie votes and rejects self-votes", () => {
  const room = makeRoom(2);
  const state = lieDetector.init(room, "classic");

  lieDetector.onEvent(room, "p1", { type: "bluff", value: "Bottled moonlight" });
  lieDetector.onEvent(room, "p2", { type: "bluff", value: "A very quiet hat" });

  const mine = state.choices.find((choice) => choice.authors.includes("p1"));
  assert.throws(
    () => lieDetector.onEvent(room, "p1", { type: "vote", choiceId: mine.id }),
    /own lie/i,
  );

  lieDetector.onEvent(room, "p1", { type: "vote", choiceId: realChoice(state).id });
  lieDetector.onEvent(room, "p2", {
    type: "vote",
    choiceId: mine.id,
  });

  assert.equal(room.scores.p1, 3);
  assert.equal(room.scores.p2, 0);
  assert.equal(state.houseLies, 0);
});

test("lie detector never leaks authorship before the reveal", () => {
  const room = makeRoom(3);
  const state = lieDetector.init(room, "classic");

  lieDetector.onEvent(room, "p1", { type: "bluff", value: "First lie" });
  lieDetector.onEvent(room, "p2", { type: "bluff", value: "Second lie" });
  lieDetector.onEvent(room, "p3", { type: "bluff", value: "Third lie" });

  assert.equal(state.phase, "vote");
  for (const playerId of room.players.keys()) {
    const view = lieDetector.viewFor(room, playerId);
    for (const choice of view.choices) {
      assert.equal("authors" in choice, false);
      assert.equal("isReal" in choice, false);
    }
    assert.equal(JSON.stringify(view).includes("Third lie"), true);
  }
  const publicView = JSON.stringify(lieDetector.publicFor(room));
  assert.equal(publicView.includes("authors"), false);
  assert.equal(publicView.includes("house"), false);
});

test("lie detector survives a three-player departure but ends at one player", () => {
  const room = makeRoom(3);
  lieDetector.init(room, "classic");

  lieDetector.onEvent(room, "p1", { type: "bluff", value: "Only lie" });
  room.players.delete("p3");
  lieDetector.onPlayerLeave(room, "p3");

  assert.equal(room.state.done, false);
  lieDetector.onEvent(room, "p2", { type: "bluff", value: "Other lie" });
  assert.equal(room.state.phase, "vote");
  assert.ok(room.state.choices.length >= 3);

  room.players.delete("p2");
  room.players.get("p1").connected = false;
  const result = lieDetector.onPlayerLeave(room, "p2");
  assert.equal(result, "results");
  assert.equal(room.state.done, true);
});
