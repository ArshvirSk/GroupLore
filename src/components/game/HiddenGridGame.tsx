"use client";

import type { RoomView } from "@/stores/roomStore";
import { useState } from "react";

type Sender = (type: string, data?: Record<string, unknown>) => void;
type CellPaint = { className: string; dot?: boolean };

type SideView = {
  id: string;
  name: string;
  color: string;
  ready: boolean;
  players: string[];
  shipsRemaining: number;
};

export type HiddenGridView = {
  phase: "place" | "battle" | "results";
  mode: "classic" | "blitz";
  size: number;
  fleet: number[];
  ready: number;
  turnSideId: string | null;
  turnName: string;
  sides: SideView[];
  shots: number;
  recent: { cell: number; hit: boolean; side: number }[];
  winnerSide: string | null;
  placeMs: number;
  shotMs: number;
  you: string | null;
  myShips?: { id: string; cells: number[]; sunk: boolean }[];
  incoming?: { cell: number; hit: boolean }[];
  targeting?: { cell: number; hit: boolean; sunk: string | null }[];
  shipsRemaining?: number;
  enemyRemaining?: number;
  canFire?: boolean;
};

const HIT = "bg-[#FF5C8A]";
const SHIP = "bg-[#00B8D9]";
const WATER = "bg-cream";
const HIDDEN = "bg-white";

function Board({
  size,
  cells,
  onCell,
  label,
}: {
  size: number;
  cells: CellPaint[];
  onCell?: (cell: number) => void;
  label: string;
}) {
  return (
    <div
      aria-label={label}
      className="grid gap-0.5 rounded-xl bg-cream/60 p-1"
      style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
    >
      {cells.map((cell, index) => (
        <button
          key={index}
          type="button"
          disabled={!onCell}
          onClick={() => onCell?.(index)}
          aria-label={`${label} ${index + 1}`}
          className={`flex aspect-square items-center justify-center rounded-[3px] ${cell.className} ${
            onCell ? "hover:ring-2 hover:ring-ink/40" : ""
          }`}
        >
          {cell.dot ? (
            <span className="h-1 w-1 rounded-full bg-ink/30" />
          ) : null}
        </button>
      ))}
    </div>
  );
}

function shipCells(view: HiddenGridView, placed: { cells: number[] }[]) {
  const set = new Set<number>();
  for (const ship of placed) for (const cell of ship.cells) set.add(cell);
  return set;
}

