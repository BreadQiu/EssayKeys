import {
  type ClipboardEvent,
  type ChangeEvent,
  type MouseEvent,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  countWords,
  getEssayTarget,
  type EssayDefinition,
} from "../data/essays";
import {
  formatDuration,
  getElapsedTime,
  initialSession,
  updateSession,
} from "../lib/typing";
import { playKeySound, unlockKeySounds } from "../lib/audio";
import type { MilestoneStyles, MusicTrack } from "../lib/practicePreferences";
import { musicRate, musicSource, streakIntensity, usePracticeAudio } from "../lib/practiceAudio";
import { PracticeCelebration } from "./PracticeCelebration";
import { PaceSwitch, PracticeControls, type PracticeControlProps } from "./PracticeControls";
import { EssayWindow } from "./EssayWindow";
import { StreakFire } from "./StreakFire";
import { useTypingFeedback } from "./useTypingFeedback";

type PracticePageProps = {
  essay: EssayDefinition;
  onGoHome: () => void;
  onDirtyChange: (dirty: boolean) => void;
  requestGoHome: () => void;
  controls: PracticeControlProps;
  musicTrack: MusicTrack;
  milestoneStyles: MilestoneStyles;
  onResultChange?: (resultVisible: boolean) => void;
  paused?: boolean;
};

function ResultCard({
  essay,
  duration,
  wordsPerMinute,
  bestStreak,
  controls,
  onGoHome,
}: {
  essay: EssayDefinition;
  duration: number;
  wordsPerMinute: number | null;
  bestStreak: number;
  controls: PracticeControlProps;
  onGoHome: () => void;
}) {
  return (
    <main
      className="result-page skip-target"
      id="main-content"
      tabIndex={-1}
    >
      <PracticeCelebration soundEnabled={controls.soundEnabled} />
      <div className="result-pace-switch"><PaceSwitch {...controls} /></div>
      <section className="result-summary" aria-labelledby="result-heading">
        <h1 id="result-heading">练习完成</h1>
        <p className="result-essay-title">{essay.title}</p>

        <div className="result-metrics">
          <div className="time-block">
            <span>总用时</span>
            <strong>{formatDuration(duration)}</strong>
          </div>
          <div className="time-block result-speed">
            <span>打字速度</span>
            <strong>{wordsPerMinute ?? "—"}</strong>
            <small>WPM</small>
          </div>
          <div className="time-block result-speed">
            <span>最多连击</span>
            <strong>{bestStreak}</strong>
          </div>
        </div>

        <button className="primary-button" type="button" onClick={onGoHome}>
          确认并返回
        </button>
      </section>
    </main>
  );
}

