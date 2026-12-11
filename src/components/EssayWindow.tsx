import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import type { EssayDefinition } from "../data/essays";
import type { PaceSpeed } from "../lib/practicePreferences";
import type { MilestoneHit, StreakHit } from "./useTypingFeedback";
import { PaceDragon } from "./PaceDragon";
import { MilestonePop } from "./MilestonePop";
import { StreakCounters } from "./StreakCounter";
import type { TypedCharacter } from "../lib/typing";

type VisualLine = { start: number; end: number; top: number; bottom: number; left: number; right: number };

function measureLines(track: HTMLDivElement): VisualLine[] {
  const origin = track.getBoundingClientRect();
  if (origin.width === 0) return [];
  const lines: VisualLine[] = [];
  track.querySelectorAll<HTMLElement>("[data-character-index]").forEach((character) => {
    const rect = character.getBoundingClientRect();
    const index = Number(character.dataset.characterIndex);
    const top = rect.top - origin.top;
    const bottom = rect.bottom - origin.top;
    const left = rect.left - origin.left;
    const right = rect.right - origin.left;
    const line = lines.at(-1);
    if (line && Math.abs(line.top - top) < 5) {
      line.end = index;
      line.right = Math.max(line.right, right);
      line.bottom = Math.max(line.bottom, bottom);
    } else {
      lines.push({ start: index, end: index, top, bottom, left, right });
    }
  });
  return lines;
}

function usePaceLine(
  paceRef: RefObject<HTMLSpanElement | null>,
  progressRef: RefObject<HTMLDivElement | null>,
  totalCharacters: number,
  lines: VisualLine[],
  firstVisible: number,
  currentLineEnd: number | undefined,
  speed: PaceSpeed,
  started: boolean,
  paused: boolean,
) {
  const distance = useRef(0);

  useLayoutEffect(() => {
    if (!started) distance.current = 0;
  }, [started]);

  useLayoutEffect(() => {
    const track = paceRef.current;
    const progress = progressRef.current;
    if (!track || !progress || !lines.length || paused) return;

    function draw() {
      const lineIndex = lines.findIndex((row) => row.end + 1 >= distance.current);
      const rowIndex = Math.max(firstVisible, lineIndex < 0 ? lines.length - 1 : lineIndex);
      const line = lines[rowIndex];
      const ratio = (distance.current - line.start) / (line.end + 1 - line.start);
      Object.assign(track!.style, {
        top: line.bottom + 5 + "px",
        left: line.left + "px",
        width: (line.right - line.left) * Math.min(1, Math.max(0, ratio)) + "px",
        visibility: rowIndex >= firstVisible && rowIndex < firstVisible + 3 ? "visible" : "hidden",
      });
      track!.dataset.lineStart = String(line.start);
      const percent = Math.min(100, 100 * distance.current / Math.max(1, totalCharacters));
      progress!.style.setProperty("--dragon-progress", percent + "%");
    }

    distance.current = Math.max(distance.current, lines[firstVisible].start);
    draw();
    if (!started || currentLineEnd === undefined) return;
    const limit = currentLineEnd + 1;
    if (distance.current >= limit) return;

    let previous = performance.now();
    let frame: number;
    const advance = (now: number) => {
      const amount = Math.max(0, now - previous) * speed * 5 / 60_000;
      distance.current = Math.min(limit, distance.current + amount);
      previous = now;
      draw();
      if (distance.current < limit) frame = requestAnimationFrame(advance);
    };

    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [currentLineEnd, firstVisible, lines, paused, paceRef, progressRef, speed, started, totalCharacters]);
}

export function EssayWindow({
  essay,
  typed,
  totalCharacters,
  hit,
  counters,
  dismissCounter,
  milestones,
  dismissMilestone,
  paceEnabled,
  paceSpeed,
  started,
  paused,
}: {
  essay: EssayDefinition;
  typed: TypedCharacter[];
  totalCharacters: number;
  hit: StreakHit | null;
  counters: StreakHit[];
  dismissCounter: (id: number) => void;
  milestones: MilestoneHit[];
  dismissMilestone: (id: number) => void;
  paceEnabled: boolean;
  paceSpeed: PaceSpeed;
  started: boolean;
  paused: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const paceRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<VisualLine[]>([]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || paused) return;
    const measure = () => setLines(measureLines(track));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [essay, paused]);

  const activeIndex = lines.findIndex((line) => typed.length <= line.end);
  const activeLine = lines[activeIndex];
  const firstVisible = Math.min(Math.max(0, activeIndex - 1), Math.max(0, lines.length - 3));
  const shift = lines[firstVisible] ? lines[firstVisible].top - lines[0].top : 0;
  usePaceLine(paceRef, progressRef, totalCharacters, lines, firstVisible, activeLine?.end, paceSpeed, started, paused);

  const progress = 100 * typed.length / Math.max(1, totalCharacters);
  const percent = Math.floor(progress);
  let characterIndex = 0;
  return (
    <div className="essay-window" style={{ "--essay-offset": -shift + "px" } as CSSProperties}>
      <div className="essay-window-clip">
        <div
          ref={trackRef}
          className="essay-body essay-track"
        >
          {essay.paragraphs.map((paragraph, paragraphIndex) => {
            const hasBreak = paragraphIndex < essay.paragraphs.length - 1;
            const characters = Array.from(hasBreak ? paragraph + "\n" : paragraph);
            return (
              <p key={paragraphIndex} aria-hidden="true">
                {characters.map((character) => {
                  const index = characterIndex++;
                  const entry = typed[index];
                  const state = entry ? (entry.correct ? "correct" : "incorrect") : "pending";
                  const current = index === typed.length ? " current" : "";
                  const isLineBreak = character === "\n";
                  return (
                    <span
                      key={index}
                      className={`character ${state}${current}${isLineBreak ? " line-break" : ""}`}
                      data-character-index={index}
                    >
                      {isLineBreak ? "↵" : character}
                      {hit?.index === index && <i key={hit.id} className="streak-hit" />}
                    </span>
                  );
                })}
              </p>
            );
          })}
        </div>
      </div>
      <div className="pace-overlay" aria-hidden="true">
        <span className="pace-track" ref={paceRef} hidden={!paceEnabled || !activeLine}>
          <PaceDragon started={started} speed={paceSpeed} />
        </span>
      </div>
      <StreakCounters events={counters} onEnd={dismissCounter} />
      {milestones.map((event) => (
        <MilestonePop key={event.id} event={event} track={trackRef} shift={shift} onEnd={dismissMilestone} />
      ))}
      <div
        ref={progressRef}
        className="essay-progress"
        role="progressbar"
        aria-label="练习进度"
        aria-valuenow={percent}
        style={{ "--essay-progress": progress + "%" } as CSSProperties}
      >
        <span aria-hidden="true">{percent}%</span>
        <span className="essay-progress-track" aria-hidden="true">
          <span className="essay-progress-fill" />
          {paceEnabled && (
            <img className="essay-progress-avatar" src="animation/pace-avatar.webp" alt="" />
          )}
        </span>
      </div>
    </div>
  );
}
