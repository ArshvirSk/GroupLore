"use client";

import type { RoomView } from "@/stores/roomStore";

type Mark = "X" | "O";
type Sender = (type: string, data?: Record<string, unknown>) => void;

export type GridDuelView = {
  phase: "turn" | "reveal" | "results";
  mode: "connect4" | "ultimate";
  round: number;
  rounds: number;
  marks: Partial<Record<Mark, string>>;
  turnPlayerId: string | null;
  turnName: string;
  forcedBoard: number | null;
  grid: (Mark | null)[] | (Mark | null)[][];
  meta: (Mark | "draw" | null)[] | null;
  lastMove: { board?: number; cell: number; index?: number; row?: number } | null;
  winCells: number[];
  winnerBoards: number[];
  roundWinnerId: string | null;
  wins: { playerId: string; name: string; wins: number }[];
  timeouts: number;
  maxTimeouts: number;
  turnMs: number;
  you?: Mark | null;
  isYourTurn?: boolean;
};

const MARK_COLOR: Record<Mark, string> = { X: "#00B8D9", O: "#FF5C8A" };
const COLUMNS = 7;
const ROWS = 6;

function MarkGlyph({ mark, size = "text-base" }: { mark: Mark; size?: string }) {
  return (
    <span
      className={`font-display font-bold leading-none ${size}`}
      style={{ color: MARK_COLOR[mark] }}
    >
      {mark === "X" ? "✕" : "◯"}
    </span>
  );
}

function Connect4({
  view,
  canPlay,
  send,
}: {
  view: GridDuelView;
  canPlay: boolean;
  send: Sender;
}) {
  const cells = view.grid as (Mark | null)[];

  return (
    <div className="party-card p-2 sm:p-3">
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {Array.from({ length: COLUMNS }, (_, column) => (
          <button
            key={column}
            type="button"
            disabled={!canPlay || Boolean(cells[column])}
            onClick={() => send("place", { cell: column })}
            aria-label={`Drop in column ${column + 1}`}
            className="flex flex-col gap-1 rounded-xl p-0.5 transition enabled:hover:bg-cream disabled:cursor-default sm:gap-1.5"
          >
            {Array.from({ length: ROWS }, (_, row) => {
              const index = row * COLUMNS + column;
              const mark = cells[index];
              const won = view.winCells.includes(index);
              return (
                <span
                  key={row}
                  className={`aspect-square w-full rounded-full border-2 ${
                    won ? "border-ink" : "border-transparent"
                  } ${mark ? "" : "bg-cream"}`}
                  style={mark ? { background: MARK_COLOR[mark] } : undefined}
                />
              );
            })}
          </button>
        ))}
      </div>
    </div>
  );
}

function Ultimate({
  view,
  canPlay,
  send,
}: {
  view: GridDuelView;
  canPlay: boolean;
  send: Sender;
}) {
  const boards = view.grid as (Mark | null)[][];
  const meta = view.meta || [];
  const freeChoice = view.forcedBoard === null;

  return (
    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
      {boards.map((cells, boardIndex) => {
        const decided = meta[boardIndex] || null;
        const active =
          canPlay && !decided && (freeChoice || view.forcedBoard === boardIndex);
        const winning = view.winnerBoards.includes(boardIndex);

        return (
          <div
            key={boardIndex}
            className={`relative rounded-2xl p-1 transition ${
              active ? "bg-mint/50 ring-2 ring-ink" : "bg-cream"
            } ${winning ? "ring-2 ring-[#B83232]" : ""}`}
          >
            <div className="grid grid-cols-3 gap-0.5 sm:gap-1">
              {cells.map((mark, cellIndex) => (
                <button
                  key={cellIndex}
                  type="button"
                  disabled={!active || Boolean(mark)}
                  onClick={() => send("place", { board: boardIndex, cell: cellIndex })}
                  aria-label={`Board ${boardIndex + 1}, square ${cellIndex + 1}`}
                  className={`flex aspect-square items-center justify-center rounded-lg bg-white disabled:cursor-default ${
                    active && !mark ? "hover:bg-mint/40" : ""
                  }`}
                >
                  {mark ? <MarkGlyph mark={mark} /> : null}
                </button>
              ))}
            </div>
            {decided ? (
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-white/85">
                {decided === "draw" ? (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                    draw
                  </span>
                ) : (
                  <MarkGlyph mark={decided} size="text-3xl" />
                )}
              </span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default function GridDuelGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: GridDuelView;
  send: Sender;
}) {
  const youId = room.you?.id || null;
  const myMark = view.you || null;
  const canPlay = Boolean(view.isYourTurn);
  const myWins = view.wins.find((entry) => entry.playerId === youId)?.wins || 0;
  const theirWins = view.wins.find((entry) => entry.playerId !== youId)?.wins || 0;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
        <span>
          Round {view.round} of {view.rounds}
        </span>
        <span>
          {myMark === "X" ? "You are ✕" : myMark === "O" ? "You are ◯" : "Spectating"} ·{" "}
          {myWins}–{theirWins}
        </span>
      </div>

      <div className="party-card p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
          {view.roundWinnerId
            ? "Round over"
            : canPlay
              ? "Your turn"
              : `${view.turnName} is thinking`}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {view.wins.map((entry) => (
            <span
              key={entry.playerId}
              className={`rounded-full px-3 py-1 text-sm font-semibold text-ink ${
                entry.playerId === youId ? "bg-mint/60" : "bg-cream"
              }`}
            >
              {entry.name} · {entry.wins}
            </span>
          ))}
        </div>
        {view.mode === "ultimate" && canPlay ? (
          <p className="mt-2 text-xs font-semibold text-ink-soft">
            {view.forcedBoard === null
              ? "Free choice: play anywhere"
              : `Your move sends them to board ${view.forcedBoard + 1}`}
          </p>
        ) : null}
        {view.timeouts > 0 ? (
          <p className="mt-2 text-xs font-bold text-[#B83232]">
            {Math.max(1, view.maxTimeouts - view.timeouts)}{" "}
            {view.maxTimeouts - view.timeouts === 1 ? "timeout" : "timeouts"} left before
            a forfeit
          </p>
        ) : null}
      </div>

      {view.mode === "connect4" ? (
        <Connect4 view={view} canPlay={canPlay} send={send} />
      ) : (
        <Ultimate view={view} canPlay={canPlay} send={send} />
      )}

      <p className="px-1 text-center text-xs font-semibold text-ink-soft">
        {Math.round(view.turnMs / 1000)}s per turn ·{" "}
        {view.mode === "connect4"
          ? "first to two rounds wins the duel"
          : "three boards in a row wins"}
      </p>
    </div>
  );
}
