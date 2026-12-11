import type { MilestoneTier } from "./practicePreferences";

type Tone = {
  hz: number;
  offset: number;
  length: number;
  level: number;
  wave: OscillatorType;
  attack?: number;
  sustain?: number;
};

const pitch = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function note(
  midi: number, offset: number, length: number, level: number, wave: OscillatorType = "triangle",
  shape?: Pick<Tone, "attack" | "sustain">,
): Tone {
  return { hz: pitch(midi), offset, length, level, wave, ...shape };
}

function chord(notes: number[], offset: number, length: number, level: number, wave?: OscillatorType): Tone[] {
  return notes.map((midi) => note(midi, offset, length, level, wave, { attack: 0.04, sustain: 0.42 }));
}

const pickup = [
  note(76, 0, 0.17, 0.17), note(79, 0.085, 0.2, 0.18), note(83, 0.175, 0.28, 0.19),
];

export const rewardCueTones: Record<MilestoneTier, Tone[]> = {
  5: [
    ...pickup,
    note(84, 0.29, 0.53, 0.22, "triangle", { sustain: 0.35 }),
    note(72, 0.29, 0.43, 0.095, "sine"), note(96, 0.31, 0.38, 0.055, "sine"),
  ],
  10: [
    ...pickup,
    note(84, 0.29, 0.64, 0.2, "triangle", { sustain: 0.32 }),
    ...chord([60, 72, 79], 0.29, 0.52, 0.065, "sine"),
    note(88, 0.45, 0.42, 0.11, "sine"), note(91, 0.55, 0.48, 0.11, "sine"),
    note(96, 0.68, 0.34, 0.052, "sine"),
  ],
  15: [
    ...pickup,
    ...chord([48, 60, 67, 76], 0.28, 0.73, 0.087),
    note(84, 0.29, 0.35, 0.2, "triangle"), note(88, 0.43, 0.39, 0.17),
    ...chord([48, 55, 72, 79, 88], 0.59, 0.65, 0.084),
    note(91, 0.61, 0.58, 0.14, "sine", { sustain: 0.35 }), note(96, 0.74, 0.46, 0.076, "sine"),
  ],
  20: [
    ...pickup,
    ...chord([43, 55, 62, 77], 0.24, 0.44, 0.085),
    note(84, 0.29, 0.22, 0.2), note(86, 0.43, 0.27, 0.18), note(88, 0.56, 0.38, 0.17),
    ...chord([36, 48, 60, 67, 72, 76, 79], 0.68, 0.8, 0.085),
    note(91, 0.7, 0.75, 0.21, "triangle", { sustain: 0.48 }),
    note(96, 0.79, 0.64, 0.10, "sine"), note(100, 0.91, 0.52, 0.053, "sine"),
  ],
};
