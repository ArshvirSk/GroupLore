import assert from "node:assert/strict";
import test from "node:test";
import gridDuel from "../games/gridDuel.js";

function makeRoom(mode = "connect4") {
  const players = new Map([
    ["p1", { id: "p1", name: "Player 1", connected: true, joinedAt: 0 }],
    ["p2", { id: "p2", name: "Player 2", connected: true, joinedAt: 1 }],
  ]);
  return {
    id: "session-test",
    groupId: "group-test",
    players,
    mode,
    scores: { p1: 0, p2: 0 },
    state: null,
  };
}

test("grid duel alternates turns and rejects out-of-turn drops", () => {
  const room = makeRoom("connect4");
  const state = gridDuel.init(room, "connect4");

  assert.equal(state.phase, "turn");
  assert.equal(state.modeKey, "connect4");
  assert.equal(state.turnOrder[0], "p1");
  assert.equal(state.grid.length, 42);

  assert.throws(
    () => gridDuel.onEvent(room, "p2", { type: "place", cell: 0 }),
    /not your turn/i,
  );

  gridDuel.onEvent(room, "p1", { type: "place", cell: 0 });
  assert.equal(state.grid[35], "X");
  assert.equal(state.phase, "reveal");
  gridDuel.onPhaseEnd(room);
  assert.equal(state.phase, "turn");
  assert.equal(state.turnOrder[state.turnIndex], "p2");

  gridDuel.onEvent(room, "p2", { type: "place", cell: 0 });
  assert.equal(state.grid[28], "O");
});

test("grid duel detects a connect four and starts the next round", () => {
  const room = makeRoom("connect4");
  const state = gridDuel.init(room, "connect4");

  for (let turn = 0; turn < 4; turn += 1) {
    gridDuel.onEvent(room, "p1", { type: "place", cell: 0 });
    if (state.roundOver) break;
    gridDuel.onPhaseEnd(room);
    gridDuel.onEvent(room, "p2", { type: "place", cell: 6 });
    gridDuel.onPhaseEnd(room);
  }

  assert.equal(state.roundOver, true);
  assert.equal(state.roundWinnerId, "p1");
  assert.equal(state.winCells.length, 4);

  gridDuel.onPhaseEnd(room);
  assert.equal(room.scores.p1, 1);
  assert.equal(state.round, 2);
  assert.equal(state.roundWinnerId, null);
  assert.equal(state.turnOrder[0], "p2");
});

test("grid duel rejects a full column and ends a full board on a draw", () => {
  const room = makeRoom("connect4");
  const state = gridDuel.init(room, "connect4");

  state.grid = Array(42).fill("O");
  state.grid[0] = null;
  state.timeouts = { p1: 0, p2: 0 };
  gridDuel.onEvent(room, "p1", { type: "place", cell: 0 });

  assert.equal(state.roundOver, true);
  assert.equal(state.roundWinnerId, null);
  assert.equal(state.phase, "reveal");

  gridDuel.onPhaseEnd(room);
  assert.equal(state.round, 2);

  state.grid = Array(42).fill("O");
  state.phase = "turn";
  state.turnIndex = 0;
  state.turnOrder = ["p1", "p2"];
  state.marks = { X: "p1", O: "p2" };
  state.roundOver = false;
  assert.throws(
    () => gridDuel.onEvent(room, "p1", { type: "place", cell: 0 }),
    /full/i,
  );
});

test("grid duel forces the next ultimate board and allows a free choice when it closes", () => {
  const room = makeRoom("ultimate");
  const state = gridDuel.init(room, "ultimate");

  assert.equal(state.modeKey, "ultimate");
  assert.equal(state.grid.length, 9);

  gridDuel.onEvent(room, "p1", { type: "place", board: 4, cell: 0 });
  assert.equal(state.grid[4][0], "X");
  assert.equal(state.forcedBoard, 0);
  gridDuel.onPhaseEnd(room);

  assert.throws(
    () => gridDuel.onEvent(room, "p2", { type: "place", board: 5, cell: 0 }),
    /board 1/i,
  );
  gridDuel.onEvent(room, "p2", { type: "place", board: 0, cell: 4 });
  assert.equal(state.grid[0][4], "O");

  state.grid[1] = ["X", "X", "X", null, null, null, null, null, null];
  state.forcedBoard = 1;
  gridDuel.onPhaseEnd(room);
  gridDuel.onEvent(room, "p1", { type: "place", board: 1, cell: 3 });
  assert.equal(state.meta[1], "X");
});

test("grid duel wins the ultimate board with three linked boards", () => {
  const room = makeRoom("ultimate");
  const state = gridDuel.init(room, "ultimate");

  state.meta = ["X", "X", null, null, null, null, null, null, null];
  state.grid = Array.from({ length: 9 }, () => Array(9).fill(null));
  state.grid[2] = ["X", "X", null, null, null, null, null, null, null];
  state.turnIndex = 0;
  state.phase = "turn";
  state.forcedBoard = 2;

  gridDuel.onEvent(room, "p1", { type: "place", board: 2, cell: 2 });

  assert.equal(state.meta[2], "X");
  assert.equal(state.roundOver, true);
  assert.equal(state.roundWinnerId, "p1");
  assert.deepEqual(state.winnerBoards, [0, 1, 2]);
});

test("grid duel forfeits after three timeouts", () => {
  const room = makeRoom("connect4");
  const state = gridDuel.init(room, "connect4");

  for (let pass = 0; pass < 4; pass += 1) gridDuel.onPhaseEnd(room);
  assert.equal(state.done, false);

  const result = gridDuel.onPhaseEnd(room);
  assert.equal(result, "results");
  assert.equal(state.done, true);
  assert.equal(state.matchWinnerId, "p2");
  assert.equal(room.scores.p2, 1);
});

test("grid duel gives the survivor the match when one player leaves", () => {
  const room = makeRoom("connect4");
  const state = gridDuel.init(room, "connect4");

  room.players.delete("p2");
  const result = gridDuel.onPlayerLeave(room);

  assert.equal(result, "results");
  assert.equal(state.done, true);
  assert.equal(state.matchWinnerId, "p1");
  assert.equal(room.scores.p1, 1);
});
