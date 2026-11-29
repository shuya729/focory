import {
  addDays,
  differenceInSeconds,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDate,
  getDay,
  max,
  min,
  startOfDay,
  startOfMonth,
  subMonths,
} from "date-fns";
import { SECONDS_PER_HOUR, SECONDS_PER_MINUTE } from "@/constants/time";
import {
  DAY_CATEGORIES,
  NONE_DAY_CATEGORY,
  VERY_HIGH_DAY_CATEGORY,
} from "@/features/archive/constants";
import type {
  ArchiveMonth,
  ArchiveRecord,
  CalendarDay,
  DayCategory,
} from "@/features/archive/types";

const DAYS_PER_WEEK = 7;
const DAY_KEY_FORMAT = "yyyy-MM-dd";
const MONTH_KEY_FORMAT = "yyyy-MM";

export const getDayCategoryColorClassName = (category: DayCategory | null) =>
  category?.color ?? "bg-transparent";

export const classifyDayCategory = (totalSeconds: number): DayCategory => {
  if (totalSeconds <= 0) {
    return NONE_DAY_CATEGORY;
  }

  return (
    DAY_CATEGORIES.find(
      (dayCategory) =>
        dayCategory.maxSeconds !== null &&
        totalSeconds <= dayCategory.maxSeconds
    ) ?? VERY_HIGH_DAY_CATEGORY
  );
};

const accumulateArchiveSecondsByDay = (archiveRecords: ArchiveRecord[]) => {
  const dailySeconds = new Map<string, number>();

  for (const { startAt, endAt } of archiveRecords) {
    // 夏時間の切り替え日は 24 時間ではないため、日付で 1 日ずつ進める
    for (
      let dayStart = startOfDay(startAt);
      dayStart < endAt;
      dayStart = addDays(dayStart, 1)
    ) {
      const segmentSeconds = differenceInSeconds(
        min([addDays(dayStart, 1), endAt]),
        max([dayStart, startAt])
      );
      if (segmentSeconds > 0) {
        const dayKey = format(dayStart, DAY_KEY_FORMAT);
        dailySeconds.set(
          dayKey,
          (dailySeconds.get(dayKey) ?? 0) + segmentSeconds
        );
      }
    }
  }

  return dailySeconds;
};

const buildMonthWeeks = (
  monthStart: Date,
  dailySeconds: Map<string, number>
) => {
  const blankDay: CalendarDay = { category: null, dayOfMonth: null };
  const monthDays = eachDayOfInterval({
    start: monthStart,
    end: endOfMonth(monthStart),
  }).map(
    (day): CalendarDay => ({
      category: classifyDayCategory(
        dailySeconds.get(format(day, DAY_KEY_FORMAT)) ?? 0
      ),
      dayOfMonth: getDate(day),
    })
  );
  const leadingBlankCount = getDay(monthStart);
  const cellCount =
    Math.ceil((leadingBlankCount + monthDays.length) / DAYS_PER_WEEK) *
    DAYS_PER_WEEK;
  const cells = [
    ...Array.from({ length: leadingBlankCount }, () => blankDay),
    ...monthDays,
    ...Array.from(
      { length: cellCount - leadingBlankCount - monthDays.length },
      () => blankDay
    ),
  ];

  return Array.from({ length: cellCount / DAYS_PER_WEEK }, (_, weekIndex) =>
    cells.slice(weekIndex * DAYS_PER_WEEK, (weekIndex + 1) * DAYS_PER_WEEK)
  );
};

export const buildArchiveMonths = (
  archiveRecords: ArchiveRecord[],
  visibleMonthCount: number,
  today = new Date()
): ArchiveMonth[] => {
  const dailySeconds = accumulateArchiveSecondsByDay(archiveRecords);

  return Array.from({ length: visibleMonthCount }, (_, monthOffset) => {
    const monthStart = startOfMonth(subMonths(today, monthOffset));
    const monthKey = format(monthStart, MONTH_KEY_FORMAT);
    let totalSeconds = 0;
    for (const [dayKey, daySeconds] of dailySeconds) {
      if (dayKey.startsWith(`${monthKey}-`)) {
        totalSeconds += daySeconds;
      }
    }

    return {
      id: monthKey,
      title: format(monthStart, "yyyy年 MM月"),
      totalSeconds,
      weeks: buildMonthWeeks(monthStart, dailySeconds),
    };
  });
};

export const formatCompactDuration = (durationSeconds: number) => {
  const hours = Math.floor(durationSeconds / SECONDS_PER_HOUR);
  const minutes = Math.floor(
    (durationSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE
  );

  if (hours === 0) {
    return `${minutes}m`;
  }

  if (minutes === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${minutes}m`;
};
