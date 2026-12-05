import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import {
  deleteAccount,
  reauthenticate,
  type SignInProvider,
  signInWithProvider,
  signOut,
} from "@/features/account/account-actions";
import { authClient } from "@/lib/auth/client";
import { showErrorToast } from "@/lib/toast";
import { cn } from "@/utils/cn";

const SIGN_IN_OPTIONS: { label: string; provider: SignInProvider }[] = [
  { label: "Apple でサインイン", provider: "apple" },
  { label: "Google でサインイン", provider: "google" },
];
const TIMER_RUNNING_MESSAGE = "タイマーを止めてからもう一度お試しください";

export function AccountSection() {
  const user = authClient.useSession().data?.user;
  const [isBusy, setIsBusy] = useState(false);

  const runExclusively = async (
    action: () => Promise<void>,
    failure: string
  ) => {
    setIsBusy(true);
    try {
      await action();
    } catch {
      showErrorToast(failure);
    } finally {
      setIsBusy(false);
    }
  };

  const handleSignIn = (provider: SignInProvider) =>
    runExclusively(
      () => signInWithProvider(provider),
      "サインインに失敗しました"
    );

  const handleSignOut = () =>
    runExclusively(async () => {
      const result = await signOut();
      if (result === "unsynced") {
        showErrorToast("通信できる状態でもう一度お試しください");
      } else if (result === "timer-running") {
        showErrorToast(TIMER_RUNNING_MESSAGE);
      }
    }, "ログアウトに失敗しました");

  const handleDeleteAccount = () =>
    runExclusively(async () => {
      let result = await deleteAccount();
      const shouldReauthenticate =
        result === "reauthenticate" &&
        (await new Promise<boolean>((resolve) => {
          Alert.alert(
            "もう一度サインインしてください",
            "アカウントを削除する前に、確認のためサインインし直す必要があります。",
            [
              {
                text: "キャンセル",
                style: "cancel",
                onPress: () => resolve(false),
              },
              { text: "サインイン", onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) }
          );
        }));
      if (shouldReauthenticate) {
        if ((await reauthenticate()) === "account-mismatch") {
          showErrorToast(
            "別のアカウントでサインインしたため、削除を中止しました"
          );
          return;
        }
        result = await deleteAccount();
      }
      if (result === "timer-running") {
        showErrorToast(TIMER_RUNNING_MESSAGE);
      }
    }, "アカウントの削除に失敗しました");

  if (!user || user.isAnonymous) {
    return (
      <View className="gap-2.5">
        <Text className="text-muted-foreground text-xs leading-5">
          サインインすると、ほかの端末と記録を同期できます
        </Text>
        {SIGN_IN_OPTIONS.map(({ label, provider }) => (
          <Button
            className="h-11 rounded-xl shadow-none"
            disabled={isBusy}
            key={provider}
            onPress={() => {
              handleSignIn(provider);
            }}
            variant="secondary"
          >
            <Text className="font-medium text-sm">{label}</Text>
          </Button>
        ))}
      </View>
    );
  }

  return (
    <Card className="gap-0 overflow-hidden rounded-xl border-0 bg-secondary py-0 shadow-none">
      <View className="h-12 justify-center px-4">
        <Text className="text-muted-foreground text-sm" numberOfLines={1}>
          {user.email}
        </Text>
      </View>
      <Separator />
      <AccountActionRow
        disabled={isBusy}
        label="ログアウト"
        onPress={() => {
          handleSignOut();
        }}
      />
      <Separator />
      <AccountActionRow
        disabled={isBusy}
        isDestructive
        label="アカウントを削除"
        onPress={() => {
          Alert.alert(
            "アカウントを削除しますか？",
            "サーバーとこの端末の記録がすべて削除されます。この操作は取り消せません。",
            [
              { text: "キャンセル", style: "cancel" },
              {
                text: "削除",
                style: "destructive",
                onPress: () => {
                  handleDeleteAccount();
                },
              },
            ]
          );
        }}
      />
    </Card>
  );
}

interface AccountActionRowProps {
  disabled: boolean;
  isDestructive?: boolean;
  label: string;
  onPress: () => void;
}

function AccountActionRow({
  disabled,
  isDestructive = false,
  label,
  onPress,
}: AccountActionRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      className="h-12 justify-center px-4 active:bg-muted active:opacity-50 disabled:opacity-50"
      disabled={disabled}
      onPress={onPress}
    >
      <Text className={cn("text-sm", isDestructive && "text-destructive")}>
        {label}
      </Text>
    </Pressable>
  );
}
