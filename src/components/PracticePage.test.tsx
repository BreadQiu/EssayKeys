import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getEssayById, getEssayTarget } from "../data/essays";
import { defaultPracticePreferences } from "../lib/practicePreferences";
import { PracticePage } from "./PracticePage";

const audioMocks = vi.hoisted(() => ({
  playKeySound: vi.fn(),
  unlockKeySounds: vi.fn(),
  getAudioContext: vi.fn(() => null),
}));

vi.mock("../lib/audio", () => audioMocks);
const { streakSound, stopStreakSound } = vi.hoisted(() => ({
  streakSound: vi.fn(),
  stopStreakSound: vi.fn(),
}));
vi.mock("../lib/streakAudio", () => ({ playStreakSound: streakSound, stopStreakSound }));

const testControls = {
  soundPackId: "butter-thock",
  soundEnabled: true,
  musicEnabled: false,
  effectsEnabled: true,
  onEffectsEnabledChange: vi.fn(),
  onMusicEnabledChange: vi.fn(),
  onSoundEnabledChange: vi.fn(),
  onOpenSettings: vi.fn(),
  paceEnabled: true,
  paceSpeed: 30 as const,
  onPaceEnabledChange: vi.fn(),
  onPaceSpeedChange: vi.fn(),
};

describe("practice input and feedback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("preloads the selected sound pair before the first keystroke", () => {
    render(
      <PracticePage
        essay={getEssayById("free-university")!}
        onGoHome={vi.fn()}
        onDirtyChange={vi.fn()}
        requestGoHome={vi.fn()}
        controls={testControls}
        musicTrack="wood"
        milestoneStyles={defaultPracticePreferences.milestoneStyles}
      />,
    );

    expect(audioMocks.unlockKeySounds).toHaveBeenCalledWith("butter-thock");
  });

  it("plays one sound for every character in a coalesced input event", () => {
    render(
      <PracticePage
        essay={getEssayById("free-university")!}
        onGoHome={vi.fn()}
        onDirtyChange={vi.fn()}
        requestGoHome={vi.fn()}
        controls={testControls}
        musicTrack="wood"
        milestoneStyles={defaultPracticePreferences.milestoneStyles}
      />,
    );

    fireEvent.change(screen.getByLabelText("作文输入区"), {
      target: { value: "Whe" },
    });

    expect(audioMocks.playKeySound).toHaveBeenCalledTimes(3);
    expect(audioMocks.playKeySound).toHaveBeenNthCalledWith(
      1,
      "type",
      true,
      "butter-thock",
    );
    expect(audioMocks.playKeySound).toHaveBeenNthCalledWith(
      2,
      "type",
      true,
      "butter-thock",
    );
    expect(audioMocks.playKeySound).toHaveBeenNthCalledWith(
      3,
      "type",
      true,
      "butter-thock",
    );
  });

  it("plays rewards every ten correct keys and keeps the five-key captions", () => {
    const essay = getEssayById("free-university")!;
    const { container } = render(
      <PracticePage
        essay={essay}
        onGoHome={vi.fn()}
        onDirtyChange={vi.fn()}
        requestGoHome={vi.fn()}
        controls={testControls}
        musicTrack="soft"
        milestoneStyles={{
          5: { art: "blue-shadow" },
          10: { art: "red-italic" },
          15: { art: "purple-spark" },
          20: { art: "gold-serif" },
        }}
      />,
    );
    const input = screen.getByRole("textbox", { name: "作文输入区" });
    const target = getEssayTarget(essay);
    fireEvent.change(input, { target: { value: target.slice(0, 2) } });
    const second = container.querySelector(".streak-running")!;
    fireEvent.change(input, { target: { value: target.slice(0, 3) } });
    expect(second).toBeInTheDocument();
    const third = container.querySelectorAll(".streak-running")[1];
    expect(second).not.toHaveClass("streak-running-milestone");
    expect(third).not.toHaveClass("streak-running-milestone");
    expect(third).toHaveTextContent("连击x3");
    fireEvent.animationEnd(second);
    expect(second).not.toBeInTheDocument();
    expect(third).toBeInTheDocument();
    fireEvent.change(input, { target: { value: target.slice(0, 40) } });
    expect(container.querySelector(".streak-running-milestone")).toHaveTextContent("连击x5");

    expect(streakSound.mock.calls).toEqual([
      [true, 10], [true, 20], [true, 30], [true, 40],
    ]);
    const art = Array.from(container.querySelectorAll(".streak-pop .milestone-text"));
    expect(art.map((element) => [element.textContent, element.getAttribute("data-art")])).toEqual([
      ["Start!", "red-italic"],
      ["x5", "blue-shadow"], ["x10", "blue-shadow"],
      ["x15", "red-italic"], ["x20", "red-italic"],
      ["x25", "purple-spark"], ["x30", "purple-spark"],
      ["x35", "gold-serif"], ["x40", "gold-serif"],
    ]);

    const wrong = target[40] === "?" ? "!" : "?";
    fireEvent.change(input, { target: { value: target.slice(0, 40) + wrong } });
    expect(stopStreakSound).toHaveBeenCalledOnce();
    expect(audioMocks.playKeySound).toHaveBeenLastCalledWith("error", true, "butter-thock");
    expect(container.querySelector(".streak-pop .milestone-text")).toBeInTheDocument();
  });
});
