import { describe, expect, it } from "vitest";
import { MAX_TIMER_DURATION_SECONDS } from "@/features/timer/constants";
import {
  calculateElapsedSeconds,
  calculateRemainingSeconds,
  clampTimerDurationSeconds,
  formatCompactDuration,
  formatTimerClock,
  normalizePositiveTimerDurationSeconds,
  splitTimerDurationSeconds,
  toTimerDurationSeconds,
} from "@/features/timer/utils";

describe("タイマーの時間計算", () => {
  it.each([
    [-1, 0],
    [Number.NaN, 0],
    [Number.POSITIVE_INFINITY, 0],
    [12.9, 12],
    [6000, MAX_TIMER_DURATION_SECONDS],
  ])("%s 秒を %s 秒に正規化する", (input, expected) => {
    expect(clampTimerDurationSeconds(input)).toBe(expected);
  });
  it("有効な設定時間を優先し、無効なら代替の時間を使う", () => {
    expect(normalizePositiveTimerDurationSeconds(900, 600)).toBe(900);
    expect(normalizePositiveTimerDurationSeconds(0, 600)).toBe(600);
    expect(normalizePositiveTimerDurationSeconds(-1, -1)).toBe(0);
  });
  it("分と秒の相互変換に上限を適用する", () => {
    expect(splitTimerDurationSeconds(125)).toEqual({ minutes: 2, seconds: 5 });
    expect(toTimerDurationSeconds(2, 5)).toBe(125);
    expect(toTimerDurationSeconds(100, 0)).toBe(MAX_TIMER_DURATION_SECONDS);
  });
  it("経過時間を計算し、負の値を返さない", () => {
    expect(calculateElapsedSeconds(600, 450)).toBe(150);
    expect(calculateElapsedSeconds(600, 700)).toBe(0);
  });
  it("時計と集計用の表示を整形する", () => {
    expect(formatTimerClock(65)).toBe("01:05");
    expect(formatCompactDuration(3600)).toBe("1h");
    expect(formatCompactDuration(3660)).toBe("1h 1m");
    expect(formatCompactDuration(120)).toBe("2m");
  });
  it.each([
    [10_000, 0, 10],
    [10_000, 1, 10],
    [10_000, 999, 10],
    [10_000, 1000, 9],
    [10_000, 10_000, 0],
    [10_000, 15_000, 0],
  ])("終了予定時刻 %i・現在 %i の残り時間は %i 秒（端数は切り上げ、負にならない）", (endsAt, now, expected) => {
    expect(calculateRemainingSeconds(endsAt, now)).toBe(expected);
  });
});
