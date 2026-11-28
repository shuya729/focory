import { useMutation } from "@tanstack/react-query";
import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import { DEFAULT_BEHAVIOR_OPTION } from "@/constants/settings-constants";
import type { UserSettings } from "@/types/settings";
import { showErrorToast } from "@/utils/toast-utils";
import { type SettingsChange, useSettingsData } from "./data/use-settings-data";

export function useSettings() {
  const { query, save } = useSettingsData();
  const [draft, setDraft] = useState<Partial<UserSettings>>({});
  const settings = {
    behavior: DEFAULT_BEHAVIOR_OPTION.value,
    objective: "",
    purpose: "",
    ...query.data,
    ...draft,
  };
  const link = useMutation({
    mutationFn: (url: string) => openBrowserAsync(url),
    retry: false,
    onError: () => showErrorToast("リンクを開けませんでした"),
  });
  // 保存に成功したフィールドだけ入力中の値を消す。失敗したら入力をそのまま残す
  const saveField = (change: SettingsChange) => {
    save.mutate(change, {
      onSuccess: () => setDraft(({ [change.field]: _saved, ...rest }) => rest),
    });
  };
  return {
    handleChangeBehavior: (behavior: UserSettings["behavior"]) => {
      setDraft((current) => ({ ...current, behavior }));
      saveField({ field: "behavior", value: behavior });
    },
    handleChangeObjective: (objective: string) => {
      setDraft((current) => ({ ...current, objective }));
    },
    handleChangePurpose: (purpose: string) => {
      setDraft((current) => ({ ...current, purpose }));
    },
    handleEndEditingObjective: () => {
      if (draft.objective !== undefined) {
        saveField({ field: "objective", value: draft.objective });
      }
    },
    handleEndEditingPurpose: () => {
      if (draft.purpose !== undefined) {
        saveField({ field: "purpose", value: draft.purpose });
      }
    },
    objective: settings.objective,
    purpose: settings.purpose,
    selectedBehavior: settings.behavior,
    onClickLink: (url: string) => link.mutate(url),
  };
}
