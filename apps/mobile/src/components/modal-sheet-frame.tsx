import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { SlideInDown } from "react-native-reanimated";

interface ModalSheetFrameProps {
  children: ReactNode;
}

const SHEET_CORNER_RADIUS = 24;

export function ModalSheetFrame({ children }: ModalSheetFrameProps) {
  const router = useRouter();

  return (
    <View className="flex-1 justify-end">
      <Pressable
        accessibilityLabel="閉じる"
        accessibilityRole="button"
        className="bg-black/40"
        onPress={() => router.back()}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View entering={SlideInDown} style={styles.sheet}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    borderTopLeftRadius: SHEET_CORNER_RADIUS,
    borderTopRightRadius: SHEET_CORNER_RADIUS,
    overflow: "hidden",
  },
});
