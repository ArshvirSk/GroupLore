import { TEAM_COLORS, TEAM_NAMES } from "../engine/teams.js";
import { failure } from "./shared.js";

const MODES = {
  classic: {
    label: "Classic",
    description: "10×10 waters, five ships, one shot at a time",
    size: 10,
    fleet: [5, 4, 3, 3, 2],
    placeMs: 60_000,
    shotMs: 30_000,
  },
  blitz: {
    label: "Blitz",
    description: "8×8 waters, four ships and a faster clock",
    size: 8,
    fleet: [4, 3, 3, 2],
    placeMs: 45_000,
    shotMs: 20_000,
  },
};

function sideIndex(state, playerId) {
  return state.sides.findIndex((side) => side.playerIds.includes(playerId));
}

function roster(room, side) {
  const present = side.playerIds.filter((playerId) => room.players.has(playerId));
  return present.length ? present : side.playerIds;
}

function actingPlayerId(room, state) {
  const side = state.sides[state.turn];
  if (!side) return null;
  const players = roster(room, side);
  return players[side.pointer % players.length] || null;
}

function sidesFromRoom(room) {
  if (room.teams?.length >= 2) return room.teams.slice(0, 2);
  const ids = [...room.players.keys()];
  const half = Math.ceil(ids.length / 2) || 1;
  return [
    {
      id: "team-1",
      name: TEAM_NAMES[0],
      color: TEAM_COLORS[0],
      playerIds: ids.slice(0, half),
    },
    {
      id: "team-2",
      name: TEAM_NAMES[1],
      color: TEAM_COLORS[1],
      playerIds: ids.slice(half),
    },
  ];
}

function makeSide(team) {
  return {
    teamId: team.id,
    name: team.name,
    color: team.color,
    playerIds: [...(team.playerIds || [])],
    grid: {},
    ships: [],
    fired: {},
    ready: false,
    pointer: 0,
  };
}

function gridFromShips(ships) {
  const grid = {};
  for (const ship of ships) {
    for (const cell of ship.cells) grid[cell] = ship.id;
  }
  return grid;
}

function readFleet(size, fleet, ships) {
  if (!Array.isArray(ships) || ships.length !== fleet.length) {
    throw failure("fleet_incomplete", "Place every ship in your fleet");
  }
  const lengths = ships.map((ship) => Number(ship?.length)).sort((a, b) => a - b);
  const expected = [...fleet].sort((a, b) => a - b);
  if (lengths.join(",") !== expected.join(",")) {
    throw failure("fleet_mismatch", "That fleet does not match this mode");
  }

  const used = new Set();
  return ships.map((ship, index) => {
    const cells = Array.isArray(ship?.cells) ? ship.cells.map(Number) : [];
    if (cells.length !== Number(ship.length)) {
      throw failure("ship_length", "That ship has the wrong length");
    }
    if (
      cells.some(
        (cell) => !Number.isInteger(cell) || cell < 0 || cell >= size * size,
      )
    ) {
      throw failure("ship_off_board", "That ship is off the board");
    }
    const sorted = [...cells].sort((a, b) => a - b);
    const sameRow = sorted.every(
      (cell) => Math.floor(cell / size) === Math.floor(sorted[0] / size),
    );
    const sameColumn = sorted.every((cell) => cell % size === sorted[0] % size);
    const straight = sorted.every(
      (cell, position) => position === 0 || cell === sorted[position - 1] + 1,
    );
    if (!straight || (!sameRow && !sameColumn)) {
      throw failure("ship_shape", "Ships must be straight lines");
    }
    for (const cell of sorted) {
      if (used.has(cell)) throw failure("ship_overlap", "Ships cannot overlap");
      used.add(cell);
    }
    return {
      id: `ship-${index + 1}`,
      length: sorted.length,
      cells: sorted,
      hits: {},
    };
  });
}

