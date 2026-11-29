import { startOfMonth, subMonths } from "date-fns";
import { useMemo, useState } from "react";
import {
  ARCHIVE_MONTHS_INCREMENT,
  INITIAL_ARCHIVE_MONTHS_COUNT,
} from "@/features/archive/constants";

export function useArchiveCalendar() {
  const [visibleMonthCount, setVisibleMonthCount] = useState(
    INITIAL_ARCHIVE_MONTHS_COUNT
  );

  // 月初の Date は各月の監視の deps になるため、同じ月では同じ参照を保つ
  const monthStarts = useMemo(() => {
    const thisMonthStart = startOfMonth(new Date());
    return Array.from({ length: visibleMonthCount }, (_, monthOffset) =>
      subMonths(thisMonthStart, monthOffset)
    );
  }, [visibleMonthCount]);

  const loadMoreMonths = () =>
    setVisibleMonthCount((current) => current + ARCHIVE_MONTHS_INCREMENT);
  return { monthStarts, loadMoreMonths };
}
