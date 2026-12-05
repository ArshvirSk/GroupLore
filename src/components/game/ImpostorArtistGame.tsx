"use client";

import { Icon } from "@/components/ui/Icon";

import AnswerInput from "@/components/game/AnswerInput";
import PromptCard from "@/components/game/PromptCard";
import VoteButton from "@/components/game/VoteButton";
import type { RoomView } from "@/stores/roomStore";
import { motion, useReducedMotion } from "framer-motion";
import { useRef, useState } from "react";

type Point = { x: number; y: number };
type Stroke = { id: string; color: string; width: number; points: Point[] };

type ArtistReveal = {
  word: string;
  category: string;
  fakerId: string;
  fakerName: string;
  accusedId: string | null;
  accusedName: string | null;
  caught: boolean;
  noConsensus: boolean;
  tally: { playerId: string; name: string; count: number }[];
  voters: {
    voterId: string;
    voterName: string;
    targetId: string;
    targetName: string;
  }[];
  steal: { guess: string | null; correct: boolean };
  roundPoints: { playerId: string; name: string; points: number }[];
};

export type ImpostorArtistView = {
  phase: "draw" | "vote" | "steal" | "reveal";
  round: number;
  rounds: number;
  mode: string;
  isFaker: boolean;
  category: string;
  word: string | null;
  strokes: Stroke[];
  turnName: string;
  isMyTurn: boolean;
  turnMs: number;
  turnIndex: number;
  totalTurns: number;
  myVote?: string | null;
  votesSubmitted?: number;
  totalVoters?: number;
  isGuessing?: boolean;
  stealMs?: number;
  reveal?: ArtistReveal | null;
};