function randomFleet(size, fleet, rng = Math.random) {
  const ships = [];
  const used = new Set();

  for (const [index, length] of fleet.entries()) {
    let placed = false;
    for (let tries = 0; tries < 400 && !placed; tries += 1) {
      const vertical = rng() < 0.5;
      const start = Math.floor(rng() * size * size);
      const row = Math.floor(start / size);
      const column = start % size;
      const endRow = row + (vertical ? length - 1 : 0);
      const endColumn = column + (vertical ? 0 : length - 1);
      if (endRow >= size || endColumn >= size) continue;

      const cells = Array.from(
        { length },
        (_, offset) =>
          (row + (vertical ? offset : 0)) * size +
          (column + (vertical ? 0 : offset)),
      );
      if (cells.some((cell) => used.has(cell))) continue;

      for (const cell of cells) used.add(cell);
      ships.push({
        id: `ship-${index + 1}`,
        length,
        cells,
        hits: {},
      });
      placed = true;
    }
    if (!placed) return null;
  }
  return ships;
}

function beginBattle(room, state) {
  state.phase = "battle";
  state.turn = 0;
  state.sides[0].pointer = 0;
  state.sides[1].pointer = 0;
  state.endsAt = Date.now() + MODES[state.modeKey].shotMs;
}

function finish(room, state, winnerIndex) {
  const winner = state.sides[winnerIndex];
  const loser = state.sides[1 - winnerIndex];
  const sunkByLoser = winner.ships.filter((ship) =>
    ship.cells.every((cell) => ship.hits[cell]),
  ).length;

  for (const playerId of winner.playerIds) {
    if (room.players.has(playerId)) {
      room.scores[playerId] = Number(room.scores[playerId] || 0) + 300;
    }
  }
  for (const playerId of loser.playerIds) {
    if (room.players.has(playerId)) {
      room.scores[playerId] =
        Number(room.scores[playerId] || 0) + sunkByLoser * 50;
    }
  }

  state.winnerSide = winner.teamId;
  state.done = true;
  state.phase = "results";
  state.endsAt = null;
  return "results";
}

function publicView(room, state) {
  const config = MODES[state.modeKey];
  return {
    phase: state.phase,
    mode: state.modeKey,
    size: state.size,
    fleet: state.fleet,
    ready: state.sides.filter((side) => side.ready).length,
    turnSideId: state.sides[state.turn]?.teamId || null,
    turnName: room.players.get(actingPlayerId(room, state))?.name || "",
    sides: state.sides.map((side) => ({
      id: side.teamId,
      name: side.name,
      color: side.color,
      ready: side.ready,
      players: side.playerIds.map(
        (playerId) => room.players.get(playerId)?.name || "Player",
      ),
      shipsRemaining: side.ships.filter(
        (ship) => !ship.cells.every((cell) => ship.hits[cell]),
      ).length,
    })),
    shots: state.shots.length,
    recent: state.shots.slice(-6).map((shot) => ({
      cell: shot.cell,
      hit: shot.hit,
      side: shot.side,
    })),
    winnerSide: state.winnerSide,
    placeMs: config.placeMs,
    shotMs: config.shotMs,
  };
}

