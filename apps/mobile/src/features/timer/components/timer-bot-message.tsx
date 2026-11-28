import { useEffect, useState } from "react";
import { View } from "react-native";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { Text } from "@/components/ui/text";
import {
  TIMER_MESSAGE_LOADING_FRAMES,
  TIMER_MESSAGE_LOADING_INTERVAL_MS,
} from "@/features/timer/constants";
import { useTimerMessageStore } from "@/features/timer/stores/timer-message-store";

const focoryIcon = require("../../../../assets/images/focory.png");

function TimerBotMessage() {
  const isGenerating = useTimerMessageStore((state) => state.isGenerating);
  const message = useTimerMessageStore((state) => state.message);
  const [frameIndex, setFrameIndex] = useState(0);

  useEffect(() => {
    if (!isGenerating) {
      return;
    }
    setFrameIndex(0);
    const interval = setInterval(
      () =>
        setFrameIndex(
          (current) => (current + 1) % TIMER_MESSAGE_LOADING_FRAMES.length
        ),
      TIMER_MESSAGE_LOADING_INTERVAL_MS
    );
    return () => clearInterval(interval);
  }, [isGenerating]);

  if (!(isGenerating || message)) {
    return null;
  }

  return (
    <View className="w-full flex-row items-end gap-3">
      <Avatar alt="Focory" className="size-11">
        <AvatarImage source={focoryIcon} />
        <AvatarFallback className="bg-secondary">
          <Text className="font-semibold text-primary text-xs">F</Text>
        </AvatarFallback>
      </Avatar>
      <Card className="flex-1 gap-0 rounded-t-3xl rounded-br-3xl rounded-bl-2xl border-0 bg-muted p-4 shadow-none">
        <Text className="text-base text-popover-foreground">
          {isGenerating ? TIMER_MESSAGE_LOADING_FRAMES[frameIndex] : message}
        </Text>
      </Card>
    </View>
  );
}

export default TimerBotMessage;
