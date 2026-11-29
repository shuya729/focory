import { openBrowserAsync } from "expo-web-browser";
import { useState } from "react";
import {
  type Settings,
  useSettingsStore,
} from "@/features/settings/stores/settings-store";
import type { BehaviorValue } from "@/features/settings/types";
import { showErrorToast } from "@/lib/toast";

type TextSettingField = "objective" | "purpose";

export function useSettings() {
  const behavior = useSettingsStore((state) => state.behavior);
  const savedObjective = useSettingsStore((state) => state.objective);
  const savedPurpose = useSettingsStore((state) => state.purpose);
  const save = useSettingsStore((state) => state.save);
  const [draft, setDraft] = useState<Partial<Pick<Settings, TextSettingField>>>(
    {}
  );

  const saveDraft = (field: TextSettingField) => {
    const value = draft[field];
    if (value === undefined) {
      return;
    }
    save(field, value);
    setDraft(({ [field]: _saved, ...rest }) => rest);
  };

  return {
    handleChangeBehavior: (value: BehaviorValue) => save("behavior", value),
    handleChangeObjective: (objective: string) =>
      setDraft((current) => ({ ...current, objective })),
    handleChangePurpose: (purpose: string) =>
      setDraft((current) => ({ ...current, purpose })),
    handleEndEditingObjective: () => saveDraft("objective"),
    handleEndEditingPurpose: () => saveDraft("purpose"),
    objective: draft.objective ?? savedObjective,
    purpose: draft.purpose ?? savedPurpose,
    selectedBehavior: behavior,
    openLink: async (url: string) => {
      try {
        await openBrowserAsync(url);
      } catch {
        showErrorToast("リンクを開けませんでした");
      }
    },
  };
}
