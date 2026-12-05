import { activePlayers, configFor, failure } from "./shared.js";

const COLS = 7;
const ROWS = 6;
const CELLS = COLS * ROWS;
const MAX_TIMEOUTS = 3;

const MODES = {
  connect4: {
    label: "Connect 4",
    description: "Drop a disc, line up four. Best of three.",
    turnMs: 30_000,
    revealMs: 1_500,
    rounds: 3,
    winsNeeded: 2,
  },
  ultimate: {
    label: "Ultimate",
    description: "Tic-tac-toe on nine boards; your move picks the next board",
    turnMs: 45_000,
    revealMs: 1_500,
    rounds: 1,
    winsNeeded: 1,
  },
};

const DIRECTIONS = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

const SUB_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function markOf(state, playerId) {
  if (state.marks.X === playerId) return "X";
  if (state.marks.O === playerId) return "O";
  return null;
}

function emptyBoards() {
  return Array.from({ length: 9 }, () => Array(9).fill(null));
}

function lineThrough(grid, index, row, col, mark) {
  for (const [deltaRow, deltaCol] of DIRECTIONS) {
    const cells = [index];
    for (const sign of [1, -1]) {
      let nextRow = row + deltaRow * sign;
      let nextCol = col + deltaCol * sign;
      while (
        nextRow >= 0 &&
        nextRow < ROWS &&
        nextCol >= 0 &&
        nextCol < COLS &&
        grid[nextRow * COLS + nextCol] === mark
      ) {
        cells.push(nextRow * COLS + nextCol);
        nextRow += deltaRow * sign;
        nextCol += deltaCol * sign;
      }
    }
    if (cells.length >= 4) return cells.sort((left, right) => left - right);
  }
  return null;
}

function subBoardWinner(cells) {
  for (const [a, b, c] of SUB_LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[b] === cells[c]) {
      return cells[a];
    }
  }
  return null;
}

function metaLine(meta) {
  for (const line of SUB_LINES) {
    const [a, b, c] = line;
    if (
      meta[a] &&
      meta[a] !== "draw" &&
      meta[a] === meta[b] &&
      meta[b] === meta[c]
    ) {
      return line;
    }
  }
  return null;
}

function boardPlayable(state, index) {
  if (!state.meta || state.meta[index]) return false;
  return Boolean(state.grid[index]?.some((cell) => !cell));
}

function startRound(room, state) {
  const config = configFor(MODES, state.modeKey);
  state.round += 1;
  state.phase = "turn";
  state.turnIndex = 0;
  state.lastMove = null;
  state.roundOver = false;
  state.roundWinnerId = null;
  state.winCells = [];
  state.winnerBoards = [];
  state.forcedBoard = null;
  state.marks = { X: state.turnOrder[0], O: state.turnOrder[1] };
  state.timeouts = {
    [state.turnOrder[0]]: 0,
    [state.turnOrder[1]]: 0,
  };
  if (state.modeKey === "ultimate") {
    state.grid = emptyBoards();
    state.meta = Array(9).fill(null);
  } else {
    state.grid = Array(CELLS).fill(null);
    state.meta = null;
  }
  state.endsAt = Date.now() + config.turnMs;
}

function applyConnect4(state, playerId, column) {
  if (!Number.isInteger(column) || column < 0 || column >= COLS) {
    throw failure("invalid_column", "Pick a column on the board");
  }
  const mark = markOf(state, playerId);
  let landing = -1;
  for (let row = ROWS - 1; row >= 0; row -= 1) {
    const index = row * COLS + column;
    if (!state.grid[index]) {
      landing = index;
      break;
    }
  }
  if (landing < 0) throw failure("column_full", "That column is full");

  const row = Math.floor(landing / COLS);
  state.grid[landing] = mark;
  state.lastMove = { playerId, cell: column, index: landing, row };

  const line = lineThrough(state.grid, landing, row, column, mark);
  if (line) {
    state.roundOver = true;
    state.roundWinnerId = playerId;
    state.winCells = line;
  } else if (state.grid.every(Boolean)) {
    state.roundOver = true;
    state.roundWinnerId = null;
  }
}

