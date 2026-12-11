import { useEffect, useRef } from "react";
import type { MusicTrack } from "./practicePreferences";
import { observeStreakSound } from "./streakAudio";

export function musicSource(track: MusicTrack) {
  return "audio/essaykeys-music/" + track + ".mp3";
}

// Soundza, Children Group Cheering, published as CC0.
export const cheerSource = "audio/essaykeys-music/cheer.mp3";
export const practiceMusicVolume = 0.34;

export function streakIntensity(streak: number) {
  return Math.min(1, Math.max(0, (streak - 4) / 16));
}

export function musicRate(streak: number) {
  return 1 + streakIntensity(streak) * 0.28;
}

type PlaybackOptions = { rate?: number; retryOnInteraction?: boolean; onEnd?: () => void };

export function usePracticeAudio(
  source: string | null,
  { rate = 1, retryOnInteraction = false, onEnd }: PlaybackOptions = {},
) {
  const player = useRef<HTMLAudioElement | null>(null);
  const currentRate = useRef(rate);
  const endCallback = useRef(onEnd);
  currentRate.current = rate;
  endCallback.current = onEnd;

  useEffect(() => {
    if (!source) return;
    const isCheer = source === cheerSource;
    const audio = new Audio(new URL(source, document.baseURI).href);
    player.current = audio;
    audio.loop = !isCheer;
    audio.volume = isCheer ? 0.46 : practiceMusicVolume;
    audio.preservesPitch = true;
    audio.playbackRate = currentRate.current;
    const clipStart = 1.55;
    const clipEnd = clipStart + 10;
    let disposed = false;

    function finish() {
      audio.pause();
      endCallback.current?.();
    }

    function trimClip() {
      if (audio.currentTime >= clipEnd) {
        finish();
        return;
      }
      const fade = Math.min(1, (audio.currentTime - clipStart) / 0.09, (clipEnd - audio.currentTime) / 0.28);
      audio.volume = 0.46 * Math.max(0, fade);
    }

    if (isCheer) {
      audio.volume = 0;
      audio.currentTime = clipStart;
      audio.addEventListener("timeupdate", trimClip);
      audio.addEventListener("ended", finish);
    }
    function removeRetryListeners() {
      window.removeEventListener("click", play, true);
      window.removeEventListener("keydown", play, true);
    }

    function play() {
      removeRetryListeners();
      if (!isCheer && document.hidden) return;
      void audio.play().catch((error: DOMException) => {
        if (disposed) return;
        if (retryOnInteraction && error.name === "NotAllowedError") {
          window.addEventListener("click", play, true);
          window.addEventListener("keydown", play, true);
        } else {
          endCallback.current?.();
        }
      });
    }

    function syncVisibility() {
      if (document.hidden) {
        removeRetryListeners();
        audio.pause();
      } else {
        play();
      }
    }

    let volumeFrame = 0;
    const unsubscribe = isCheer ? undefined : observeStreakSound((playing) => {
      cancelAnimationFrame(volumeFrame);
      const initial = audio.volume;
      const target = playing ? practiceMusicVolume * 0.9 : practiceMusicVolume;
      if (initial === target) return;
      const started = performance.now();
      const duration = playing ? 70 : 210;
      function fadeVolume(now: number) {
        const progress = Math.min(1, (now - started) / duration);
        audio.volume = initial + (target - initial) * progress;
        if (progress < 1) volumeFrame = requestAnimationFrame(fadeVolume);
      }
      volumeFrame = requestAnimationFrame(fadeVolume);
    });

    if (!isCheer) document.addEventListener("visibilitychange", syncVisibility);
    play();
    return () => {
      disposed = true;
      unsubscribe?.();
      cancelAnimationFrame(volumeFrame);
      document.removeEventListener("visibilitychange", syncVisibility);
      removeRetryListeners();
      if (!audio.paused) audio.pause();
      audio.removeEventListener("timeupdate", trimClip);
      audio.removeEventListener("ended", finish);
      player.current = null;
    };
  }, [retryOnInteraction, source]);

  useEffect(() => {
    const audio = player.current;
    if (!audio || !audio.loop) return;
    const initial = audio.playbackRate;
    if (Math.abs(rate - initial) < 0.001) return;
    const beginning = performance.now();
    let animation: number;

    function tick(now: number) {
      const fraction = Math.min(1, (now - beginning) / 180);
      audio!.playbackRate = initial + (rate - initial) * fraction;
      if (fraction < 1) animation = requestAnimationFrame(tick);
    }

    animation = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animation);
  }, [rate, source]);
}
