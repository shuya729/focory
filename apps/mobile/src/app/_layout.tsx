import "react-native-get-random-values";
import { ThemeProvider } from "expo-router/react-navigation";
import "@/global.css";
import { PortalHost } from "@rn-primitives/portal";
import { setNotificationHandler } from "expo-notifications";
import { type NativeStackNavigationOptions, Stack } from "expo-router";
import { hide, preventAutoHideAsync } from "expo-splash-screen";
import { useEffect } from "react";
import { Platform, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Toaster } from "@/components/toaster";
import { useAppBootstrap } from "@/hooks/use-app-bootstrap";
import { NAV_THEME, THEME } from "@/theme";

preventAutoHideAsync();

// メッセージは画面に表示されるため、アプリを開いている間は通知を出さない
setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export const unstable_settings = {
  anchor: "(tabs)",
};

// Android の formSheet は 2 つ目のホイールピッカーのスクロールを奪うため使わない
const timerPickerModalOptions = Platform.select<NativeStackNavigationOptions>({
  android: {
    animation: "fade",
    contentStyle: { backgroundColor: "transparent" },
    presentation: "transparentModal",
  },
  default: {
    contentStyle: { backgroundColor: THEME.light.background },
    presentation: "formSheet",
    sheetAllowedDetents: "fitToContents",
    sheetCornerRadius: 24,
  },
});

export default function RootLayout() {
  const { error, isReady } = useAppBootstrap();

  useEffect(() => {
    if (isReady || error) {
      hide();
    }
  }, [error, isReady]);

  if (!(isReady || error)) {
    return null;
  }

  if (error) {
    return (
      <View className="flex-1 items-center justify-center bg-background px-6">
        <Text className="text-center font-medium text-base text-foreground">
          アプリの初期化に失敗しました。再起動してもう一度お試しください。
        </Text>
      </View>
    );
  }

  return (
    <ThemeProvider value={NAV_THEME}>
      <SafeAreaProvider>
        <GestureHandlerRootView>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="timer-picker-modal"
              options={timerPickerModalOptions}
            />
          </Stack>
          <PortalHost />
          <Toaster />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </ThemeProvider>
  );
}