function DrawingPad({
  strokes,
  canDraw,
  onStroke,
}: {
  strokes: Stroke[];
  canDraw: boolean;
  onStroke: (stroke: Stroke) => void;
}) {
  const ref = useRef<SVGSVGElement | null>(null);
  const [points, setPoints] = useState<Point[] | null>(null);

  const toPoint = (event: React.PointerEvent<SVGSVGElement>): Point => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
    };
  };

  const start = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!canDraw) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = toPoint(event);
    setPoints([point, point]);
  };

  const move = (event: React.PointerEvent<SVGSVGElement>) => {
    if (!canDraw || !points) return;
    setPoints((current) => (current ? [...current, toPoint(event)] : current));
  };

  const end = () => {
    if (!points) return;
    if (points.length >= 2) {
      onStroke({
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `s${Date.now()}`,
        color: "#23182f",
        width: 4,
        points,
      });
    }
    setPoints(null);
  };

  return (
    <svg
      ref={ref}
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      onPointerDown={start}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      className={`h-56 w-full touch-none rounded-2xl border border-border bg-white shadow-soft ${
        canDraw ? "cursor-crosshair" : "cursor-default"
      }`}
    >
      {strokes.map((stroke) => (
        <polyline
          key={stroke.id}
          points={stroke.points.map((point) => `${point.x * 100},${point.y * 100}`).join(" ")}
          fill="none"
          stroke={stroke.color}
          strokeWidth={stroke.width * 0.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {points ? (
        <polyline
          points={points.map((point) => `${point.x * 100},${point.y * 100}`).join(" ")}
          fill="none"
          stroke="#23182f"
          strokeWidth={2.4}
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  );
}

export default function ImpostorArtistGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: ImpostorArtistView;
  send: (type: string, data?: Record<string, unknown>) => void;
}) {
  const reduced = useReducedMotion();

  if (view.phase === "draw") {
    return (
      <div className="space-y-4">
        <PromptCard
          kicker={view.isFaker ? "You are the fake artist" : "The word"}
          icon={view.isFaker ? "mask" : "key"}
        >
          {view.isFaker
            ? `Category: ${view.category}. You do not know the word — add a line that fits.`
            : view.word}
        </PromptCard>

        <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <span>
            Line {view.turnIndex}/{view.totalTurns}
          </span>
          <span>
            {view.isMyTurn ? "Your turn" : `${view.turnName} is drawing`} ·{" "}
            {Math.ceil(view.turnMs / 1000)}s
          </span>
        </div>

        <DrawingPad
          strokes={view.strokes}
          canDraw={view.isMyTurn}
          onStroke={(stroke) => send("stroke", { stroke })}
        />

        <p className="text-center text-xs font-semibold text-ink-soft">
          {view.isMyTurn
            ? "Draw one continuous line, then the next player takes over."
            : "Wait for your turn. Every line stays on the board."}
        </p>
      </div>
    );
  }

  if (view.phase === "vote") {
    return (
      <div className="space-y-4">
        <PromptCard kicker="Find the fake artist" icon="search" compact>
          One player never knew the word. Who was faking?
        </PromptCard>

        <DrawingPad strokes={view.strokes} canDraw={false} onStroke={() => {}} />

        <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <span>Who was guessing?</span>
          <span>
            {view.votesSubmitted}/{view.totalVoters} voted
          </span>
        </div>

        <div className="grid gap-2">
          {room.players
            .filter((player) => player.id !== room.you?.id)
            .map((player) => (
              <VoteButton
                key={player.id}
                name={player.name}
                avatarUrl={player.avatarUrl}
                subtitle={!player.connected ? "away" : undefined}
                selected={view.myVote === player.id}
                disabled={Boolean(view.myVote) || !player.connected}
                onClick={() => send("vote", { targetPlayerId: player.id })}
              />
            ))}
        </div>

        {view.myVote ? (
          <p className="text-center text-sm font-bold text-ink-soft">
            Vote locked. Waiting for the reveal…
          </p>
        ) : null}
      </div>
    );
  }

  if (view.phase === "steal") {
    return (
      <div className="space-y-4">
        <PromptCard
          kicker={view.isGuessing ? "Caught — one last chance" : "The fake was caught"}
          icon={view.isGuessing ? "key" : "mask"}
        >
          {view.isGuessing
            ? `Name the word they were drawing. The category was ${view.category}.`
            : "They get one guess at the word. Hold your breath."}
        </PromptCard>

        {view.isGuessing ? (
          <div className="party-card p-5">
            <AnswerInput
              autoFocus
              maxLength={60}
              placeholder="The word…"
              submitLabel="Guess it"
              onSubmit={(value) => send("steal", { value })}
            />
            <p className="mt-3 text-center text-xs font-bold text-ink-soft">
              {Math.ceil((view.stealMs || 0) / 1000)}s to guess
            </p>
          </div>
        ) : (
          <p className="text-center text-sm font-bold text-ink-soft">
            Waiting for the guess…
          </p>
        )}
      </div>
    );
  }

  const reveal = view.reveal;
  if (!reveal) return null;

  return (
    <div className="space-y-4">
      <motion.div
        initial={reduced ? false : { opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`party-card p-6 text-center ${
          reveal.caught ? "bg-mint/50" : "bg-coral/15"
        }`}
      >
        <p className="text-4xl">
          {reveal.caught ? (
            <Icon name="sparkles" className="mx-auto h-10 w-10" />
          ) : (
            <Icon name="mask" className="mx-auto h-10 w-10" />
          )}
        </p>
        <p className="mt-2 text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
          {reveal.noConsensus
            ? "No consensus"
            : reveal.caught
              ? "Fake artist caught"
              : "The fake artist escaped"}
        </p>
        <p className="mt-1 font-display text-2xl font-semibold text-ink">
          {reveal.fakerName}
        </p>
        <p className="mt-1 text-sm font-bold text-ink-soft">
          {reveal.steal.guess
            ? reveal.steal.correct
              ? `Caught, but guessed "${reveal.word}" and stole the round.`
              : `Caught, and guessed "${reveal.steal.guess}".`
            : reveal.caught
              ? "They could not name the word."
              : "Nobody accused them."}
        </p>
      </motion.div>

      <PromptCard kicker="The word was" icon="key" compact>
        {reveal.word}
      </PromptCard>

      <DrawingPad strokes={view.strokes} canDraw={false} onStroke={() => {}} />

      {reveal.roundPoints.length > 0 ? (
        <div className="party-card p-5">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
            Points this round
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {reveal.roundPoints.map((entry) => (
              <span
                key={entry.playerId}
                className="rounded-full bg-mint/60 px-3 py-1 text-sm font-bold text-[#0F7F6C]"
              >
                {entry.name} +{entry.points}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="party-card p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
          Vote tally
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {reveal.tally.map((row) => (
            <span
              key={row.playerId}
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                row.playerId === reveal.fakerId
                  ? "bg-coral/20 text-[#B83232]"
                  : "bg-ink/5 text-ink-soft"
              }`}
            >
              {row.name}: {row.count}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