export default function HiddenGridGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: HiddenGridView;
  send: Sender;
}) {
  const [ships, setShips] = useState<{ length: number; cells: number[] }[]>([]);
  const [horizontal, setHorizontal] = useState(true);

  const mySide = view.sides.find((side) => side.id === view.you) || null;
  const enemySide = view.sides.find((side) => side.id !== view.you) || null;
  const myTurn = view.phase === "battle" && view.turnSideId === view.you;
  const total = view.size * view.size;

  const placeNext = (cell: number) => {
    const length = view.fleet[ships.length];
    if (!length) return;
    const row = Math.floor(cell / view.size);
    const column = cell % view.size;
    if (horizontal && column + length > view.size) return;
    if (!horizontal && row + length > view.size) return;
    const cells = Array.from({ length }, (_, offset) =>
      horizontal ? cell + offset : cell + offset * view.size,
    );
    const taken = shipCells(view, ships);
    if (cells.some((candidate) => taken.has(candidate))) return;
    setShips([...ships, { length, cells }]);
  };

  const placed = mySide?.ready ? view.myShips || [] : ships;
  const placementCells: CellPaint[] = Array.from({ length: total }, (_, cell) => ({
    className: shipCells(view, placed).has(cell) ? SHIP : HIDDEN,
  }));

  const incoming = new Map((view.incoming || []).map((shot) => [shot.cell, shot]));
  const ownedShips = shipCells(view, view.myShips || []);
  const myCells: CellPaint[] = Array.from({ length: total }, (_, cell) => {
    const shot = incoming.get(cell);
    if (shot?.hit) return { className: HIT };
    if (ownedShips.has(cell)) return { className: SHIP };
    if (shot) return { className: WATER, dot: true };
    return { className: WATER };
  });

  const targeting = new Map((view.targeting || []).map((shot) => [shot.cell, shot]));
  const enemyCells: CellPaint[] = Array.from({ length: total }, (_, cell) => {
    const shot = targeting.get(cell);
    if (shot?.hit) return { className: HIT };
    if (shot) return { className: WATER, dot: true };
    return { className: HIDDEN };
  });

  if (view.phase === "place" && !mySide?.ready) {
    return (
      <div className="space-y-4">
        <div className="party-card p-4 text-center">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
            Place your fleet
          </p>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            {view.fleet[ships.length]
              ? `Next ship: ${view.fleet[ships.length]} squares`
              : "Fleet ready — lock it in"}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-1.5">
            {view.fleet.map((length, index) => (
              <span
                key={`${length}-${index}`}
                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                  index < ships.length
                    ? "bg-mint/70 text-ink"
                    : "bg-cream text-ink-soft"
                }`}
              >
                {length}
              </span>
            ))}
          </div>
        </div>

        <Board size={view.size} cells={placementCells} onCell={placeNext} label="Your waters" />

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHorizontal(!horizontal)}
            className="rounded-full bg-cream px-4 py-2 text-sm font-bold text-ink"
          >
            {horizontal ? "Horizontal ↔" : "Vertical ↕"}
          </button>
          <button
            type="button"
            onClick={() => setShips(ships.slice(0, -1))}
            disabled={ships.length === 0}
            className="rounded-full bg-cream px-4 py-2 text-sm font-bold text-ink disabled:opacity-50"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => setShips([])}
            disabled={ships.length === 0}
            className="rounded-full bg-cream px-4 py-2 text-sm font-bold text-ink disabled:opacity-50"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => send("place", { auto: true })}
            className="rounded-full bg-cream px-4 py-2 text-sm font-bold text-ink"
          >
            Random fleet
          </button>
          <button
            type="button"
            onClick={() => send("place", { ships })}
            disabled={ships.length !== view.fleet.length}
            className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-cream disabled:opacity-40"
          >
            Lock in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="party-card p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
          {view.phase === "place"
            ? "Fleet locked in"
            : myTurn
              ? "Your shot"
              : mySide && view.turnSideId === view.you
                ? "Your teammate is firing"
                : `${view.turnName} is firing`}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {view.sides.map((side) => (
            <span
              key={side.id}
              className="rounded-full bg-cream px-3 py-1 text-xs font-bold text-ink"
              style={{ boxShadow: `inset 3px 0 0 ${side.color}` }}
            >
              {side.name} · {side.shipsRemaining} ship
              {side.shipsRemaining === 1 ? "" : "s"} left
            </span>
          ))}
        </div>
        {view.phase === "place" ? (
          <p className="mt-2 text-xs font-semibold text-ink-soft">
            {view.ready}/2 fleets ready
          </p>
        ) : null}
      </div>

      {view.phase === "place" ? (
        <Board size={view.size} cells={placementCells} label="Your waters" />
      ) : (
        <>
          <div>
            <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
              Your waters · {view.shipsRemaining} left
            </p>
            <Board size={view.size} cells={myCells} label="Your waters" />
          </div>
          <div>
            <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
              {enemySide?.name || "Enemy"} waters · {view.enemyRemaining} left
            </p>
            <Board
              size={view.size}
              cells={enemyCells}
              onCell={
                view.canFire
                  ? (cell) => {
                      if (targeting.has(cell)) return;
                      send("fire", { cell });
                    }
                  : undefined
              }
              label="Enemy waters"
            />
          </div>
        </>
      )}

      <p className="px-1 text-center text-xs font-semibold text-ink-soft">
        {Math.round(view.shotMs / 1000)}s per shot · {view.shots} shot
        {view.shots === 1 ? "" : "s"} fired · {room.players.length} players
      </p>
    </div>
  );
}
