import { TopTabs } from "expo-router/js-top-tabs";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageIndicatorDots } from "@/components/elements/page-indicator-dots";
import { useInitialPushTokenRegistration } from "@/hooks/use-initial-push-token-registration";

export const unstable_settings = {
  anchor: "index",
};

export default function TabsLayout() {
  // どの画面から起動しても登録されるよう、3 画面に共通のレイアウトで行う
  useInitialPushTokenRegistration();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <TopTabs
        backBehavior="initialRoute"
        // ボタンでの移動をアニメーションさせると、移動中のタッチでページが止まり、
        // ナビゲーションの状態と表示がずれる。横スワイプのアニメーションには影響しない
        screenOptions={{ animationEnabled: false }}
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
