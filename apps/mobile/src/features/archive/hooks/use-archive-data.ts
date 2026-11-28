import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { useEffect } from "react";
import { archiveRepository } from "@/features/archive/archive-repository";
import { showErrorToast } from "@/lib/toast";

export function useArchiveData() {
  const { data, error } = useLiveQuery(archiveRepository.selectRecords());
  useEffect(() => {
    if (error) {
      showErrorToast("過去の記録の読み込みに失敗しました");
    }
  }, [error]);
  return { data };
}
