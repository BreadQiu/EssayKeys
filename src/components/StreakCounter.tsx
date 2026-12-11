import type { StreakHit } from "./useTypingFeedback";

export function StreakCounters({ events, onEnd }: {
  events: StreakHit[];
  onEnd: (id: number) => void;
}) {
  if (events.length === 0) return null;

  return (
    <span className="streak-counter-trail" aria-hidden="true">
      {events.map((event) => (
        <span
          key={event.id}
          className={event.count % 5 === 0 ? "streak-running streak-running-milestone" : "streak-running"}
          style={{ rotate: event.tilt + "deg" }}
          onAnimationEnd={() => onEnd(event.id)}
        >
          <span className="streak-running-label">连击</span>
          <span>x{event.count}</span>
        </span>
      ))}
    </span>
  );
}
