import assert from "node:assert/strict";
import test from "node:test";
import codenamesDuet from "../games/codenamesDuet.js";

function makeRoom() {
  const players = new Map();
  for (const id of ["p1", "p2"]) {
    players.set(id, {
      id,
      name: id === "p1" ? "Ada" : "Bo",
      connected: true,
      joinedAt: id === "p1" ? 0 : 1,
    });
  }
  return {
    id: "session-test",
    groupId: "group-test",
    players,
    mode: "standard",
    scores: { p1: 0, p2: 0 },
    teams: [],
    state: null,
  };
}

// Two keys with three shared agents: p1 finds 0-8, p2 finds 6-14.
function setup(mode = "standard") {
  const room = makeRoom();
  const state = codenamesDuet.init(room, mode);
  state.targets = {
    p1: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    p2: [6, 7, 8, 9, 10, 11, 12, 13, 14],
  };
  state.assassins = { p1: [18, 19, 20], p2: [21, 22, 23] };
  return { room, state };
}

function giveClue(room, state, number = 2) {
  codenamesDuet.onEvent(room, state.clueGiverId, {
    type: "clue",
    word: "zorp",
    number,
  });
}

function guess(room, state, index) {
  return codenamesDuet.onEvent(room, state.order.find((id) => id !== state.clueGiverId), {
    type: "guess",
    index,
  });
}

test("codenames duet builds a 25-word board and two different keys", () => {
  const room = makeRoom();
  const state = codenamesDuet.init(room, "standard");

  assert.equal(state.phase, "clue");
  assert.equal(state.board.length, 25);
  assert.equal(new Set(state.board.map((card) => card.word)).size, 25);
  assert.equal(state.tokens, 9);
  assert.deepEqual(state.foundIds, []);
  assert.notEqual(state.clueGiverId, null);

  for (const playerId of state.order) {
    assert.equal(state.targets[playerId].length, 9);
    assert.equal(state.assassins[playerId].length, 3);
    assert.equal(
      state.assassins[playerId].filter((index) =>
        state.targets[playerId].includes(index),
      ).length,
      0,
    );
  }

  const [first, second] = state.order;
  const shared = state.targets[first].filter((index) =>
    state.targets[second].includes(index),
  );
  assert.equal(shared.length, 3);
  const union = new Set([...state.targets[first], ...state.targets[second]]);
  assert.equal(union.size, 15);
  assert.equal(
    state.assassins[first].filter((index) => state.assassins[second].includes(index))
      .length,
    0,
  );

  const view = codenamesDuet.viewFor(room, state.clueGiverId);
  assert.equal(view.targetCount, 15);
  assert.equal(view.found, 0);
});

test("codenames duet only lets the clue giver give the clue", () => {
  const { room, state } = setup();
  const guesser = state.order.find((id) => id !== state.clueGiverId);

  assert.throws(
    () =>
      codenamesDuet.onEvent(room, guesser, {
        type: "clue",
        word: "zorp",
        number: 2,
      }),
    /clue giver/i,
  );
  assert.throws(
    () =>
      codenamesDuet.onEvent(room, "stranger", {
        type: "clue",
        word: "zorp",
        number: 2,
      }),
    /two players/i,
  );
});

test("codenames duet validates the clue word and number", () => {
  const { room, state } = setup();

  assert.throws(
    () =>
      codenamesDuet.onEvent(room, state.clueGiverId, {
        type: "clue",
        word: "two words",
        number: 2,
      }),
    /one word/i,
  );
  assert.throws(
    () =>
      codenamesDuet.onEvent(room, state.clueGiverId, {
        type: "clue",
        word: state.board[0].word,
        number: 2,
      }),
    /too close/i,
  );
  assert.throws(
    () =>
      codenamesDuet.onEvent(room, state.clueGiverId, {
        type: "clue",
        word: "zorp",
        number: 0,
      }),
    /number/i,
  );
});

test("codenames duet lets the guesser keep going after agents", () => {
  const { room, state } = setup();
  const giver = state.clueGiverId;
  giveClue(room, state, 3);

  assert.equal(state.phase, "guess");
  for (const index of state.targets[giver].slice(0, 4)) {
    guess(room, state, index);
  }

  assert.equal(state.foundIds.length, 4);
  assert.equal(state.tokens, 9);
  assert.equal(state.phase, "guess");
  assert.equal(state.board[state.targets[giver][0]].revealed, true);
  assert.equal(state.board[state.targets[giver][0]].color, "target");

  assert.throws(
    () => codenamesDuet.onEvent(room, giver, { type: "guess", index: 9 }),
    /guesser/i,
  );
  assert.throws(() => guess(room, state, state.targets[giver][0]), /already/i);
  assert.throws(() => guess(room, state, 99), /board/i);
});

test("codenames duet ends the turn on an innocent word and swaps roles", () => {
  const { room, state } = setup();
  const giver = state.clueGiverId;
  const guesser = state.order.find((id) => id !== giver);
  giveClue(room, state, 2);

  const innocent = state.board.find(
    (card) =>
      !state.targets[giver].includes(card.index) &&
      !state.assassins[giver].includes(card.index) &&
      !state.targets[guesser].includes(card.index),
  ).index;
  guess(room, state, innocent);

  assert.equal(state.tokens, 8);
  assert.equal(state.phase, "result");
  assert.equal(state.reason, "miss");
  assert.equal(state.last.color, "neutral");
  assert.equal(state.board[innocent].color, "neutral");

  codenamesDuet.onPhaseEnd(room);

  assert.equal(state.phase, "clue");
  assert.equal(state.clueGiverId, guesser);
  assert.equal(state.clue, null);
});

