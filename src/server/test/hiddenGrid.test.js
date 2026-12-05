import assert from "node:assert/strict";
import test from "node:test";
import { autoBalance } from "../engine/teams.js";
import hiddenGrid from "../games/hiddenGrid.js";

function makeRoom(count) {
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
    mode: "classic",
    scores: Object.fromEntries([...players.keys()].map((id) => [id, 0])),
    teams: autoBalance([...players.keys()], 2),
    state: null,
  };
}

function placeBoth(room) {
  const state = room.state;
  hiddenGrid.onEvent(room, state.sides[0].playerIds[0], { type: "place", auto: true });
  hiddenGrid.onEvent(room, state.sides[1].playerIds[0], { type: "place", auto: true });
  return state;
}

function sideOf(state, playerId) {
  return state.sides.find((side) => side.playerIds.includes(playerId));
}

test("hidden grid places fleets and starts the battle", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");

  assert.equal(state.phase, "place");
  assert.equal(state.size, 10);
  assert.equal(state.sides.length, 2);
  assert.equal(state.sides[0].playerIds.length, 1);
  assert.equal(hiddenGrid.viewFor(room, "p1").myShips.length, 0);

  placeBoth(room);
  assert.equal(state.phase, "battle");
  assert.equal(state.sides[0].ships.length, 5);
  assert.equal(state.sides[1].ships.length, 5);
});

test("hidden grid rejects a malformed fleet", () => {
  const room = makeRoom(2);
  hiddenGrid.init(room, "classic");

  assert.throws(
    () =>
      hiddenGrid.onEvent(room, "p1", {
        type: "place",
        ships: [{ length: 2, cells: [0, 1] }],
      }),
    /fleet/i,
  );
  assert.throws(
    () =>
      hiddenGrid.onEvent(room, "p1", {
        type: "place",
        ships: [
          { length: 5, cells: [0, 1, 2, 3, 4] },
          { length: 4, cells: [5, 6, 7, 8] },
          { length: 3, cells: [10, 11, 12] },
          { length: 3, cells: [20, 21, 22] },
          { length: 2, cells: [30, 31, 32] },
        ],
      }),
    /length/i,
  );
  assert.throws(
    () =>
      hiddenGrid.onEvent(room, "p1", {
        type: "place",
        ships: [
          { length: 5, cells: [0, 1, 2, 3, 4] },
          { length: 4, cells: [5, 6, 7, 8] },
          { length: 3, cells: [10, 11, 12] },
          { length: 3, cells: [20, 21, 22] },
          { length: 2, cells: [30, 41] },
        ],
      }),
    /straight/i,
  );
});

test("hidden grid alternates shots and tracks hits, misses and sinks", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");
  placeBoth(room);

  const first = state.sides[0].playerIds[0];
  const second = state.sides[1].playerIds[0];
  const firstSide = state.sides[0];
  const secondSide = state.sides[1];
  const targetShip = secondSide.ships.find((ship) => ship.length === 2);
  const missCell = [...Array(100).keys()].find((cell) => !firstSide.grid[cell]);

  assert.throws(
    () => hiddenGrid.onEvent(room, second, { type: "fire", cell: targetShip.cells[0] }),
    /other side/i,
  );

  hiddenGrid.onEvent(room, first, { type: "fire", cell: targetShip.cells[0] });
  assert.equal(firstSide.fired[targetShip.cells[0]].hit, true);
  assert.equal(state.turn, 1);

  assert.throws(
    () => hiddenGrid.onEvent(room, first, { type: "fire", cell: missCell }),
    /other side/i,
  );

  hiddenGrid.onEvent(room, second, { type: "fire", cell: missCell });
  assert.equal(secondSide.fired[missCell].hit, false);
  assert.equal(state.turn, 0);

  hiddenGrid.onEvent(room, first, { type: "fire", cell: targetShip.cells[1] });
  const view = hiddenGrid.viewFor(room, first);
  const sunk = view.targeting.find(
    (shot) => shot.cell === targetShip.cells[1],
  );
  assert.equal(sunk.sunk, targetShip.id);
  assert.equal(view.targeting.filter((shot) => shot.hit).length, 2);
  assert.equal(state.shots.length, 3);
});

test("hidden grid rejects a cell that side already fired at", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");
  placeBoth(room);

  const first = state.sides[0].playerIds[0];
  const second = state.sides[1].playerIds[0];
  hiddenGrid.onEvent(room, first, { type: "fire", cell: 0 });
  hiddenGrid.onEvent(room, second, { type: "fire", cell: 0 });
  hiddenGrid.onEvent(room, first, { type: "fire", cell: 1 });

  assert.throws(
    () => hiddenGrid.onEvent(room, second, { type: "fire", cell: 0 }),
    /already fired/i,
  );
  assert.equal(state.shots.length, 3);
});