export function PracticePage({
  essay,
  onGoHome,
  onDirtyChange,
  requestGoHome,
  controls,
  musicTrack,
  milestoneStyles,
  onResultChange,
  paused = false,
}: PracticePageProps) {
  const { soundPackId, soundEnabled, paceEnabled, paceSpeed } = controls;
  const target = getEssayTarget(essay);
  const feedback = useTypingFeedback(soundPackId, soundEnabled, controls.effectsEnabled, milestoneStyles);
  const pausedAt = useRef<number | null>(null);
  const totalPaused = useRef(0);
  const [session, dispatch] = useReducer(
    (state: typeof initialSession, action: Parameters<typeof updateSession>[1]) =>
      updateSession(state, action, target),
    initialSession,
  );
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const actualText = session.typed.map((character) => character.actual).join("");
  const isFinished = session.finishedAt !== null;
  const isDirty = session.typed.length > 0 && !isFinished;
  const streak = controls.effectsEnabled ? feedback.hit?.count ?? 0 : 0;
  const intensity = streakIntensity(streak);
  const source = controls.musicEnabled && !paused && !isFinished
    ? musicSource(musicTrack)
    : null;
  usePracticeAudio(source, { rate: musicRate(streak), retryOnInteraction: true });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => {
    void unlockKeySounds(soundPackId);
  }, [soundPackId]);

  useEffect(() => {
    return () => onDirtyChange(false);
  }, [onDirtyChange]);

  useLayoutEffect(() => {
    if (paused) {
      pausedAt.current = Date.now();
      return;
    }
    const pausedSince = pausedAt.current;
    if (pausedSince !== null) {
      totalPaused.current += Date.now() - pausedSince;
      pausedAt.current = null;
    }
    inputRef.current?.focus({ preventScroll: true });
  }, [paused]);

  useLayoutEffect(() => {
    onResultChange?.(isFinished);
    return () => onResultChange?.(false);
  }, [isFinished, onResultChange]);

  useEffect(() => {
    if (isFinished) {
      inputRef.current?.blur();
    }
  }, [isFinished]);

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (document.activeElement === input && input) {
      const end = input.value.length;
      input.setSelectionRange(end, end);
    }
  }, [actualText]);

  function focusInput(event?: MouseEvent<HTMLElement>) {
    event?.preventDefault();
    void unlockKeySounds(soundPackId);
    inputRef.current?.focus();
  }

  function handleInputChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const input = event.currentTarget;
    const nextValue = input.value;

    if (nextValue.length > actualText.length && nextValue.startsWith(actualText)) {
      const inserted = nextValue
        .slice(actualText.length)
        .replace(/\r\n?/g, "\n");

      if (inserted.length > 0) {
        dispatch({ type: "input", text: inserted, at: Date.now() - totalPaused.current });
        feedback.playInsertion(inserted, target, session.typed.length, session.startedAt === null);
      }
    } else if (actualText.startsWith(nextValue)) {
      const removedCount = actualText.length - nextValue.length;
      if (removedCount > 0) {
        dispatch({ type: "backspace", count: removedCount });
        feedback.rewind(removedCount, session.typed.length - removedCount);
        playKeySound("type", soundEnabled, soundPackId);
      }
    }

    input.value = actualText;
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    event.preventDefault();
  }

  if (isFinished) {
    const duration = getElapsedTime(session);
    const correctCharacters = session.typed.filter(
      ({ correct, expected }) => correct && expected !== "\n",
    ).length;
    const wordsPerMinute = duration > 0 ? Math.round(correctCharacters * 12_000 / duration) : null;
    return (
      <ResultCard
        essay={essay}
        duration={duration}
        wordsPerMinute={wordsPerMinute}
        bestStreak={feedback.best}
        controls={controls}
        onGoHome={onGoHome}
      />
    );
  }

  return (
    <div
      className="practice-page"
      style={{ backgroundColor: `rgb(255 ${255 - 17 * intensity} ${255 - 13 * intensity})` }}
    >
      <StreakFire intensity={intensity} />
      <header className="app-header practice-header">
        <div className="app-header-inner">
          <button className="back-button" type="button" onClick={requestGoHome}>
            <span aria-hidden="true">←</span>
            返回文章
          </button>
          <PracticeControls {...controls} onSwitch={() => inputRef.current?.focus({ preventScroll: true })} />
        </div>
      </header>

      <main
        className="practice-main skip-target"
        id={paused ? undefined : "main-content"}
        tabIndex={-1}
      >
        <section className="lesson-intro" aria-labelledby="essay-heading">
          <div className="lesson-copy">
            <h1 id="essay-heading">{essay.title}</h1>
            <p className="lesson-meta">
              {essay.isExperiment ? "实验短文" : "雅思 Task 2"} · 约{" "}
              {countWords(essay)} 词
            </p>
          </div>
        </section>

        <div className="focus-prompt-slot">
          {!inputFocused && (
            <button className="focus-prompt" type="button" onClick={focusInput}>
              <span aria-hidden="true">⌨</span>
              点击这里开始输入
            </button>
          )}
        </div>

        <section
          className="typing-surface"
          onClick={focusInput}
          aria-label="打字练习区域，点击可重新聚焦输入"
        >
          <EssayWindow
            essay={essay}
            typed={session.typed}
            totalCharacters={target.length}
            hit={feedback.hit}
            counters={feedback.counters}
            dismissCounter={feedback.dismissCounter}
            milestones={feedback.milestones}
            dismissMilestone={feedback.dismissMilestone}
            paceEnabled={paceEnabled}
            paceSpeed={paceSpeed}
            started={session.startedAt !== null}
            paused={paused}
          />
        </section>
      </main>

      <textarea
        ref={inputRef}
        className="typing-input"
        value={actualText}
        onChange={handleInputChange}
        onPaste={handlePaste}
        onFocus={() => setInputFocused(true)}
        onBlur={() => setInputFocused(false)}
        aria-label="作文输入区"
        name="essay-typing-input"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}
