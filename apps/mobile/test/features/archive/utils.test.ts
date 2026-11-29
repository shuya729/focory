import { afterEach, describe, expect, it } from "vitest";
import {
  buildArchiveMonth,
  classifyDayCategory,
  formatCompactDuration,
} from "@/features/archive/utils";

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  process.env.TZ = ORIGINAL_TZ;
});
describe("アーカイブ集計", () => {
  it("記録なしでも月のカレンダーを作る", () => {
    const month = buildArchiveMonth(new Date(2026, 9, 1), []);
    expect(month).toMatchObject({
      id: "2026-10",
      title: "2026年 10月",
      totalSeconds: 0,
    });
    expect(
      month.weeks.flat().filter((day) => day.dayOfMonth !== null)
    ).toHaveLength(31);
  });
  it("同じ日の複数記録を月の合計へ加算する", () => {
    const records = [
      {
        startAt: new Date(2026, 9, 2, 10),
        endAt: new Date(2026, 9, 2, 10, 20),
      },
      {
        startAt: new Date(2026, 9, 2, 11),
        endAt: new Date(2026, 9, 2, 11, 10),
      },
    ];
    expect(buildArchiveMonth(new Date(2026, 9, 1), records).totalSeconds).toBe(
      1800
    );
  });
  it("月をまたぐ記録は、その月の日に含まれる分だけを集計する", () => {
    const records = [
      {
        startAt: new Date(2026, 8, 30, 23, 30),
        endAt: new Date(2026, 9, 1, 0, 30),
      },
    ];
    expect(
      [new Date(2026, 9, 1), new Date(2026, 8, 1)].map(
        (monthStart) => buildArchiveMonth(monthStart, records).totalSeconds
      )
    ).toEqual([1800, 1800]);
  });
  it("夏時間の切り替えをまたぐ記録もカレンダー上の日付で分ける", () => {
    process.env.TZ = "America/New_York";
    const records = [
      {
        startAt: new Date(2026, 9, 31, 12),
        endAt: new Date(2026, 10, 3, 12),
      },
    ];
    const november = buildArchiveMonth(new Date(2026, 10, 1), records);
    const days = november.weeks.flat().filter((day) => day.dayOfMonth !== null);
    expect(days[2]?.category).toEqual(classifyDayCategory(12 * 3600));
    expect(november.totalSeconds).toBe((25 + 24 + 12) * 3600);
  });
  it("0秒・逆転した区間を加算しない", () => {
    const at = new Date(2026, 9, 7, 12);
    expect(
      buildArchiveMonth(new Date(2026, 9, 1), [
        { startAt: at, endAt: at },
        { startAt: at, endAt: new Date(at.getTime() - 1000) },
      ]).totalSeconds
    ).toBe(0);
  });
  it("うるう年の2月を生成する", () => {
    const month = buildArchiveMonth(new Date(2024, 1, 1), [
      { startAt: new Date(2024, 1, 29), endAt: new Date(2024, 1, 29, 1) },
    ]);
    expect(month.totalSeconds).toBe(3600);
    expect(
      month.weeks.flat().filter((day) => day.dayOfMonth !== null)
    ).toHaveLength(29);
  });
  it.each([
    [0, "none"],
    [7200, "low"],
    [7201, "medium"],
    [14_401, "high"],
    [21_601, "very-high"],
  ])("%s 秒を %s に分類する", (seconds, expected) => {
    expect(classifyDayCategory(Number(seconds)).key).toBe(expected);
  });
});
it("集計時間を時間と分で短く表示する", () => {
  expect(formatCompactDuration(3600)).toBe("1h");
  expect(formatCompactDuration(3660)).toBe("1h 1m");
  expect(formatCompactDuration(120)).toBe("2m");
});