test("codenames duet loses only on an assassin from the clue giver's key", () => {
  const first = setup();
  const giver = first.state.clueGiverId;
  giveClue(first.room, first.state, 2);
  guess(first.room, first.state, first.state.assassins[giver][0]);

  assert.equal(first.state.done, true);
  assert.equal(first.state.won, false);
  assert.equal(first.state.reason, "assassin");
  assert.equal(first.state.board[first.state.assassins[giver][0]].color, "assassin");
  assert.equal(first.room.scores.p1, 0);
  assert.equal(first.room.scores.p2, 0);

  // The partner's assassin is invisible to this turn's giver, so it is just an
  // innocent word here and must not end the game.
  const second = setup();
  const partner = second.state.order.find(
    (id) => id !== second.state.clueGiverId,
  );
  giveClue(second.room, second.state, 2);
  guess(second.room, second.state, second.state.assassins[partner][0]);

  assert.equal(second.state.done, false);
  assert.equal(second.state.reason, "miss");
  assert.equal(second.state.tokens, 8);
  assert.equal(
    second.state.board[second.state.assassins[partner][0]].color,
    "neutral",
  );
});

test("codenames duet wins when the two keys' fifteen agents are found", () => {
  const { room, state } = setup();
  const first = state.clueGiverId;
  const second = state.order.find((id) => id !== first);
  giveClue(room, state, 9);

  for (const index of state.targets[first]) guess(room, state, index);
  assert.equal(state.foundIds.length, 9);
  assert.equal(state.done, false);

  // Everything left to find belongs to the partner's key, so end the turn on an
  // innocent word and let them clue.
  const innocent = state.board.find(
    (card) =>
      !card.revealed &&
      !state.targets[first].includes(card.index) &&
      !state.assassins[first].includes(card.index) &&
      !state.targets[second].includes(card.index),
  ).index;
  guess(room, state, innocent);
  codenamesDuet.onPhaseEnd(room);

  assert.equal(state.clueGiverId, second);
  giveClue(room, state, 9);
  for (const index of state.targets[second]) {
    if (!state.foundIds.includes(index)) guess(room, state, index);
  }

  assert.equal(state.done, true);
  assert.equal(state.won, true);
  assert.equal(state.reason, "all_found");
  assert.equal(state.foundIds.length, 15);
  assert.equal(room.scores.p1, 300);
  assert.equal(room.scores.p2, 300);
});

test("codenames duet loses when the shared tokens run out", () => {
  const { room, state } = setup();

  for (let turn = 0; turn < 12 && !state.done; turn += 1) {
    giveClue(room, state, 1);
    if (state.phase === "guess") {
      codenamesDuet.onEvent(
        room,
        state.order.find((id) => id !== state.clueGiverId),
        { type: "pass" },
      );
    }
    if (state.phase === "result") codenamesDuet.onPhaseEnd(room);
  }

  assert.equal(state.done, true);
  assert.equal(state.won, false);
  assert.equal(state.reason, "out_of_tokens");
  assert.equal(state.tokens, 0);
});

test("codenames duet charges a token when a phase times out", () => {
  const { room, state } = setup("tight");

  assert.equal(state.tokens, 7);
  const giver = state.clueGiverId;
  const guesser = state.order.find((id) => id !== giver);

  codenamesDuet.onPhaseEnd(room);

  assert.equal(state.tokens, 6);
  assert.equal(state.phase, "result");
  assert.equal(state.reason, "timeout");

  codenamesDuet.onPhaseEnd(room);

  assert.equal(state.phase, "clue");
  assert.equal(state.clueGiverId, guesser);
});

test("codenames duet never leaks a key through public or partner views", () => {
  const { room, state } = setup();
  giveClue(room, state, 2);

  const publicView = codenamesDuet.publicFor(room);
  assert.equal("key" in publicView, false);
  assert.equal("keys" in publicView, false);
  assert.equal("targets" in publicView, false);
  assert.equal("assassins" in publicView, false);
  assert.ok(publicView.board.every((card) => card.color === null));
  assert.equal(JSON.stringify(publicView).includes('"assassin"'), false);

  const giver = state.clueGiverId;
  const guesser = state.order.find((id) => id !== giver);

  const guesserView = codenamesDuet.viewFor(room, guesser);
  assert.equal(guesserView.key, null);
  assert.equal("keys" in guesserView, false);
  assert.equal("targets" in guesserView, false);
  assert.equal("assassins" in guesserView, false);

  const giverView = codenamesDuet.viewFor(room, giver);
  for (const card of state.board) {
    const expected = state.targets[giver].includes(card.index)
      ? "target"
      : state.assassins[giver].includes(card.index)
        ? "assassin"
        : "neutral";
    assert.equal(giverView.key[card.index], expected);
  }

  // The giver must not learn the partner's agents or assassins from their key.
  for (const index of state.targets[guesser]) {
    if (!state.targets[giver].includes(index)) {
      assert.notEqual(giverView.key[index], "target");
    }
  }
  for (const index of state.assassins[guesser]) {
    assert.notEqual(giverView.key[index], "assassin");
  }
});

test("codenames duet ends when a partner leaves", () => {
  const { room, state } = setup();

  room.players.delete("p2");
  const result = codenamesDuet.onPlayerLeave(room, "p2");

  assert.equal(result, "results");
  assert.equal(state.done, true);
  assert.equal(state.won, false);
});
