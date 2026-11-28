import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect } from "react";
import { archiveRepository } from "@/repositories/archive-repository";
import { showErrorToast } from "@/utils/toast-utils";

export function useArchiveData() {
  const { data, error } = useLiveQuery(archiveRepository.selectRecords());
  useEffect(() => {
    if (error) {
      showErrorToast("過去の記録の読み込みに失敗しました");
    }
  }, [error]);
  return { data };
}