const hiddenGrid = {
  id: "hidden-grid",
  name: "Hidden Grid",
  description:
    "Battleship for two, or two against two on one fleet. Find the ships before yours sink.",
  emoji: "🚢",
  accent: "teal",
  tag: "Strategy",
  teams: { count: 2, minPerTeam: 1 },
  minPlayers: 2,
  maxPlayers: 4,
  modes: MODES,

  init(room, mode) {
    const modeKey = mode in MODES ? mode : "classic";
    room.mode = modeKey;
    const config = MODES[modeKey];
    const state = {
      modeKey,
      size: config.size,
      fleet: [...config.fleet],
      phase: "place",
      sides: sidesFromRoom(room).map(makeSide),
      turn: 0,
      shots: [],
      winnerSide: null,
      done: false,
      endsAt: null,
    };
    room.state = state;
    state.endsAt = Date.now() + config.placeMs;
    return state;
  },

  onEvent(room, playerId, event) {
    const state = room.state;
    if (!state || state.done) return "results";
    const index = sideIndex(state, playerId);
    if (index < 0) throw failure("not_seated", "You are not on a side this round");

    if (state.phase === "place" && event.type === "place") {
      const side = state.sides[index];
      if (side.ready) throw failure("fleet_locked", "Your fleet is already locked in");
      const ships =
        event.auto === true
          ? randomFleet(state.size, state.fleet)
          : readFleet(state.size, state.fleet, event.ships);
      if (!ships) throw failure("fleet_failed", "Try placing the fleet again");
      side.ships = ships;
      side.grid = gridFromShips(ships);
      side.ready = true;
      if (state.sides.every((item) => item.ready)) beginBattle(room, state);
      return undefined;
    }

    if (state.phase === "battle" && event.type === "fire") {
      if (state.turn !== index) {
        throw failure("not_your_turn", "The other side is firing");
      }
      if (actingPlayerId(room, state) !== playerId) {
        throw failure("not_your_shot", "Your teammate has this shot");
      }
      const cell = Number(event.cell);
      if (!Number.isInteger(cell) || cell < 0 || cell >= state.size * state.size) {
        throw failure("invalid_cell", "Fire somewhere on the grid");
      }
      const side = state.sides[index];
      if (side.fired[cell]) {
        throw failure("already_fired", "You already fired there");
      }

      const target = state.sides[1 - index];
      const shipId = target.grid[cell] || null;
      const hit = Boolean(shipId);
      let sunk = null;
      if (shipId) {
        const ship = target.ships.find((item) => item.id === shipId);
        ship.hits[cell] = true;
        if (ship.cells.every((item) => ship.hits[item])) sunk = ship.id;
      }

      side.fired[cell] = { hit, sunk };
      side.pointer += 1;
      state.shots.push({ side: index, by: playerId, cell, hit, sunk });

      const fleetGone =
        target.ships.length > 0 &&
        target.ships.every((ship) =>
          ship.cells.every((item) => ship.hits[item]),
        );
      if (fleetGone) return finish(room, state, index);

      state.turn = 1 - index;
      state.endsAt = Date.now() + MODES[state.modeKey].shotMs;
      return undefined;
    }

    return undefined;
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";

    if (state.phase === "place") {
      for (const side of state.sides) {
        if (side.ready) continue;
        const ships = randomFleet(state.size, state.fleet);
        if (!ships) continue;
        side.ships = ships;
        side.grid = gridFromShips(ships);
        side.ready = true;
      }
      if (state.sides.every((side) => side.ready)) {
        beginBattle(room, state);
      } else {
        state.endsAt = Date.now() + 5_000;
      }
      return undefined;
    }

    state.sides[state.turn].pointer += 1;
    state.turn = 1 - state.turn;
    state.endsAt = Date.now() + MODES[state.modeKey].shotMs;
    return undefined;
  },

  onPlayerLeave(room, playerId) {
    const state = room.state;
    if (!state || state.done) return;
    for (const side of state.sides) {
      side.playerIds = side.playerIds.filter((id) => id !== playerId);
    }
    const emptySide = state.sides.findIndex(
      (side) => side.playerIds.length === 0,
    );
    if (emptySide >= 0) return finish(room, state, emptySide === 0 ? 1 : 0);
    return undefined;
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const index = sideIndex(state, viewerId);
    const data = publicView(room, state);
    if (index < 0) return { ...data, you: null };

    const mine = state.sides[index];
    const enemy = state.sides[1 - index];
    const sunk = (side) =>
      side.ships.filter((ship) => ship.cells.every((cell) => ship.hits[cell]));

    return {
      ...data,
      you: mine.teamId,
      myShips: mine.ships.map((ship) => ({
        id: ship.id,
        cells: ship.cells,
        sunk: ship.cells.every((cell) => ship.hits[cell]),
      })),
      incoming: Object.entries(enemy.fired).map(([cell, shot]) => ({
        cell: Number(cell),
        hit: shot.hit,
      })),
      targeting: Object.entries(mine.fired).map(([cell, shot]) => ({
        cell: Number(cell),
        hit: shot.hit,
        sunk: shot.sunk,
      })),
      shipsRemaining: mine.ships.length - sunk(mine).length,
      enemyRemaining: enemy.ships.length - sunk(enemy).length,
      canFire:
        state.phase === "battle" &&
        state.turn === index &&
        actingPlayerId(room, state) === viewerId,
    };
  },

  publicFor(room) {
    return publicView(room, room.state);
  },
};

export default hiddenGrid;
