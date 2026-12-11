import { getAudioContext } from "./audio";
import { getMilestoneTier } from "./practicePreferences";
import { rewardCueTones } from "./rewardCues";

const listeners = new Set<(playing: boolean) => void>();
type Cue = { fadeOut: (duration: number) => void };
const playingCues = new Set<Cue>();
let activeCue: Cue | null = null;

function notify(playing: boolean) {
  listeners.forEach((listener) => listener(playing));
}

export function observeStreakSound(listener: (playing: boolean) => void) {
  listeners.add(listener);
  listener(activeCue !== null);
  return () => { listeners.delete(listener); };
}

export function stopStreakSound() {
  if (playingCues.size === 0) return;
  playingCues.forEach((cue) => cue.fadeOut(0.005));
  if (activeCue) {
    activeCue = null;
    notify(false);
  }
}

export function playStreakSound(enabled: boolean, count: number) {
  if (!enabled || count < 5) return;
  const context = getAudioContext();
  if (!context) return;
  if (context.state === "suspended") void context.resume().catch(() => undefined);

  const tones = rewardCueTones[getMilestoneTier(count)];
  const startTime = context.currentTime + 0.004;
  const output = context.createGain();
  output.gain.value = 0.11;
  output.connect(context.destination);
  const voices: { oscillator: OscillatorNode; start: number; stopAt: number }[] = [];
  let remaining = tones.length;

  const cue = {
    fadeOut(duration: number) {
      const now = context.currentTime;
      const fadeEnd = now + duration;
      if (output.gain.cancelAndHoldAtTime) {
        output.gain.cancelAndHoldAtTime(now);
      } else {
        output.gain.cancelScheduledValues(now);
        output.gain.setValueAtTime(output.gain.value, now);
      }
      output.gain.linearRampToValueAtTime(0, fadeEnd);
      for (const voice of voices) {
        const cutoff = voice.start > now ? now : fadeEnd;
        if (voice.stopAt > cutoff) {
          voice.oscillator.stop(cutoff);
          voice.stopAt = cutoff;
        }
      }
    },
  };
  const previous = activeCue;
  previous?.fadeOut(0.075);
  playingCues.add(cue);
  activeCue = cue;
  if (!previous) notify(true);

  for (const { hz, offset, length, level, wave, attack = 0.006, sustain } of tones) {
    const start = startTime + offset;
    const end = start + length;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(hz, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    if (sustain !== undefined) {
      gain.gain.exponentialRampToValueAtTime(level * sustain, start + length * 0.62);
    }
    gain.gain.exponentialRampToValueAtTime(0.001, end);
    oscillator.connect(gain);
    gain.connect(output);
    voices.push({ oscillator, start, stopAt: end });
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
      if (--remaining !== 0) return;
      output.disconnect();
      playingCues.delete(cue);
      if (activeCue === cue) {
        activeCue = null;
        notify(false);
      }
    };
    oscillator.start(start);
    oscillator.stop(end);
  }
}
