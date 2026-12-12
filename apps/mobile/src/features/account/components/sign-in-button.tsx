import type { ReactNode } from "react";
import { Image, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import type { SignInProvider } from "@/features/account/account-actions";
import { AppleLogo } from "@/features/account/components/apple-logo";
import { cn } from "@/utils/cn";

const googleLogo = require("../../../../assets/images/sign-in/google-g-logo.png");

// Apple の文字の大きさは高さの約 43% に決まっている
const SIGN_IN_BUTTON_HEIGHT = 40;
const SIGN_IN_BUTTON_HIT_SLOP = { top: 2, bottom: 2 };
// 2 つのボタンでロゴと文字の位置をそろえる
const SIGN_IN_CONTENT_MIN_WIDTH = 220;

const SIGN_IN_BUTTON_STYLES = {
  apple: {
    title: "Appleでサインイン",
    logo: (
      <View style={{ marginLeft: 12, marginRight: 8 }}>
        <AppleLogo height={SIGN_IN_BUTTON_HEIGHT} />
      </View>
    ),
    buttonClassName: "bg-black",
    titleClassName: "font-normal text-[17px] text-white",
  },
  google: {
    title: "Googleでサインイン",
    logo: (
      <Image
        source={googleLogo}
        style={{ width: 20, height: 20, marginLeft: 16, marginRight: 12 }}
      />
    ),
    buttonClassName: "border border-[#8E918F] bg-[#131314]",
    // 指定は 14pt だが、Apple と見た目の大きさをそろえる
    titleClassName: "font-medium text-[#E3E3E3] text-[16px]",
  },
} satisfies Record<
  SignInProvider,
  {
    buttonClassName: string;
    logo: ReactNode;
    title: string;
    titleClassName: string;
  }
>;

interface SignInButtonProps {
  disabled: boolean;
  onPress: () => void;
  provider: SignInProvider;
}

export function SignInButton({
  disabled,
  onPress,
  provider,
}: SignInButtonProps) {
  const { buttonClassName, logo, title, titleClassName } =
    SIGN_IN_BUTTON_STYLES[provider];
  return (
    <Pressable
      accessibilityLabel={title}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className={cn(
        "flex-row items-center justify-center overflow-hidden rounded-xl active:opacity-80 disabled:opacity-50",
        buttonClassName
      )}
      disabled={disabled}
      hitSlop={SIGN_IN_BUTTON_HIT_SLOP}
      onPress={onPress}
      style={{ height: SIGN_IN_BUTTON_HEIGHT }}
    >
      <View
        className="flex-row items-center pr-4"
        style={{ minWidth: SIGN_IN_CONTENT_MIN_WIDTH }}
      >
        {logo}
        <Text className={titleClassName}>{title}</Text>
      </View>
    </Pressable>
  );
}
