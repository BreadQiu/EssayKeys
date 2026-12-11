import {
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { playKeySound, unlockKeySounds } from "../lib/audio";
import type { MusicTrack } from "../lib/practicePreferences";
import { musicSource, usePracticeAudio } from "../lib/practiceAudio";
import { MusicPicker } from "./MusicPicker";
import { PracticeControls, type PracticeControlProps } from "./PracticeControls";
import { SoundChoice } from "./SoundChoice";
import {
  SOUND_CATEGORY_LABELS,
  SOUND_PACKS,
  getSoundPack,
  type SoundCategory,
} from "../lib/soundPacks";
import {
  initialSession,
  updateSession,
} from "../lib/typing";

const TRIAL_TEXT = "Welcome to EssayKeys!";
const RESET_DELAY_MS = 120;
const CATEGORY_ORDER: SoundCategory[] = ["ordinary", "cute", "prank"];

type SoundPickerPageProps = {
  selectedPackId: string;
  onSelectPack: (packId: string) => void;
  onGoHome: () => void;
  returnLabel: string;
  paceControls: PracticeControlProps;
  musicTrack: MusicTrack;
  onMusicTrackChange: (track: MusicTrack) => void;
};

function SoundTrial({
  selectedPackId,
  inputRef,
  soundEnabled,
}: {
  selectedPackId: string;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  soundEnabled: boolean;
}) {
  const [session, dispatch] = useReducer(
    (
      state: typeof initialSession,
      action: Parameters<typeof updateSession>[1],
    ) => updateSession(state, action, TRIAL_TEXT),
    initialSession,
  );
  const actualText = session.typed.map((character) => character.actual).join("");
  const isComplete = session.finishedAt !== null;

  useLayoutEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, [inputRef]);

  useEffect(() => {
    void unlockKeySounds(selectedPackId);
  }, [selectedPackId]);

  useEffect(() => {
    if (!isComplete) {
      return;
    }

    const timeout = window.setTimeout(() => {
      dispatch({ type: "reset" });
    }, RESET_DELAY_MS);

    return () => window.clearTimeout(timeout);
  }, [isComplete]);

  function focusInput() {
    void unlockKeySounds(selectedPackId);
    inputRef.current?.focus({ preventScroll: true });
  }

  function handleInputChange(event: ChangeEvent<HTMLTextAreaElement>) {
    const input = event.currentTarget;
    const nextValue = input.value;

    if (nextValue.length > actualText.length && nextValue.startsWith(actualText)) {
      const inserted = nextValue
        .slice(actualText.length)
        .replace(/[\r\n]/g, "");

      if (inserted.length > 0) {
        dispatch({ type: "input", text: inserted, at: Date.now() });
        for (const [offset, character] of Array.from(inserted.slice(0, TRIAL_TEXT.length - actualText.length)).entries()) {
          const correct = character === TRIAL_TEXT[actualText.length + offset];
          playKeySound(correct ? "type" : "error", soundEnabled, selectedPackId);
        }
      }
    } else if (actualText.startsWith(nextValue)) {
      const removedCount = actualText.length - nextValue.length;
      if (removedCount > 0) {
        dispatch({ type: "backspace", count: removedCount });
        playKeySound("type", soundEnabled, selectedPackId);
      }
    }

    input.value = actualText;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    event.preventDefault();
  }

  return (
    <section className="sound-trial" aria-labelledby="sound-trial-heading">
      <h2 id="sound-trial-heading">按键试听</h2>
      <button
        className="trial-text"
        type="button"
        onClick={focusInput}
        aria-label="音效试打区域，点击可重新聚焦输入"
      >
        <span aria-hidden="true">
          {Array.from(TRIAL_TEXT).map((character, index) => {
            const typed = session.typed[index];
            const characterState = typed
              ? typed.correct
                ? "correct"
                : "incorrect"
              : "pending";
            const current =
              index === session.typed.length && !isComplete ? " current" : "";

            return (
              <span
                className={`character ${characterState}${current}`}
                key={index}
              >
                {character}
              </span>
            );
          })}
        </span>
      </button>

      <textarea
        ref={inputRef}
        className="typing-input"
        value={actualText}
        onChange={handleInputChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        aria-label="音效试打输入区"
        name="sound-trial-input"
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        spellCheck={false}
      />
    </section>
  );
}

export function SoundPickerPage({
  selectedPackId,
  onSelectPack,
  onGoHome,
  returnLabel,
  paceControls,
  musicTrack,
  onMusicTrackChange,
}: SoundPickerPageProps) {
  const selectedPack = getSoundPack(selectedPackId);
  const trialInputRef = useRef<HTMLTextAreaElement>(null);
  const [playingMusic, setPlayingMusic] = useState<MusicTrack | null>(null);
  const previewMusic = paceControls.musicEnabled ? playingMusic : null;
  usePracticeAudio(previewMusic && musicSource(previewMusic), { onEnd: () => setPlayingMusic(null) });

  useEffect(() => {
    if (!paceControls.musicEnabled) setPlayingMusic(null);
  }, [paceControls.musicEnabled]);

  function selectPack(packId: string) {
    onSelectPack(packId);
    void unlockKeySounds(packId);
    playKeySound("type", paceControls.soundEnabled, packId);
    trialInputRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="sound-picker-page">
      <header className="app-header sound-picker-header">
        <div className="app-header-inner">
          <button className="back-button" type="button" onClick={onGoHome}>
            <span aria-hidden="true">←</span>
            {returnLabel}
          </button>
          <PracticeControls
            {...paceControls}
            onOpenSettings={undefined}
            onSwitch={() => trialInputRef.current?.focus({ preventScroll: true })}
          />
        </div>
      </header>

      <main
        className="sound-picker-main skip-target"
        id="main-content"
        tabIndex={-1}
      >
        <h1 className="settings-heading">设置</h1>
        <div className="sound-picker-layout">
          <aside className="sound-trial-column">
            <SoundTrial
              selectedPackId={selectedPack.id}
              inputRef={trialInputRef}
              soundEnabled={paceControls.soundEnabled}
            />
          </aside>
          <div className="sound-picker-intro">
            <MusicPicker
              track={musicTrack}
              playing={previewMusic}
              onChoose={(track) => {
                onMusicTrackChange(track);
                setPlayingMusic(paceControls.musicEnabled && previewMusic !== track ? track : null);
              }}
            />
            <h2 className="settings-subheading">按键音</h2>
          </div>

          <div className="sound-library">
            {CATEGORY_ORDER.map((category) => {
              const packs = SOUND_PACKS.filter(
                (pack) => pack.category === category,
              );

              return (
                <section className="sound-category" key={category}>
                  <div className="sound-category-heading">
                    <h2>{SOUND_CATEGORY_LABELS[category]}</h2>
                  </div>
                  <div className="sound-pack-grid">
                    {packs.map((pack) => {
                      const isSelected = pack.id === selectedPack.id;

                      return (
                        <SoundChoice
                          key={pack.id}
                          name={pack.name}
                          description={pack.description}
                          selected={isSelected}
                          onClick={() => selectPack(pack.id)}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
