export const paceSpeeds = [10, 20, 30, 40, 50] as const;
export type PaceSpeed = (typeof paceSpeeds)[number];

export const musicTracks = [
  { id: "soft", name: "柔和电子音", description: "柔软的合成器，低音轻轻托住节拍。" },
  { id: "wood", name: "木琴轻拍", description: "短促的木琴音，带一点轻快的跳跃感。" },
  { id: "drum", name: "轻鼓节奏", description: "轻鼓搭配切分节拍，节奏更鲜明。" },
] as const;
export type MusicTrack = (typeof musicTracks)[number]["id"];

export const milestoneTiers = [5, 10, 15, 20] as const;
export type MilestoneTier = (typeof milestoneTiers)[number];

export const milestoneArtOptions = [
  "red-italic", "gold-serif", "blue-shadow", "purple-spark", "mint-outline", "sunset-block", "ink-stamp",
] as const;
export type MilestoneArt = (typeof milestoneArtOptions)[number];
type MilestoneStyle = { art: MilestoneArt };
export type MilestoneStyles = Record<MilestoneTier, MilestoneStyle>;

export function getMilestoneTier(count: number): MilestoneTier {
  if (count <= 10) return 5;
  if (count <= 20) return 10;
  if (count <= 30) return 15;
  return 20;
}

export type PracticePreferences = {
  paceEnabled: boolean;
  paceSpeed: PaceSpeed;
  musicEnabled: boolean;
  musicTrack: MusicTrack;
  milestoneStyles: MilestoneStyles;
  effectsEnabled: boolean;
};

export const defaultPracticePreferences: PracticePreferences = {
  paceEnabled: true,
  paceSpeed: 30,
  musicEnabled: true,
  musicTrack: "soft",
  milestoneStyles: {
    5: { art: "red-italic" },
    10: { art: "gold-serif" },
    15: { art: "blue-shadow" },
    20: { art: "purple-spark" },
  },
  effectsEnabled: true,
};

export const practicePreferencesKey = "essaykeys.practice-preferences.v2";
const previousPreferenceKey = "essaykeys.practice-preferences.v1";

export function loadPracticePreferences(): PracticePreferences {
  const defaults = defaultPracticePreferences;
  try {
    const current = window.localStorage.getItem(practicePreferencesKey);
    const saved = JSON.parse(
      current ?? window.localStorage.getItem(previousPreferenceKey) ?? "null",
    ) as Partial<PracticePreferences> | null;
    function loadMilestone(tier: MilestoneTier): MilestoneStyle {
      const savedArt = saved?.milestoneStyles?.[tier]?.art;
      return {
        art: milestoneArtOptions.find((art) => art === savedArt) ?? defaults.milestoneStyles[tier].art,
      };
    }
    return {
      paceEnabled: typeof saved?.paceEnabled === "boolean" ? saved.paceEnabled : defaults.paceEnabled,
      paceSpeed: paceSpeeds.find((speed) => speed === saved?.paceSpeed) ?? defaults.paceSpeed,
      musicEnabled: typeof saved?.musicEnabled === "boolean" ? saved.musicEnabled : defaults.musicEnabled,
      musicTrack: (current && musicTracks.find((track) => track.id === saved?.musicTrack)?.id)
        || defaults.musicTrack,
      milestoneStyles: { 5: loadMilestone(5), 10: loadMilestone(10), 15: loadMilestone(15), 20: loadMilestone(20) },
      effectsEnabled: typeof saved?.effectsEnabled === "boolean" ? saved.effectsEnabled : defaults.effectsEnabled,
    };
  } catch {
    return defaults;
  }
}

export function savePracticePreferences(preferences: PracticePreferences) {
  try {
    window.localStorage.setItem(practicePreferencesKey, JSON.stringify(preferences));
  } catch {
    // Preferences still apply for the current visit.
  }
}
