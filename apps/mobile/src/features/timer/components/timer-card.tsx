import { cva } from "class-variance-authority";
import { useRouter } from "expo-router";
import { Pause, Pencil, Play, RotateCcw } from "lucide-react-native";
import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import {
  selectDisplaySeconds,
  useTimerStore,
} from "@/features/timer/stores/timer-store";
import type { TimerState } from "@/features/timer/types";
import { formatTimerClock } from "@/features/timer/utils";
import { THEME } from "@/theme";
import { cn } from "@/utils/cn";

type TimerStatus = TimerState["status"];

const timerCardVariants = cva(
  "h-[270px] w-[340px] justify-around self-center rounded-3xl border-0 px-7 pt-6 pb-[18px] shadow-none",
  {
    variants: {
      status: {
        restoring: "bg-secondary",
        idle: "bg-secondary",
        paused: "bg-secondary",
        running: "bg-popover",
        finished: "bg-primary",
      } satisfies Record<TimerStatus, string>,
    },
  }
);

const timerTextVariants = cva(
  "text-center font-jetbrains-mono-extrabold text-[76px] leading-[92px] tracking-tight",
  {
    variants: {
      status: {
        restoring: "text-foreground",
        idle: "text-foreground",
        paused: "text-foreground",
        running: "text-foreground",
        finished: "text-primary-foreground",
      } satisfies Record<TimerStatus, string>,
    },
  }
);

// NativeWind の shadow クラスはネイティブでの見た目が保証されないため、影は style で指定する
const TIMER_CARD_SHADOW_STYLES: Partial<Record<TimerStatus, ViewStyle>> = {
  running: {
    elevation: 6,
    shadowColor: THEME.light.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  finished: {
    elevation: 8,
    shadowColor: THEME.light.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 24,
  },
};

export function TimerCard() {
  const router = useRouter();
  const timerState = useTimerStore((state) => state.timer);
  const pauseTimer = useTimerStore((state) => state.pause);
  const resetTimer = useTimerStore((state) => state.reset);
  const startOrResumeTimer = useTimerStore((state) => state.start);
  const isTimerActionDisabled = timerState.status === "restoring";
  const isRunning = timerState.status === "running";
  const isFinished = timerState.status === "finished";
  const isStartDisabled =
    timerState.status === "restoring" || timerState.durationSeconds === 0;
  const formattedRemainingTime = formatTimerClock(
    useTimerStore(selectDisplaySeconds)
  );

  const handleOpenTimerPicker = () => {
    router.push("/timer-picker-modal");
  };

  let timerActionButtons: ReactNode;

  if (isFinished) {
    timerActionButtons = (
      <TimerActionButton
        accessibilityLabel="タイマーをリセット"
        disabled={isTimerActionDisabled}
        onPress={resetTimer}
        variant="secondary"
      >
        <Icon as={RotateCcw} className="size-[22px] text-primary" />
      </TimerActionButton>
    );
  } else if (isRunning) {
    timerActionButtons = (
      <TimerActionButton
        accessibilityLabel="タイマーを一時停止"
        disabled={isTimerActionDisabled}
        onPress={() => pauseTimer()}
        variant="primary"
      >
        <Icon as={Pause} className="size-[26px] text-primary-foreground" />
      </TimerActionButton>
    );
  } else {
    timerActionButtons = (
      <>
        <TimerActionButton
          accessibilityLabel="タイマー時間を編集"
          disabled={isTimerActionDisabled}
          onPress={handleOpenTimerPicker}
          variant="secondary"
        >
          <Icon as={Pencil} className="size-[22px] text-primary" />
        </TimerActionButton>
        <TimerActionButton
          accessibilityLabel="タイマーを開始"
          disabled={isStartDisabled}
          onPress={startOrResumeTimer}
          variant="primary"
        >
          <Icon as={Play} className="size-[26px] text-primary-foreground" />
        </TimerActionButton>
        <TimerActionButton
          accessibilityLabel="タイマーをリセット"
          disabled={isTimerActionDisabled}
          onPress={resetTimer}
          variant="secondary"
        >
          <Icon as={RotateCcw} className="size-[22px] text-primary" />
        </TimerActionButton>
      </>
    );
  }

  return (
    <Card
      className={timerCardVariants({ status: timerState.status })}
      style={TIMER_CARD_SHADOW_STYLES[timerState.status]}
    >
      <Text
        adjustsFontSizeToFit
        className={timerTextVariants({ status: timerState.status })}
        numberOfLines={1}
      >
        {formattedRemainingTime}
      </Text>

      <View className="flex-row items-center justify-center gap-6">
        {timerActionButtons}
      </View>
    </Card>
  );
}

interface TimerActionButtonProps extends Omit<ButtonProps, "variant"> {
  variant: "primary" | "secondary";
}

function TimerActionButton({
  variant,
  className,
  hitSlop = 8,
  ...props
}: TimerActionButtonProps) {
  const buttonVariant = variant === "primary" ? "default" : "outline";

  return (
    <Button
      className={cn(
        "rounded-full",
        variant === "primary"
          ? "h-14 w-14"
          : "h-[52px] w-[52px] border-0 bg-background shadow-none active:bg-secondary active:opacity-50",
        className
      )}
      hitSlop={hitSlop}
      size="icon"
      variant={buttonVariant}
      {...props}
    />
  );
}
