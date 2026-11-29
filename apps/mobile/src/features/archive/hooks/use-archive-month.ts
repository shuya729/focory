import { addMonths } from "date-fns";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect, useMemo } from "react";
import { archiveRepository } from "@/features/archive/archive-repository";
import { buildArchiveMonth } from "@/features/archive/utils";
import { showErrorToast } from "@/lib/toast";

const ARCHIVE_LOAD_ERROR_TOAST_ID = "archive-load-error";

export function useArchiveMonth(monthStart: Date) {
  const { data, error } = useLiveQuery(
    archiveRepository.selectRecordsInRange(
      monthStart,
      addMonths(monthStart, 1)
    ),
    [monthStart]
  );

  useEffect(() => {
    if (error) {
      showErrorToast(
        "過去の記録の読み込みに失敗しました",
        ARCHIVE_LOAD_ERROR_TOAST_ID
      );
    }
  }, [error]);

  return useMemo(() => buildArchiveMonth(monthStart, data), [monthStart, data]);
}
