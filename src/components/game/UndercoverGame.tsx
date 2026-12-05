"use client";

import { Icon } from "@/components/ui/Icon";

import AnswerInput from "@/components/game/AnswerInput";
import PromptCard from "@/components/game/PromptCard";
import VoteButton from "@/components/game/VoteButton";
import type { RoomView } from "@/stores/roomStore";
import { motion, useReducedMotion } from "framer-motion";

type Clue = { id: string; answer: string };

type UndercoverReveal = {
  civilian: string;
  undercoverWord: string;
  undercoverId: string;
  undercoverName: string;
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
  clues: { playerId: string; name: string; answer: string }[];
  roundPoints: { playerId: string; name: string; points: number }[];
};

export type UndercoverView = {
  phase: "clue" | "discuss" | "vote" | "steal" | "reveal";
  round: number;
  rounds: number;
  mode: string;
  isUndercover: boolean;
  submitted: number;
  total: number;
  youSubmitted: boolean;
  clueMs: number;
  word: string;
  clues?: Clue[];
  discussMs?: number;
  myVote?: string | null;
  votesSubmitted?: number;
  totalVoters?: number;
  isGuessing?: boolean;
  stealMs?: number;
  reveal?: UndercoverReveal | null;
};

function Clues({ clues }: { clues: Clue[] }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {clues.map((clue, index) => (
        <div key={clue.id} className="rounded-2xl bg-white px-4 py-3 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-ink-soft">
            Clue {index + 1}
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-ink">
            {clue.answer}
          </p>
        </div>
      ))}
    </div>
  );
}

export default function UndercoverGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: UndercoverView;
  send: (type: string, data?: Record<string, unknown>) => void;
}) {
  const reduced = useReducedMotion();
  const clues = view.clues || [];

  if (view.phase === "clue") {
    return (
      <div className="space-y-4">
        <PromptCard
          kicker={view.isUndercover ? "You are the undercover" : "Your word"}
          icon={view.isUndercover ? "mask" : "key"}
        >
          {view.word}
        </PromptCard>

        {view.isUndercover ? (
          <div className="rounded-2xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm font-bold text-[#B83232]">
            Everyone else has a different but similar word. Give a clue that fits
            both, and do not get caught.
          </div>
        ) : null}

        <div className="party-card p-5">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-ink-soft">
            One word or a short clue
          </p>
          <AnswerInput
            autoFocus
            maxLength={60}
            placeholder="Your clue…"
            submitLabel="Send clue"
            disabled={view.youSubmitted}
            onSubmit={(value) => send("clue", { value })}
          />
          <div className="mt-3 flex justify-between text-xs font-bold text-ink-soft">
            <span>
              {view.submitted}/{view.total} clues in
            </span>
            <span>{Math.ceil(view.clueMs / 1000)}s</span>
          </div>
        </div>

        {view.youSubmitted ? (
          <p className="text-center text-sm font-bold text-ink-soft">
            Sent. Waiting for the room…
          </p>
        ) : null}
      </div>
    );
  }

  if (view.phase === "discuss") {
    return (
      <div className="space-y-4">
        <PromptCard kicker="Your word" icon="megaphone" compact>
          {view.word}
        </PromptCard>
        <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <span>Two similar words are in play</span>
          <span>{Math.ceil((view.discussMs || 0) / 1000)}s to argue</span>
        </div>
        <Clues clues={clues} />
        <p className="text-center text-xs font-semibold text-ink-soft">
          Clues are anonymous. The vote opens when the timer ends.
        </p>
      </div>
    );
  }

  if (view.phase === "vote") {
    return (
      <div className="space-y-4">
        <PromptCard kicker="Find the undercover" icon="search" compact>
          {view.word}
        </PromptCard>
        <Clues clues={clues} />
        <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <span>Who had the other word?</span>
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
          kicker={view.isGuessing ? "Caught — one last chance" : "The undercover was caught"}
          icon={view.isGuessing ? "key" : "mask"}
        >
          {view.isGuessing
            ? "Name the word everyone else had. Get it right and you still score."
            : "They get one guess at your word. Hold your breath."}
        </PromptCard>

        {view.isGuessing ? (
          <div className="party-card p-5">
            <AnswerInput
              autoFocus
              maxLength={60}
              placeholder="The other word…"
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
              ? "Undercover caught"
              : "The undercover escaped"}
        </p>
        <p className="mt-1 font-display text-2xl font-semibold text-ink">
          {reveal.undercoverName}
        </p>
        <p className="mt-1 text-sm font-bold text-ink-soft">
          {reveal.steal.guess
            ? reveal.steal.correct
              ? `Caught, but guessed "${reveal.civilian}" and stole the round.`
              : `Caught, and guessed "${reveal.steal.guess}" instead.`
            : reveal.caught
              ? "They could not name your word."
              : "Nobody accused them."}
        </p>
      </motion.div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-2xl bg-white p-4 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft">
            Everyone else had
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-ink">
            {reveal.civilian}
          </p>
        </div>
        <div className="rounded-2xl bg-blush/40 p-4 shadow-soft">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft">
            The undercover had
          </p>
          <p className="mt-1 font-display text-lg font-semibold text-ink">
            {reveal.undercoverWord}
          </p>
        </div>
      </div>

      <div className="party-card p-5">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
          Clues and authors
        </p>
        <div className="mt-2 space-y-2">
          {reveal.clues.map((clue) => (
            <div
              key={`${clue.playerId}-${clue.answer}`}
              className="rounded-xl bg-lavender/20 px-3 py-2 text-sm font-semibold text-ink"
            >
              <span className="font-bold">{clue.name}:</span> {clue.answer}
            </div>
          ))}
        </div>
      </div>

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
                row.playerId === reveal.undercoverId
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
