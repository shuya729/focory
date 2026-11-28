// uuid の v7 が使う crypto.getRandomValues を、他のモジュールより先に用意する
import "react-native-get-random-values";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "expo-router/react-navigation";
import "../global.css";
import { PortalHost } from "@rn-primitives/portal";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { hide, preventAutoHideAsync } from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Toaster } from "@/components/elements/toaster";
import { TimerProvider } from "@/contexts/timer-context";
import { useAppBootstrap } from "@/hooks/use-app-bootstrap";
import { createQueryClient } from "@/lib/query/client";
import { NAV_THEME, THEME } from "@/theme";

preventAutoHideAsync();

export const unstable_settings = {
  anchor: "(tabs)",
};

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const [loaded] = useFonts({
    "JetBrainsMono-Bold": require("../../assets/fonts/JetBrainsMono-Bold.ttf"),
    "JetBrainsMono-ExtraBold": require("../../assets/fonts/JetBrainsMono-ExtraBold.ttf"),
    "JetBrainsMono-ExtraLight": require("../../assets/fonts/JetBrainsMono-ExtraLight.ttf"),
    "JetBrainsMono-Light": require("../../assets/fonts/JetBrainsMono-Light.ttf"),
    "JetBrainsMono-Medium": require("../../assets/fonts/JetBrainsMono-Medium.ttf"),
    "JetBrainsMono-Regular": require("../../assets/fonts/JetBrainsMono-Regular.ttf"),
    "JetBrainsMono-SemiBold": require("../../assets/fonts/JetBrainsMono-SemiBold.ttf"),
    "JetBrainsMono-Thin": require("../../assets/fonts/JetBrainsMono-Thin.ttf"),
  });
  const { error, isReady } = useAppBootstrap(loaded);

  useEffect(() => {
    if (loaded && (isReady || error)) {
      hide();
    }
  }, [error, isReady, loaded]);

  if (!(loaded && (isReady || error))) {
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
    <QueryClientProvider client={queryClient}>
      <ThemeProvider value={NAV_THEME}>
        <SafeAreaProvider>
          <GestureHandlerRootView>
            <TimerProvider>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen
                  name="timer-picker-modal"
                  options={{
                    // 中身の下にシートの余白が出るため、背景色をアプリに揃える
                    contentStyle: { backgroundColor: THEME.light.background },
                    presentation: "formSheet",
                    sheetAllowedDetents: "fitToContents",
                    sheetCornerRadius: 24,
                  }}
                />
              </Stack>
            </TimerProvider>
            <PortalHost />
            <Toaster />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