function applyUltimate(state, playerId, boardIndex, cellIndex) {
  if (!Number.isInteger(boardIndex) || boardIndex < 0 || boardIndex > 8) {
    throw failure("invalid_board", "Pick one of the nine boards");
  }
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex > 8) {
    throw failure("invalid_cell", "Pick a square in that board");
  }
  if (state.forcedBoard !== null && boardIndex !== state.forcedBoard) {
    throw failure(
      "forced_board",
      `The last move sends you to board ${state.forcedBoard + 1}`,
    );
  }
  if (state.meta[boardIndex]) {
    throw failure("board_closed", "That board is already decided");
  }
  if (state.grid[boardIndex][cellIndex]) {
    throw failure("cell_taken", "That square is already taken");
  }

  const mark = markOf(state, playerId);
  state.grid[boardIndex][cellIndex] = mark;
  state.lastMove = { playerId, board: boardIndex, cell: cellIndex };

  const sub = subBoardWinner(state.grid[boardIndex]);
  if (sub) {
    state.meta[boardIndex] = sub;
  } else if (state.grid[boardIndex].every(Boolean)) {
    state.meta[boardIndex] = "draw";
  }

  const line = metaLine(state.meta);
  if (line) {
    state.roundOver = true;
    state.roundWinnerId = playerId;
    state.winnerBoards = line;
  } else if (state.meta.every(Boolean)) {
    state.roundOver = true;
    state.roundWinnerId = null;
  }

  state.forcedBoard = boardPlayable(state, cellIndex) ? cellIndex : null;
}

function finishRound(room, state) {
  const config = configFor(MODES, state.modeKey);
  if (state.roundWinnerId) {
    state.wins[state.roundWinnerId] = (state.wins[state.roundWinnerId] || 0) + 1;
    room.scores[state.roundWinnerId] =
      Number(room.scores[state.roundWinnerId] || 0) + 1;
  }

  const [first, second] = state.turnOrder;
  const firstWins = state.wins[first] || 0;
  const secondWins = state.wins[second] || 0;
  const decided =
    (state.roundWinnerId &&
      (state.wins[state.roundWinnerId] || 0) >= config.winsNeeded) ||
    state.round >= config.rounds;

  if (decided) {
    state.done = true;
    state.phase = "results";
    state.matchWinnerId =
      firstWins === secondWins ? null : firstWins > secondWins ? first : second;
    return "results";
  }

  state.turnOrder = [state.turnOrder[1], state.turnOrder[0]];
  startRound(room, state);
  return undefined;
}

function snapshot(room, state) {
  const config = configFor(MODES, state.modeKey);
  const turnPlayerId = state.turnOrder[state.turnIndex] || null;
  return {
    phase: state.phase,
    mode: state.modeKey,
    round: state.round,
    rounds: state.rounds,
    marks: state.marks,
    turnPlayerId,
    turnName: room.players.get(turnPlayerId)?.name || "",
    forcedBoard: state.modeKey === "ultimate" ? state.forcedBoard : null,
    grid: state.grid,
    meta: state.meta,
    lastMove: state.lastMove,
    winCells: state.winCells,
    winnerBoards: state.winnerBoards,
    roundWinnerId: state.roundWinnerId,
    matchWinnerId: state.matchWinnerId,
    wins: state.turnOrder.map((playerId) => ({
      playerId,
      name: room.players.get(playerId)?.name || "Player",
      wins: state.wins[playerId] || 0,
    })),
    timeouts: state.timeouts[turnPlayerId] || 0,
    maxTimeouts: MAX_TIMEOUTS,
    turnMs: config.turnMs,
  };
}

