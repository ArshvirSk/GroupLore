import type { NextRequest } from "next/server";
import { requireUser } from "@/server/api/auth";
import { apiJson, handleApi } from "@/server/api/http";
import { listGames } from "@/server/games/index.js";
import {
  bankStatus,
  unavailableReason,
} from "@/server/games/bankStatus.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GameModule = {
  id: string;
  name: string;
  description: string;
  emoji?: string;
  accent?: string;
  minPlayers: number;
  maxPlayers: number;
  recommendedPlayers?: number;
  playerNote?: string;
  modes: Record<string, { label?: string; description?: string }>;
};

export async function GET(request: NextRequest) {
  return handleApi(async () => {
    await requireUser(request);
    return apiJson(
      listGames().map((game: GameModule) => ({
        id: game.id,
        name: game.name,
        description: game.description,
        available: bankStatus(game.id).playable,
        unavailableReason: unavailableReason(game.id),
        emoji: game.emoji || "🎮",
        accent: game.accent || "grape",
        minPlayers: game.minPlayers,
        maxPlayers: game.maxPlayers,
        recommendedPlayers: game.recommendedPlayers || null,
        playerNote: game.playerNote || null,
        modes: Object.entries(game.modes).map(([id, config]) => ({
          id,
          label: config.label || id,
          description: config.description || "",
        })),
      })),
    );
  }, "Failed to fetch the game catalog");
}
