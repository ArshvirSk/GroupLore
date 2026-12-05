"use client";

import { Icon } from "@/components/ui/Icon";

import AnswerInput from "@/components/game/AnswerInput";
import PromptCard from "@/components/game/PromptCard";
import VoteButton from "@/components/game/VoteButton";
import type { RoomView } from "@/stores/roomStore";
import { motion, useReducedMotion } from "framer-motion";

type DanceReveal = {
  move: string;
  how: string;
  category: string;
  impostorId: string;
  impostorName: string;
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

export type ImpostorDanceView = {
  phase: "perform" | "vote" | "steal" | "reveal";
  round: number;
  rounds: number;
  mode: string;
  isImpostor: boolean;
  category: string;
  performers: number;
  performMs: number;
  move: string | null;
  how?: string | null;
  hint?: string | null;
  myVote?: string | null;
  votesSubmitted?: number;
  totalVoters?: number;
  isGuessing?: boolean;
  stealMs?: number;
  reveal?: DanceReveal | null;
};

export default function ImpostorDanceGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: ImpostorDanceView;
  send: (type: string, data?: Record<string, unknown>) => void;
}) {
  const reduced = useReducedMotion();

  if (view.phase === "perform") {
    return (
      <div className="space-y-4">
        <PromptCard
          kicker={view.isImpostor ? "You are the impostor" : "Your move"}
          icon={view.isImpostor ? "mask" : "sparkles"}
        >
          {view.isImpostor ? (
            <span>
              Category: {view.category}. You do not get the move — copy whatever the
              room does.
            </span>
          ) : (
            <span>
              <span className="block font-display text-2xl">{view.move}</span>
              <span className="mt-1 block text-sm font-semibold">{view.how}</span>
            </span>
          )}
        </PromptCard>

        {view.isImpostor && view.hint ? (
          <div className="rounded-2xl border border-coral/30 bg-coral/10 px-4 py-3 text-sm font-bold text-[#B83232]">
            Vague hint: {view.hint}
          </div>
        ) : null}

        <div className="party-card p-5 text-center">
          <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">
            Stand up and perform it
          </p>
          <p className="mt-2 font-display text-lg font-semibold text-ink">
            {Math.ceil(view.performMs / 1000)}s on the clock
          </p>
          <p className="mt-2 text-sm font-semibold text-ink-soft">
            {view.isImpostor
              ? "Blend in. Do not be the obvious one."
              : "Everyone here has the same move. Watch who does not."}
          </p>
        </div>

        <p className="text-center text-xs font-semibold text-ink-soft">
          {view.performers} dancers · the vote opens when the timer ends
        </p>
      </div>
    );
  }

  if (view.phase === "vote") {
    return (
      <div className="space-y-4">
        <PromptCard kicker="Who was faking?" icon="search" compact>
          One player never saw the move.
        </PromptCard>

        <div className="flex items-center justify-between px-1 text-xs font-bold uppercase tracking-wide text-ink-soft">
          <span>Vote for the impostor</span>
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
          kicker={view.isGuessing ? "Caught — one last chance" : "The impostor was caught"}
          icon={view.isGuessing ? "key" : "mask"}
        >
          {view.isGuessing
            ? `Name the move the room had. The category was ${view.category}.`
            : "They get one guess at the move. Hold your breath."}
        </PromptCard>

        {view.isGuessing ? (
          <div className="party-card p-5">
            <AnswerInput
              autoFocus
              maxLength={60}
              placeholder="The move…"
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
              ? "Impostor caught"
              : "The impostor danced free"}
        </p>
        <p className="mt-1 font-display text-2xl font-semibold text-ink">
          {reveal.impostorName}
        </p>
        <p className="mt-1 text-sm font-bold text-ink-soft">
          {reveal.steal.guess
            ? reveal.steal.correct
              ? `Caught, but named "${reveal.move}" and stole the round.`
              : `Caught, and guessed "${reveal.steal.guess}".`
            : reveal.caught
              ? "They could not name the move."
              : "Nobody accused them."}
        </p>
      </motion.div>

      <PromptCard kicker="The move was" icon="key" compact>
        <span className="block font-display text-2xl">{reveal.move}</span>
        <span className="mt-1 block text-sm font-semibold">{reveal.how}</span>
      </PromptCard>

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
                row.playerId === reveal.impostorId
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