const gridDuel = {
  id: "grid-duel",
  name: "Grid Duel",
  description:
    "One board, two players. Connect 4 or Ultimate Tic-Tac-Toe, no teammates required.",
  emoji: "⭕",
  accent: "honey",
  tag: "Strategy",
  minPlayers: 2,
  maxPlayers: 2,
  modes: MODES,

  init(room, mode) {
    const modeKey = mode in MODES ? mode : "connect4";
    room.mode = modeKey;
    const order = [...room.players.keys()].slice(0, 2);
    const config = configFor(MODES, modeKey);
    const state = {
      modeKey,
      phase: "turn",
      round: 0,
      rounds: config.rounds,
      turnOrder: order,
      turnIndex: 0,
      marks: {},
      grid: modeKey === "ultimate" ? emptyBoards() : Array(CELLS).fill(null),
      meta: modeKey === "ultimate" ? Array(9).fill(null) : null,
      wins: {},
      timeouts: {},
      lastMove: null,
      roundOver: false,
      roundWinnerId: null,
      matchWinnerId: null,
      winCells: [],
      winnerBoards: [],
      forcedBoard: null,
      done: false,
      endsAt: null,
    };
    room.state = state;
    if (order.length === 2) startRound(room, state);
    else state.endsAt = Date.now() + config.turnMs;
    return state;
  },

  onEvent(room, playerId, event) {
    const state = room.state;
    if (!state || state.done) return "results";
    if (state.phase !== "turn") {
      throw failure("not_your_phase", "Wait for the board to settle");
    }
    if (state.turnOrder[state.turnIndex] !== playerId) {
      throw failure("not_your_turn", "It is not your turn");
    }
    if (!state.marks.X || !state.marks.O) {
      throw failure("not_enough_players", "A duel needs exactly two players");
    }

    state.timeouts[playerId] = 0;

    if (state.modeKey === "connect4") {
      if (event.type !== "place") throw failure("unknown_event", "Unknown move");
      applyConnect4(state, playerId, Number(event.cell));
    } else {
      if (event.type !== "place") throw failure("unknown_event", "Unknown move");
      applyUltimate(state, playerId, Number(event.board), Number(event.cell));
    }

    state.turnIndex = state.turnIndex === 0 ? 1 : 0;
    state.phase = "reveal";
    state.endsAt = Date.now() + configFor(MODES, state.modeKey).revealMs;
    return undefined;
  },

  onPhaseEnd(room) {
    const state = room.state;
    if (!state || state.done) return "results";

    if (state.phase === "reveal") {
      if (state.roundOver) return finishRound(room, state);
      state.phase = "turn";
      state.endsAt = Date.now() + configFor(MODES, state.modeKey).turnMs;
      return undefined;
    }

    const turnPlayerId = state.turnOrder[state.turnIndex];
    const waitMs = configFor(MODES, state.modeKey).turnMs;
    state.timeouts[turnPlayerId] = (state.timeouts[turnPlayerId] || 0) + 1;

    if (state.timeouts[turnPlayerId] >= MAX_TIMEOUTS) {
      const opponentId = state.turnOrder[state.turnIndex === 0 ? 1 : 0];
      state.done = true;
      state.phase = "results";
      state.roundOver = true;
      state.roundWinnerId = opponentId;
      state.matchWinnerId = opponentId;
      room.scores[opponentId] = Number(room.scores[opponentId] || 0) + 1;
      return "results";
    }

    state.turnIndex = state.turnIndex === 0 ? 1 : 0;
    state.phase = "turn";
    state.endsAt = Date.now() + waitMs;
    return undefined;
  },

  onPlayerLeave(room) {
    const state = room.state;
    if (!state || state.done) return;
    const remaining = activePlayers(room);
    if (remaining.length >= 2) return;

    state.done = true;
    state.phase = "results";
    if (remaining.length === 1) {
      const survivorId = remaining[0].id;
      state.matchWinnerId = survivorId;
      room.scores[survivorId] = Number(room.scores[survivorId] || 0) + 1;
    }
    return "results";
  },

  viewFor(room, viewerId) {
    const state = room.state;
    const data = snapshot(room, state);
    return {
      ...data,
      you: markOf(state, viewerId),
      isYourTurn:
        Boolean(data.turnPlayerId) &&
        data.turnPlayerId === viewerId &&
        state.phase === "turn",
    };
  },

  publicFor(room) {
    return snapshot(room, room.state);
  },
};

export default gridDuel;
