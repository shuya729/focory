import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect, useMemo, useState } from "react";
import { archiveRepository } from "@/features/archive/archive-repository";
import {
  ARCHIVE_MONTHS_INCREMENT,
  INITIAL_ARCHIVE_MONTHS_COUNT,
} from "@/features/archive/constants";
import { buildArchiveMonths } from "@/features/archive/utils";
import { showErrorToast } from "@/lib/toast";

export function useArchiveCalendar() {
  const { data, error } = useLiveQuery(archiveRepository.selectRecords());
  const [visibleMonthCount, setVisibleMonthCount] = useState(
    INITIAL_ARCHIVE_MONTHS_COUNT
  );

  useEffect(() => {
    if (error) {
      showErrorToast("過去の記録の読み込みに失敗しました");
    }
  }, [error]);

  const archiveMonths = useMemo(
    () => buildArchiveMonths(data ?? [], visibleMonthCount),
    [data, visibleMonthCount]
  );
  const loadMoreMonths = () =>
    setVisibleMonthCount((current) => current + ARCHIVE_MONTHS_INCREMENT);
  return { archiveMonths, loadMoreMonths };
}
