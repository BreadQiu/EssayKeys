import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { MilestoneArt } from "../lib/practicePreferences";
import type { MilestoneHit } from "./useTypingFeedback";

export function MilestoneText({ count, art }: { count?: number; art: MilestoneArt }) {
  return (
    <span className="milestone-text" data-art={art}>
      {count === undefined ? "Start!" : <><span>x</span>{count}</>}
    </span>
  );
}

export function MilestonePop({
  event,
  track,
  shift,
  onEnd,
}: {
  event: MilestoneHit;
  track: RefObject<HTMLDivElement | null>;
  shift: number;
  onEnd: (id: number) => void;
}) {
  const captionRef = useRef<HTMLSpanElement>(null);
  const [position, setPosition] = useState<CSSProperties>();
  useLayoutEffect(() => {
    const body = track.current;
    const character = body?.querySelector('[data-character-index="' + event.index + '"]');
    const caption = captionRef.current;
    if (!body || !character || !caption) return;
    const anchor = character.getBoundingClientRect();
    const trackRect = body.getBoundingClientRect();
    const halfText = caption.offsetWidth / 2;
    const center = Math.min(
      document.documentElement.clientWidth - halfText - 8,
      Math.max(halfText + 8, anchor.left + anchor.width / 2),
    );
    setPosition({
      left: center - trackRect.left,
      top: anchor.top - trackRect.top - shift - 2,
    });
  }, [event, shift, track]);

  return (
    <span
      aria-hidden="true"
      ref={captionRef}
      className="streak-pop"
      style={position}
      onAnimationEnd={(animation) => { if (animation.target === animation.currentTarget) onEnd(event.id); }}
    >
      <MilestoneText count={event.count} art={event.art} />
    </span>
  );
}
