import type { CSSProperties } from "react";
import type { PaceSpeed } from "../lib/practicePreferences";

const runDuration = { 10: 1280, 20: 1040, 30: 840, 40: 680, 50: 560 } satisfies Record<PaceSpeed, number>;

export function PaceDragon({ started, speed }: { started: boolean; speed: PaceSpeed }) {
  return (
    <span
      className="pace-dragon"
      data-motion={started ? "run" : "idle"}
      style={{ "--dragon-run-time": runDuration[speed] + "ms" } as CSSProperties}
    />
  );
}
