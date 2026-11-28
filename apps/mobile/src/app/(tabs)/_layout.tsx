import { TopTabs } from "expo-router/js-top-tabs";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageIndicatorDots } from "@/components/elements/page-indicator-dots";
import { useInitialPushTokenRegistration } from "@/hooks/use-initial-push-token-registration";
import { useTimerRuntime } from "@/hooks/use-timer-runtime";

export const unstable_settings = {
  anchor: "index",
};

export default function TabsLayout() {
  useInitialPushTokenRegistration();
  useTimerRuntime();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <TopTabs
        backBehavior="initialRoute"
        tabBar={({ state }) => (
          <PageIndicatorDots
            currentPage={state.index}
            pagesLength={state.routes.length}
          />
        )}
        tabBarPosition="bottom"
      >
        <TopTabs.Screen name="settings" />
        <TopTabs.Screen name="index" />
        <TopTabs.Screen name="archive" />
      </TopTabs>
    </SafeAreaView>
  );
}
