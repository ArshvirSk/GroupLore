"use client";

import BluffGame, { type BluffView } from "@/components/game/BluffGame";
import type { RoomView } from "@/stores/roomStore";

export default function LieDetectorGame({
  room,
  view,
  send,
}: {
  room: RoomView;
  view: BluffView;
  send: (type: string, data?: Record<string, unknown>) => void;
}) {
  return (
    <BluffGame room={room} view={view} send={send} variant="lie-detector" />
  );
}
