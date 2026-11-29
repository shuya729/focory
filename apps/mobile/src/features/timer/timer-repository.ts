import { desc, eq } from "drizzle-orm";
import type { StoredTimer } from "@/features/timer/types";
import { db } from "@/lib/db/client";
import { archives, timers } from "@/lib/db/schema";

interface TimerSession {
  archiveId: string;
  timerId: string;
}

export const timerRepository = {
  findLatestTimer(): StoredTimer | undefined {
    return db
      .select({
        id: timers.id,
        durationSeconds: timers.durationSec,
        elapsedSeconds: timers.elapsedSec,
      })
      .from(timers)
      .orderBy(desc(timers.updatedAt), desc(timers.createdAt))
      .limit(1)
      .get();
  },
  startSession({
    archiveId,
    durationSeconds,
    startedAt,
    timerId,
  }: TimerSession & { durationSeconds: number; startedAt: Date }) {
    db.transaction((tx) => {
      tx.insert(timers)
        .values({
          createdAt: startedAt,
          durationSec: durationSeconds,
          elapsedSec: 0,
          id: timerId,
          updatedAt: startedAt,
        })
        .run();
      tx.insert(archives)
        .values({
          createdAt: startedAt,
          endAt: startedAt,
          id: archiveId,
          startAt: startedAt,
          timerId,
          updatedAt: startedAt,
        })
        .run();
    });
  },
  pauseSession({
    archiveId,
    elapsedSeconds,
    pausedAt,
    timerId,
  }: TimerSession & { elapsedSeconds: number; pausedAt: Date }) {
    db.transaction((tx) => {
      tx.update(timers)
        .set({
          elapsedSec: elapsedSeconds,
          updatedAt: pausedAt,
        })
        .where(eq(timers.id, timerId))
        .run();
      tx.update(archives)
        .set({
          endAt: pausedAt,
          updatedAt: pausedAt,
        })
        .where(eq(archives.id, archiveId))
        .run();
    });
  },
  restartSession({
    archiveId,
    restartedAt,
    timerId,
  }: TimerSession & { restartedAt: Date }) {
    db.insert(archives)
      .values({
        createdAt: restartedAt,
        endAt: restartedAt,
        id: archiveId,
        startAt: restartedAt,
        timerId,
        updatedAt: restartedAt,
      })
      .run();
  },
  finishSession({
    archiveId,
    durationSeconds,
    finishedAt,
    timerId,
  }: TimerSession & { durationSeconds: number; finishedAt: Date }) {
    db.transaction((tx) => {
      tx.update(timers)
        .set({
          elapsedSec: durationSeconds,
          updatedAt: finishedAt,
        })
        .where(eq(timers.id, timerId))
        .run();
      tx.update(archives)
        .set({
          endAt: finishedAt,
          updatedAt: finishedAt,
        })
        .where(eq(archives.id, archiveId))
        .run();
    });
  },
  resetTimer({
    timerId,
    durationSeconds,
  }: {
    timerId: string;
    durationSeconds: number;
  }) {
    db.update(timers)
      .set({
        durationSec: durationSeconds,
        elapsedSec: 0,
        updatedAt: new Date(),
      })
      .where(eq(timers.id, timerId))
      .run();
  },
};
