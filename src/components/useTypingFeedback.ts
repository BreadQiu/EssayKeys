import { useLayoutEffect, useRef, useState } from "react";
import { playKeySound } from "../lib/audio";
import { getMilestoneTier, type MilestoneTier } from "../lib/practicePreferences";
import { playStreakSound, stopStreakSound } from "../lib/streakAudio";

export type MilestoneArt = "blue-shadow" | "purple-spark" | "gold-serif" | "red-italic";

export type StreakHit = { count: number; id: number; index: number; tilt: number };
export type MilestoneHit = { id: number; index: number; count?: number; art: MilestoneArt };

const milestoneArt = {
  5: "blue-shadow",
  10: "purple-spark",
  15: "gold-serif",
  20: "red-italic",
} satisfies Record<MilestoneTier, MilestoneArt>;

export function useTypingFeedback(
  packId: string,
  soundEnabled: boolean,
  effectsEnabled: boolean,
) {
  const count = useRef(0);
  const best = useRef(0);
  const nextId = useRef(0);
  const [hit, setHit] = useState<StreakHit | null>(null);
  const [counters, setCounters] = useState<StreakHit[]>([]);
  const [milestones, setMilestones] = useState<MilestoneHit[]>([]);

  function updateHit(index: number) {
    if (count.current < 2) {
      setHit(null);
      return null;
    }
    const next = { index, count: count.current, id: ++nextId.current, tilt: 0.5 + Math.random() * 1.5 };
    setHit(next);
    return next;
  }

  function rewind(removed: number, remaining: number) {
    count.current = Math.max(0, count.current - removed);
    updateHit(remaining - 1);
  }

  function dismissMilestone(id: number) {
    setMilestones((events) => events.filter((event) => event.id !== id));
  }

  function dismissCounter(id: number) {
    setCounters((events) => events.filter((event) => event.id !== id));
  }

  function playInsertion(text: string, target: string, startIndex: number, starting = false) {
    const newCounters: StreakHit[] = [];
    const newMilestones: MilestoneHit[] = [];
    if (effectsEnabled && starting) {
      newMilestones.push({ id: ++nextId.current, index: startIndex, art: "red-italic" });
    }
    for (const [offset, character] of Array.from(text.slice(0, target.length - startIndex)).entries()) {
      const index = startIndex + offset;
      const correct = character === target[index];
      if (!correct) stopStreakSound();
      playKeySound(correct ? "type" : "error", soundEnabled, packId);
      if (!correct) {
        count.current = 0;
        setHit(null);
        continue;
      }
      count.current += 1;
      best.current = Math.max(best.current, count.current);
      const streak = updateHit(index);
      if (!streak || !effectsEnabled) continue;
      newCounters.push(streak);
      if (streak.count % 5 === 0) {
        const art = milestoneArt[getMilestoneTier(streak.count)];
        if (streak.count % 10 === 0) playStreakSound(soundEnabled, streak.count);
        newMilestones.push({ ...streak, art });
      }
    }
    if (newCounters.length) setCounters((events) => [...events, ...newCounters]);
    if (newMilestones.length) setMilestones((events) => [...events, ...newMilestones]);
  }

  useLayoutEffect(() => {
    if (effectsEnabled) {
      count.current = 0;
      setHit(null);
    } else {
      setCounters([]);
      setMilestones([]);
    }
  }, [effectsEnabled]);

  return {
    hit: effectsEnabled ? hit : null,
    counters: effectsEnabled ? counters : [],
    milestones: effectsEnabled ? milestones : [],
    dismissCounter, dismissMilestone, best: best.current, playInsertion, rewind,
  };
}
