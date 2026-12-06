import { Platform } from "react-native";
import { ModalSheetFrame } from "@/components/modal-sheet-frame";
import { TimerPickerModal } from "@/features/timer/components/timer-picker-modal";

export default function TimerPickerModalRoute() {
  if (Platform.OS === "android") {
    return (
      <ModalSheetFrame>
        <TimerPickerModal />
      </ModalSheetFrame>
    );
  }

  return <TimerPickerModal />;
}
