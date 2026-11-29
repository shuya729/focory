import { useState } from "react";
import { useSettingsStore } from "@/features/settings/stores/settings-store";

export function useSettingDraft(field: "objective" | "purpose") {
  const savedValue = useSettingsStore((state) => state[field]);
  const saveSetting = useSettingsStore((state) => state.save);
  const [draft, setDraft] = useState<string | null>(null);

  return {
    value: draft ?? savedValue,
    setValue: setDraft,
    save: () => {
      if (draft === null) {
        return;
      }
      saveSetting(field, draft);
      setDraft(null);
    },
  };
}
