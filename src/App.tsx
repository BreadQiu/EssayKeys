import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ResultDragon } from "./components/ResultDragon";
import { HomePage } from "./components/HomePage";
import { PracticePage } from "./components/PracticePage";
import type { PracticeControlProps } from "./components/PracticeControls";
import { SoundPickerPage } from "./components/SoundPickerPage";
import { getEssayById } from "./data/essays";
import { loadPracticePreferences, practicePreferencesKey, savePracticePreferences } from "./lib/practicePreferences";
import { stopStreakSound } from "./lib/streakAudio";
import { loadSoundPreferences, saveSoundPreferences } from "./lib/soundPreferences";

type Route =
  | { name: "home" }
  | { name: "essay"; essayId: string }
  | { name: "sounds"; essayId?: string }
  | { name: "not-found" };

function AppFrame({ children, showDragon = false }: { children: ReactNode; showDragon?: boolean }) {
  return (
    <>
      <a
        className="skip-link"
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
      >
        跳到主要内容
      </a>
      {children}
      <ResultDragon visible={showDragon} />
    </>
  );
}

function readRoute(essayId?: string): Route {
  const hash = window.location.hash;
  if (!hash || hash === "#" || hash === "#/") return { name: "home" };
  if (hash === "#/sounds") return { name: "sounds", essayId };

  const match = hash.match(/^#\/essay\/([^/]+)$/);
  if (match) {
    try {
      const essay = getEssayById(decodeURIComponent(match[1]));
      if (essay) return { name: "essay", essayId: essay.id };
    } catch {
      // Invalid percent-encoding is handled like any unknown address.
    }
  }
  return { name: "not-found" };
}

function activeEssayId(route: Route): string | undefined {
  if (route.name === "essay" || route.name === "sounds") return route.essayId;
}

function essayHash(essayId: string) {
  return "#/essay/" + encodeURIComponent(essayId);
}

export default function App() {
  const [route, setRoute] = useState(() => readRoute());
  const [sound, setSound] = useState(loadSoundPreferences);
  const [practice, setPractice] = useState(loadPracticePreferences);
  const [showResult, setShowResult] = useState(false);
  const routeRef = useRef(route);
  const dirty = useRef(false);
  const lastHash = useRef(window.location.hash || "#/");
  const updateDirty = useCallback((isDirty: boolean) => { dirty.current = isDirty; }, []);

  useEffect(() => saveSoundPreferences(sound), [sound]);
  useEffect(() => savePracticePreferences(practice), [practice]);
  useEffect(() => {
    if (!sound.enabled || !practice.effectsEnabled) stopStreakSound();
  }, [sound.enabled, practice.effectsEnabled]);
  useEffect(() => () => stopStreakSound(), [route]);

  useEffect(() => {
    function syncPracticePreferences(event: StorageEvent) {
      if (event.key === practicePreferencesKey && event.storageArea === window.localStorage) {
        setPractice(loadPracticePreferences());
      }
    }
    window.addEventListener("storage", syncPracticePreferences);
    return () => window.removeEventListener("storage", syncPracticePreferences);
  }, []);

  function syncRoute() {
    const hash = window.location.hash || "#/";
    if (hash === lastHash.current) return;
    const previousEssay = activeEssayId(routeRef.current);
    const next = readRoute(previousEssay);
    if (
      previousEssay && dirty.current && activeEssayId(next) !== previousEssay &&
      !window.confirm("本次练习尚未完成，确定放弃并离开吗？")
    ) {
      window.history.replaceState(null, "", lastHash.current);
      return;
    }

    lastHash.current = hash;
    routeRef.current = next;
    setRoute(next);
  }

  useEffect(() => {
    window.addEventListener("hashchange", syncRoute);
    return () => window.removeEventListener("hashchange", syncRoute);
  }, []);

  function navigate(hash: string) {
    window.location.hash = hash;
    syncRoute();
  }

  const controls: PracticeControlProps = {
    soundPackId: sound.packId,
    soundEnabled: sound.enabled,
    musicEnabled: practice.musicEnabled,
    onMusicEnabledChange: (musicEnabled) => setPractice((saved) => ({ ...saved, musicEnabled })),
    effectsEnabled: practice.effectsEnabled,
    onEffectsEnabledChange: (effectsEnabled) => setPractice((saved) => ({ ...saved, effectsEnabled })),
    onSoundEnabledChange: (enabled) => setSound((saved) => ({ ...saved, enabled })),
    paceEnabled: practice.paceEnabled,
    paceSpeed: practice.paceSpeed,
    onPaceEnabledChange: (paceEnabled) => setPractice((saved) => ({ ...saved, paceEnabled })),
    onPaceSpeedChange: (paceSpeed) => setPractice((saved) => ({ ...saved, paceSpeed })),
    onOpenSettings: () => navigate("#/sounds"),
  };
  const currentEssay = getEssayById(activeEssayId(route) ?? "");
  const settingsOpen = route.name === "sounds";

  if (route.name === "home") {
    return (
      <AppFrame showDragon={practice.paceEnabled}>
        <HomePage onSelectEssay={(id) => navigate(essayHash(id))} controls={controls} />
      </AppFrame>
    );
  }

  if (route.name === "not-found") {
    return (
      <AppFrame>
        <main className="not-found skip-target" id="main-content" tabIndex={-1}>
          <p className="eyebrow">404</p>
          <h1>没有找到这篇文章</h1>
          <button className="primary-button" type="button" onClick={() => navigate("#/")}>
            返回首页
          </button>
        </main>
      </AppFrame>
    );
  }

  return (
    <AppFrame showDragon={practice.paceEnabled && (settingsOpen || showResult)}>
      {currentEssay && (
        <div hidden={settingsOpen}>
          <PracticePage
            key={currentEssay.id}
            essay={currentEssay}
            onGoHome={() => navigate("#/")}
            onDirtyChange={updateDirty}
            requestGoHome={() => navigate("#/")}
            controls={controls}
            musicTrack={practice.musicTrack}
            milestoneStyles={practice.milestoneStyles}
            onResultChange={setShowResult}
            paused={settingsOpen}
          />
        </div>
      )}
      {settingsOpen && (
        <SoundPickerPage
          selectedPackId={sound.packId}
          onSelectPack={(packId) => setSound((saved) => ({ ...saved, packId }))}
          paceControls={controls}
          musicTrack={practice.musicTrack}
          onMusicTrackChange={(musicTrack) => setPractice((saved) => ({ ...saved, musicTrack }))}
          returnLabel={currentEssay ? "继续练习" : "返回首页"}
          onGoHome={() => navigate(currentEssay ? essayHash(currentEssay.id) : "#/")}
        />
      )}
    </AppFrame>
  );
}
