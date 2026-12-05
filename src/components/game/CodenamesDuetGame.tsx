"use client";

import type { RoomView } from "@/stores/roomStore";
import { useState } from "react";

type Sender = (type: string, data?: Record<string, unknown>) => void;

type CardView = {
  index: number;
  word: string;
  revealed: boolean;
  color: string | null;
};

export type CodenamesDuetView = {
  phase: "clue" | "guess" | "result" | "results";
  board: CardView[];
  found: number;
  targetCount: number;
  tokens: number;
  tokensMax: number;
  clue: { word: string; number: number } | null;
  key: string[] | null;
  partnerName: string;
  turnName: string;
  canClue: boolean;
  canGuess: boolean;
  last: { index: number; word: string; color: string } | null;
  reason: string | null;
  won: boolean | null;
  clueMs: number;
  guessMs: number;
};

const WORD_TONE: Record<string, string> = {
  target: "bg-mint text-ink",
  assassin: "bg-ink text-cream",
  neutral: "bg-cream text-ink-soft",
};

function cardTone(card: CardView, key: string | undefined) {
  if (card.revealed) return WORD_TONE[card.color || "neutral"];
  if (key === "target") return "bg-mint/45 text-ink";
  if (key === "assassin") return "bg-coral/30 text-ink";
  return "bg-white text-ink";
}

export default function CodenamesDuetGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: CodenamesDuetView;
  send: Sender;
}) {
  const [word, setWord] = useState("");
  const [number, setNumber] = useState(2);

  const last = view.last;
  const outcome =
    view.won === true
      ? "Every agent found"
      : view.reason === "assassin"
        ? "An assassin got you"
        : view.reason === "player_left"
          ? "Your partner left"
          : "The tokens ran out";

  const status =
    view.phase === "results"
      ? outcome
      : view.canClue
        ? "Your clue"
        : view.canGuess
          ? view.clue
            ? `Clue: ${view.clue.word} · ${view.clue.number}`
            : "Pick a word"
          : `${view.turnName || view.partnerName} is thinking`;

  return (
    <div className="space-y-4">
      <div className="party-card p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
          {status}
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs font-bold text-ink">
          <span className="rounded-full bg-cream px-3 py-1">
            {view.found}/{view.targetCount} words
          </span>
          <span className="rounded-full bg-cream px-3 py-1">
            {view.tokens}/{view.tokensMax} tokens
          </span>
          <span className="rounded-full bg-cream px-3 py-1">
            {view.canClue ? "You clue" : view.canGuess ? "You guess" : "Waiting"}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1.5">
        {view.board.map((card) => {
          const key = view.key?.[card.index];
          const tappable = view.canGuess && !card.revealed;
          return (
            <button
              key={card.index}
              type="button"
              disabled={!tappable}
              onClick={() => send("guess", { index: card.index })}
              className={`flex min-h-16 flex-col items-center justify-center rounded-xl border border-ink/10 px-1 text-[10px] font-bold uppercase leading-tight ${cardTone(
                card,
                key,
              )} ${tappable ? "hover:ring-2 hover:ring-ink/40" : ""}`}
            >
              <span>{card.word}</span>
              {!card.revealed && key && key !== "neutral" ? (
                <span className="mt-1 text-[8px] opacity-70">
                  {key === "assassin" ? "avoid" : "target"}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {view.phase === "clue" && view.canClue ? (
        <div className="party-card p-4">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">
            Give a one-word clue
          </p>
          <p className="mt-1 text-xs font-semibold text-ink-soft">
            Only you can see your key — your partner just sees the board.
          </p>
          <div className="mt-3 flex gap-2">
            <input
              value={word}
              maxLength={30}
              onChange={(event) => setWord(event.target.value)}
              placeholder="One word"
              className="min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 py-2 text-sm font-semibold text-ink"
            />
            <input
              type="number"
              min={1}
              max={9}
              value={number}
              onChange={(event) => setNumber(Number(event.target.value))}
              aria-label="Number"
              className="w-16 rounded-xl border border-ink/15 bg-white px-2 py-2 text-center text-sm font-semibold text-ink"
            />
          </div>
          <button
            type="button"
            disabled={!word.trim()}
            onClick={() => send("clue", { word, number })}
            className="mt-3 w-full rounded-xl bg-ink px-4 py-2 text-sm font-bold text-cream disabled:opacity-40"
          >
            Give clue
          </button>
        </div>
      ) : null}

      {view.canGuess ? (
        <div className="party-card p-4 text-center">
          <p className="text-sm font-semibold text-ink-soft">
            Keep guessing while you are right. An innocent word ends the turn.
          </p>
          <button
            type="button"
            onClick={() => send("pass")}
            className="mt-3 rounded-full bg-cream px-4 py-2 text-sm font-bold text-ink"
          >
            Pass (−1 token)
          </button>
        </div>
      ) : null}

      {view.phase === "result" ? (
        <div className="party-card p-4 text-center">
          <p className="font-display text-xl font-semibold text-ink">
            {last
              ? `${last.word} was ${
                  last.color === "target"
                    ? "an agent"
                    : last.color === "assassin"
                      ? "an assassin"
                      : "innocent"
                }`
              : "No clue this turn"}
          </p>
          <p className="mt-1 text-xs font-semibold text-ink-soft">
            {view.reason === "timeout"
              ? "Time ran out · swapping roles"
              : view.reason === "pass"
                ? "Passed · swapping roles"
                : "Swapping roles"}
          </p>
        </div>
      ) : null}

      {view.phase === "results" ? (
        <div className="party-card p-5 text-center">
          <p className="font-display text-2xl font-semibold text-ink">{outcome}</p>
          <p className="mt-1 text-sm font-bold text-ink-soft">
            {view.found} of {view.targetCount} words found
          </p>
        </div>
      ) : null}

      <p className="px-1 text-center text-xs font-semibold text-ink-soft">
        {Math.round(view.clueMs / 1000)}s to clue ·{" "}
        {Math.round(view.guessMs / 1000)}s to guess · {room.players.length} players
      </p>
    </div>
  );
}
