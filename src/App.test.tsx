import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";
import { essays, getEssayTarget } from "./data/essays";
import { practicePreferencesKey } from "./lib/practicePreferences";
import * as streakAudio from "./lib/streakAudio";

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("application flow", () => {
  it("stops practice music when another tab turns it off", () => {
    window.history.replaceState(null, "", "/#/essay/welcome-experiment");
    const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    vi.spyOn(HTMLMediaElement.prototype, "paused", "get").mockReturnValue(false);
    render(<App />);
    expect(play).toHaveBeenCalled();

    const key = practicePreferencesKey;
    const previous = window.localStorage.getItem(key)!;
    const next = JSON.stringify({ ...JSON.parse(previous), musicEnabled: false });
    window.localStorage.setItem(key, next);
    fireEvent(window, new StorageEvent("storage", {
      key,
      oldValue: previous,
      newValue: next,
      storageArea: window.localStorage,
    }));

    expect(screen.getByRole("switch", { name: "音乐关" })).toBeVisible();
    expect(pause).toHaveBeenCalled();
  });

  it("plays the xylophone directly from its settings click and lets the user retry", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/#/sounds");
    const play = vi.spyOn(HTMLMediaElement.prototype, "play")
      .mockRejectedValueOnce(new DOMException("Media unavailable", "NotSupportedError"))
      .mockResolvedValue(undefined);
    const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
    render(<App />);

    const wood = screen.getByRole("button", { name: /木琴轻拍/ });
    await user.click(wood);
    expect(await screen.findByRole("status")).toHaveTextContent("配乐加载失败");
    const player = play.mock.contexts[0] as HTMLAudioElement;
    expect(player.src).toContain("/essaykeys-music/wood.mp3");
    expect(player.preload).toBe("auto");

    await user.click(wood);
    expect(wood).toHaveTextContent("停止");
    expect(play.mock.contexts[1]).toBe(player);

    await user.click(screen.getByRole("switch", { name: "音乐开" }));
    expect(pause).toHaveBeenCalled();
    expect(wood).not.toHaveTextContent("停止");
    await user.click(wood);
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("selects an essay, completes it, and returns home", async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(screen.getByRole("heading", { name: "EssayKeys" })).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "选择一篇文章" }),
    ).toBeVisible();
    expect(
      screen.queryByText("雅思文章打字练习"),
    ).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /开始练习/ })).toHaveLength(
      essays.length,
    );
    expect(
      screen.getByRole("heading", {
        name: "Should University Education Be Free for Everyone?",
      }),
    ).toBeVisible();

    await user.click(screen.getAllByRole("button", { name: /开始练习/ })[0]);
    expect(
      screen.getByRole("heading", { name: essays[0].title }),
    ).toBeVisible();
    const progress = screen.getByRole("progressbar", { name: "练习进度" });
    expect(progress).toHaveAttribute("aria-valuenow", "0");
    const input = screen.getByLabelText("作文输入区");
    const target = getEssayTarget(essays[0]);
    const halfway = Math.floor(target.length / 2);
    fireEvent.change(input, { target: { value: target.slice(0, halfway) } });
    expect(progress).toHaveAttribute("aria-valuenow", String(Math.floor(halfway * 100 / target.length)));
    fireEvent.change(input, { target: { value: target.slice(0, 1) } });
    expect(progress).toHaveAttribute("aria-valuenow", "0");
    fireEvent.change(input, { target: { value: target } });

    expect(
      await screen.findByRole("heading", { name: "练习完成" }),
    ).toBeVisible();
    expect(screen.getByText("总用时")).toBeVisible();
    expect(screen.queryByRole("switch", { name: "特效" })).not.toBeInTheDocument();
    const dragon = screen.getByRole("button", { name: /^奶娃，/ });
    expect(dragon).toBeVisible();
    expect(screen.queryByRole("switch", { name: "奶娃" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "确认并返回" }));
    expect(screen.getByRole("heading", { name: "EssayKeys" })).toBeVisible();
    const dragonSwitch = screen.getByRole("switch", { name: "奶娃" });
    expect(dragonSwitch).toHaveAttribute("aria-checked", "true");
    await user.click(dragonSwitch);
    expect(dragonSwitch).toHaveAttribute("aria-checked", "false");
    expect(dragon).not.toBeVisible();
  });

  it("keeps typing when using practice switches and restarts the combo when effects are enabled", async () => {
    window.history.replaceState(null, "", "/#/essay/welcome-experiment");
    const user = userEvent.setup();
    const { container } = render(<App />);
    const input = screen.getByRole("textbox", { name: "作文输入区" });

    await user.keyboard("Wel");
    expect(container.querySelector(".streak-pop")).toHaveTextContent("Start!");
    await user.click(screen.getByRole("switch", { name: "音效开" }));
    await user.click(screen.getByRole("switch", { name: "音乐开" }));
    await user.click(screen.getByRole("switch", { name: "特效" }));
    expect(input).toHaveFocus();
    await user.keyboard("co");
    expect(input).toHaveValue("Welco");
    expect(container.querySelector(".streak-pop, .streak-running")).toBeNull();

    await user.click(screen.getByRole("switch", { name: "特效" }));
    expect(input).toHaveFocus();
    await user.keyboard("m");
    expect(container.querySelector(".streak-pop, .streak-running")).toBeNull();
    await user.keyboard("e");
    expect(container.querySelector(".streak-running")).toHaveTextContent("连击x2");
    await user.keyboard(" to");
    expect(input).toHaveValue("Welcome to");
    expect(container.querySelector(".streak-pop")).toHaveTextContent("x5");
  });

  it("warns before discarding a partially typed essay", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    render(<App />);

    await user.click(screen.getAllByRole("button", { name: /开始练习/ })[0]);
    const input = screen.getByLabelText("作文输入区");
    fireEvent.change(input, { target: { value: "T" } });

    await user.click(screen.getByRole("button", { name: "返回文章" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("heading", { name: essays[0].title }),
    ).toBeVisible();
  });

  it("keeps typed characters and excludes settings time from the result", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 0));
    window.history.replaceState(null, "", "/#/essay/welcome-experiment");
    render(<App />);

    fireEvent.change(screen.getByLabelText("作文输入区"), { target: { value: "W" } });
    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 1));
    fireEvent.click(screen.getByRole("button", { name: "设置" }));

    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 31));
    fireEvent.click(screen.getByRole("button", { name: "继续练习" }));
    const input = screen.getByLabelText("作文输入区");
    expect(input).toHaveValue("W");
    expect(input).toHaveFocus();

    vi.setSystemTime(new Date(2026, 0, 1, 12, 0, 33));
    fireEvent.change(input, { target: { value: "Welcome to EssayKeys!" } });
    expect(screen.getByText("00:03")).toBeVisible();
    expect(screen.getByText("84")).toBeVisible();
    expect(screen.getByText("WPM")).toBeVisible();
  });

  it("falls back safely for an unknown hash", () => {
    window.history.replaceState(null, "", "/#/unknown-route");
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "没有找到这篇文章" }),
    ).toBeVisible();
  });

  it("opens the sound picker and persists the selected pack", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(
      screen.getByRole("button", { name: "设置" }),
    );

    expect(
      screen.getByRole("heading", { name: "按键音" }),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "音效试打输入区" })).toHaveFocus();
    expect(
      screen.queryByRole("progressbar", { name: "试打进度" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /EdClub 原声/ }),
    ).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /玻璃泡泡/ }));
    expect(
      screen.getByRole("button", { name: /玻璃泡泡/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("音效试打输入区")).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: "点击这里开始试打" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "返回首页" }));
    expect(screen.queryByText("音效：玻璃泡泡")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "设置" }));
    expect(screen.getByRole("button", { name: /玻璃泡泡/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("automatically restarts the sound trial after one complete sentence", () => {
    vi.useFakeTimers();
    window.history.replaceState(null, "", "/#/sounds");
    const playReward = vi.spyOn(streakAudio, "playStreakSound").mockImplementation(() => {});
    const { container } = render(<App />);

    expect(screen.getByRole("heading", { name: "按键试听" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: /连击音效对比|连击搭配/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "试打连击音效" })).not.toBeInTheDocument();
    const input = screen.getByLabelText("音效试打输入区");
    fireEvent.change(input, {
      target: { value: "Welcome to EssayKeys!" },
    });

    expect(playReward).not.toHaveBeenCalled();
    expect(container.querySelector(".streak-pop, .streak-running")).toBeNull();
    expect(
      screen.queryByText("完成一次，正在重新开始…"),
    ).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(120);
    });
    expect(screen.queryByText(/已完成/)).not.toBeInTheDocument();
    expect(input).toHaveValue("");
  });
});
