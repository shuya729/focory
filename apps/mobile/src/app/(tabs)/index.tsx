import { useRouter } from "expo-router";
import { CalendarDays, Settings } from "lucide-react-native";
import { View } from "react-native";
import PageHeaderIconButton from "@/components/elements/page-header-icon-button";
import TimerBotMessage from "@/components/elements/timer-bot-message";
import TimerCard from "@/components/elements/timer-card";
import { Icon } from "@/components/ui/icon";

function TimerScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 px-6 pt-2 pb-2">
      <View className="flex-1">
        <View className="flex-row items-center justify-between">
          <PageHeaderIconButton
            accessibilityLabel="設定画面に移動"
            onPress={() => router.navigate("/settings")}
          >
            <Icon as={Settings} className="size-[22px] text-ring" />
          </PageHeaderIconButton>
          <PageHeaderIconButton
            accessibilityLabel="アーカイブ画面に移動"
            onPress={() => router.navigate("/archive")}
          >
            <Icon as={CalendarDays} className="size-[22px] text-ring" />
          </PageHeaderIconButton>
        </View>

        <View className="flex-1 items-center justify-between py-2">
          <TimerCard />
          <TimerBotMessage />
        </View>
      </View>
    </View>
  );
}

export default TimerScreen;
