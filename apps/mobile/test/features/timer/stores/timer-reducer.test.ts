import { describe, expect, it } from "vitest";
import { timerReducer } from "@/features/timer/stores/timer-reducer";
import type { TimerState } from "@/features/timer/types";

const NOW = Date.UTC(2026, 0, 1);
const idle: TimerState = { status: "idle", durationSeconds: 600 };
const paused: TimerState = {
  status: "paused",
  durationSeconds: 600,
  remainingSeconds: 400,
  timerId: "timer",
};
const running: TimerState = {
  status: "running",
  archiveId: "archive",
  durationSeconds: 600,
  endsAt: NOW + 400_000,
  hasFinishFailed: false,
  remainingSeconds: 400,
  timerId: "timer",
};
const finished: TimerState = {
  status: "finished",
  durationSeconds: 600,
  timerId: "timer",
};

describe("復元", () => {
  it("保存したタイマーがなければ設定時間で待機する", () => {
    expect(
      timerReducer(
        { status: "restoring" },
        { type: "restored", timer: null, preferredDurationSeconds: 600 }
      )
    ).toEqual(idle);
  });
  it("未完了のタイマーは経過時間を差し引いて一時停止状態にする", () => {
    expect(
      timerReducer(
        { status: "restoring" },
        {
          type: "restored",
          timer: { id: "timer", durationSeconds: 900, elapsedSeconds: 300 },
          preferredDurationSeconds: 600,
        }
      )
    ).toEqual({
      status: "paused",
      durationSeconds: 900,
      remainingSeconds: 600,
      timerId: "timer",
    });
  });
  it("完了済みのタイマーは引き継がず設定時間で待機する", () => {
    expect(
      timerReducer(
        { status: "restoring" },
        {
          type: "restored",
          timer: { id: "timer", durationSeconds: 600, elapsedSeconds: 600 },
          preferredDurationSeconds: 300,
        }
      )
    ).toEqual({ status: "idle", durationSeconds: 300 });
  });
  it("不正な保存時間は設定時間に正規化する", () => {
    expect(
      timerReducer(
        { status: "restoring" },
        {
          type: "restored",
          timer: { id: "timer", durationSeconds: -1, elapsedSeconds: -1 },
          preferredDurationSeconds: 600,
        }
      )
    ).toEqual({ ...paused, remainingSeconds: 600 });
  });
  it("復元済みなら再度の復元を無視する", () => {
    expect(
      timerReducer(paused, {
        type: "restored",
        timer: null,
        preferredDurationSeconds: 900,
      })
    ).toBe(paused);
  });
});

describe("開始と一時停止", () => {
  it("待機中から開始すると全時間で終了予定時刻を決める", () => {
    expect(
      timerReducer(idle, {
        type: "started",
        archiveId: "archive",
        now: NOW,
        timerId: "timer",
      })
    ).toEqual({ ...running, endsAt: NOW + 600_000, remainingSeconds: 600 });
  });
  it("一時停止中から再開すると同じタイマーの残り時間で終了予定時刻を決める", () => {
    expect(
      timerReducer(paused, {
        type: "started",
        archiveId: "archive",
        now: NOW,
        timerId: "new-timer",
      })
    ).toEqual(running);
  });
  it("時間が 0 秒なら開始しない", () => {
    const zero: TimerState = { status: "idle", durationSeconds: 0 };
    expect(
      timerReducer(zero, {
        type: "started",
        archiveId: "archive",
        now: NOW,
        timerId: "timer",
      })
    ).toBe(zero);
  });
  it("終了予定時刻を過ぎてからの一時停止は完了状態にする", () => {
    expect(
      timerReducer(running, { type: "paused", now: running.endsAt + 100 })
    ).toEqual(finished);
  });
  it("一時停止時の残り時間は終了予定時刻と現在時刻から計算する", () => {
    expect(
      timerReducer(running, { type: "paused", now: NOW + 150_000 })
    ).toEqual({ ...paused, remainingSeconds: 250 });
  });
  it.each([
    running,
    finished,
    { status: "restoring" } as const,
  ])("$status では開始しない", (state) => {
    expect(
      timerReducer(state, {
        type: "started",
        archiveId: "other",
        now: NOW,
        timerId: "other",
      })
    ).toBe(state);
  });
});

describe("経過と完了", () => {
  it("tick で残り時間を終了予定時刻から計算する", () => {
    expect(
      timerReducer(running, { type: "ticked", now: NOW + 10_000 })
    ).toEqual({ ...running, remainingSeconds: 390 });
  });
  it("表示が変わらない tick では同じ状態を返す", () => {
    expect(timerReducer(running, { type: "ticked", now: NOW + 500 })).toBe(
      running
    );
  });
  it("tick で残り時間が 0 秒になると完了状態になる", () => {
    expect(
      timerReducer(running, { type: "ticked", now: running.endsAt })
    ).toEqual(finished);
  });
  it("完了の保存に失敗した後の tick では完了状態にしない", () => {
    const failed: TimerState = {
      ...running,
      hasFinishFailed: true,
      remainingSeconds: 0,
    };
    expect(timerReducer(failed, { type: "ticked", now: running.endsAt })).toBe(
      failed
    );
  });
  it("完了の保存に失敗したら実行中のまま失敗を記録する", () => {
    expect(timerReducer(running, { type: "finishFailed" })).toEqual({
      ...running,
      hasFinishFailed: true,
    });
  });
});

describe("リセットと時間設定", () => {
  it.each([
    paused,
    finished,
  ])("$status からのリセットは同じタイマーを全時間に戻す", (state) => {
    expect(
      timerReducer(state, {
        type: "reset",
        durationSeconds: 900,
        latestTimerId: "other",
      })
    ).toEqual({
      status: "paused",
      durationSeconds: 900,
      remainingSeconds: 900,
      timerId: "timer",
    });
  });
  it("待機中のリセットは最新のタイマーを全時間に戻す", () => {
    expect(
      timerReducer(idle, {
        type: "reset",
        durationSeconds: 900,
        latestTimerId: "latest",
      })
    ).toEqual({
      status: "paused",
      durationSeconds: 900,
      remainingSeconds: 900,
      timerId: "latest",
    });
  });
  it("リセット対象のタイマーがなければ待機状態にする", () => {
    expect(
      timerReducer(idle, {
        type: "reset",
        durationSeconds: 900,
        latestTimerId: null,
      })
    ).toEqual({ status: "idle", durationSeconds: 900 });
  });
  it("実行中はリセットも時間設定の変更も受け付けない", () => {
    expect(
      timerReducer(running, {
        type: "reset",
        durationSeconds: 900,
        latestTimerId: "timer",
      })
    ).toBe(running);
    expect(
      timerReducer(running, { type: "durationChanged", durationSeconds: 900 })
    ).toBe(running);
  });
  it("停止中に時間設定を変えると新しい時間で待機する", () => {
    expect(
      timerReducer(paused, { type: "durationChanged", durationSeconds: 900 })
    ).toEqual({ status: "idle", durationSeconds: 900 });
  });
});
describe("記録の消去", () => {
  it("停止中のタイマーを手放し、設定時間で待機する", () => {
    expect(
      timerReducer(paused, { type: "discarded", durationSeconds: 900 })
    ).toEqual({ status: "idle", durationSeconds: 900 });
  });
  it("実行中は手放さない", () => {
    expect(
      timerReducer(running, { type: "discarded", durationSeconds: 900 })
    ).toBe(running);
  });
});