test("hidden grid ends when a fleet is sunk and scores both sides", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");
  placeBoth(room);

  const shooter = state.sides[0].playerIds[0];
  const defender = state.sides[1].playerIds[0];
  for (const ship of state.sides[1].ships) {
    for (const cell of ship.cells) {
      if (state.done) break;
      hiddenGrid.onEvent(room, shooter, { type: "fire", cell });
      if (!state.done) hiddenGrid.onPhaseEnd(room);
    }
  }

  assert.equal(state.done, true);
  assert.equal(state.winnerSide, state.sides[0].teamId);
  assert.equal(room.scores[shooter], 300);
  assert.equal(room.scores[defender], 0);
});

test("hidden grid shares a fleet between 2v2 teammates and rotates the shot", () => {
  const room = makeRoom(4);
  const state = hiddenGrid.init(room, "classic");
  const side = state.sides[0];

  assert.equal(side.playerIds.length, 2);
  hiddenGrid.onEvent(room, side.playerIds[0], { type: "place", auto: true });
  hiddenGrid.onEvent(room, state.sides[1].playerIds[0], { type: "place", auto: true });

  assert.equal(state.phase, "battle");
  assert.equal(hiddenGrid.viewFor(room, side.playerIds[1]).myShips.length, 5);

  hiddenGrid.onEvent(room, side.playerIds[0], { type: "fire", cell: 0 });
  hiddenGrid.onEvent(room, state.sides[1].playerIds[0], { type: "fire", cell: 1 });

  assert.equal(hiddenGrid.viewFor(room, side.playerIds[1]).canFire, true);
  assert.throws(
    () => hiddenGrid.onEvent(room, side.playerIds[0], { type: "fire", cell: 2 }),
    /teammate/i,
  );
});

test("hidden grid never exposes unfired ship cells", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");
  placeBoth(room);

  const shooter = state.sides[0].playerIds[0];
  const defender = state.sides[1].playerIds[0];
  const defenderShips = state.sides[1].ships;
  const publicView = hiddenGrid.publicFor(room);

  assert.deepEqual(publicView.recent, []);
  for (const side of publicView.sides) {
    assert.deepEqual(
      Object.keys(side).sort(),
      ["color", "id", "name", "players", "ready", "shipsRemaining"],
    );
  }
  assert.equal(JSON.stringify(publicView).includes('"grid"'), false);
  assert.equal(JSON.stringify(publicView).includes('"ships"'), false);

  hiddenGrid.onEvent(room, shooter, { type: "fire", cell: defenderShips[0].cells[0] });
  hiddenGrid.onEvent(room, defender, { type: "fire", cell: 55 });
  const defenderView = hiddenGrid.viewFor(room, defender);
  const exposed = new Set(defenderView.targeting.map((shot) => shot.cell));
  const defenderFired = new Set(Object.keys(state.sides[1].fired).map(Number));
  const allFired = new Set([
    ...defenderFired,
    ...Object.keys(state.sides[0].fired).map(Number),
  ]);

  assert.equal("ships" in defenderView, false);
  assert.equal("grid" in defenderView, false);

  for (const ship of state.sides[0].ships) {
    for (const cell of ship.cells) {
      if (defenderFired.has(cell)) continue;
      assert.equal(exposed.has(cell), false);
    }
  }
  assert.deepEqual(
    [...defenderView.targeting].map((shot) => [shot.cell, shot.hit]),
    [...defenderFired].map((cell) => [cell, state.sides[1].fired[cell].hit]),
  );

  const publicAfter = hiddenGrid.publicFor(room);
  assert.equal(publicAfter.recent.length, 2);
  assert.ok(publicAfter.recent.every((shot) => allFired.has(shot.cell)));
  assert.equal(JSON.stringify(publicAfter).includes('"myShips"'), false);
});

test("hidden grid gives the other side the win when a player leaves", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "classic");
  placeBoth(room);

  room.players.delete("p2");
  const result = hiddenGrid.onPlayerLeave(room, "p2");

  assert.equal(result, "results");
  assert.equal(state.winnerSide, sideOf(state, "p1").teamId);
  assert.equal(state.done, true);
});

test("hidden grid auto-places an idle fleet when placement times out", () => {
  const room = makeRoom(2);
  const state = hiddenGrid.init(room, "blitz");

  assert.equal(state.size, 8);
  hiddenGrid.onEvent(room, "p1", { type: "place", auto: true });
  assert.equal(state.phase, "place");

  hiddenGrid.onPhaseEnd(room);
  assert.equal(state.phase, "battle");
  assert.equal(state.sides[1].ships.length, 4);
});
