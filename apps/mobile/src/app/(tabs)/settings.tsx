import { useFocusEffect, useRouter } from "expo-router";
import { ChevronRight, ExternalLink } from "lucide-react-native";
import { Fragment, type ReactNode, useCallback } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import PageHeaderIconButton from "@/components/elements/page-header-icon-button";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Text } from "@/components/ui/text";
import { Textarea } from "@/components/ui/textarea";
import {
  BEHAVIOR_OPTIONS,
  SETTINGS_LINKS,
} from "@/constants/settings-constants";
import { useSettings } from "@/hooks/use-settings";
import { cn } from "@/utils/cn";

function SettingsScreen() {
  const router = useRouter();
  const {
    handleChangeBehavior,
    handleChangeObjective,
    handleChangePurpose,
    handleEndEditingObjective,
    handleEndEditingPurpose,
    objective,
    onClickLink,
    purpose,
    selectedBehavior,
  } = useSettings();

  // 横スワイプでタブを離れても入力欄のフォーカスが外れるよう、キーボードを閉じて onEndEditing を発火させる
  useFocusEffect(useCallback(() => () => Keyboard.dismiss(), []));

  return (
    <View className="flex-1 px-6 pt-2 pb-2">
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        <View className="flex-1">
          <View className="flex-row items-center justify-between">
            <View className="h-11 w-11" />
            <Text className="font-semibold text-lg">設定</Text>
            <PageHeaderIconButton
              accessibilityLabel="タイマー画面に移動"
              onPress={() => router.navigate("/")}
            >
              <Icon as={ChevronRight} className="size-5 text-ring" />
            </PageHeaderIconButton>
          </View>

          <ScrollView
            className="flex-1"
            keyboardDismissMode="on-drag"
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View className="gap-7 py-2">
              <FormSection label="目的">
                <Input
                  className="rounded-xl border-border bg-card text-sm shadow-none placeholder:text-muted-foreground"
                  onChangeText={handleChangeObjective}
                  onEndEditing={handleEndEditingObjective}
                  placeholder="集中したいことを入力"
                  underlineColorAndroid="transparent"
                  value={objective}
                />
              </FormSection>

              <FormSection label="なぜ">
                <Textarea
                  className="min-h-28 rounded-xl border-border bg-card text-sm leading-6 shadow-none placeholder:text-muted-foreground"
                  onChangeText={handleChangePurpose}
                  onEndEditing={handleEndEditingPurpose}
                  placeholder="なぜそれをやりたいのか、理由を書いてみよう"
                  underlineColorAndroid="transparent"
                  value={purpose}
                />
              </FormSection>

              <FormSection label="振る舞い">
                <View className="gap-2.5">
                  <View className="flex-row gap-2.5">
                    {BEHAVIOR_OPTIONS.slice(0, 3).map((behaviorOption) => (
                      <BehaviorChipButton
                        isSelected={selectedBehavior === behaviorOption.value}
                        key={behaviorOption.value}
                        label={behaviorOption.label}
                        onPress={() => {
                          handleChangeBehavior(behaviorOption.value);
                        }}
                      />
                    ))}
                  </View>
                  <View className="flex-row gap-2.5">
                    {BEHAVIOR_OPTIONS.slice(3).map((behaviorOption) => (
                      <BehaviorChipButton
                        isSelected={selectedBehavior === behaviorOption.value}
                        key={behaviorOption.value}
                        label={behaviorOption.label}
                        onPress={() => {
                          handleChangeBehavior(behaviorOption.value);
                        }}
                      />
                    ))}
                  </View>
                </View>
              </FormSection>

              <FormSection label="リンク">
                <Card className="gap-0 overflow-hidden rounded-xl border-0 bg-secondary py-0 shadow-none">
                  {SETTINGS_LINKS.map((settingLink, index) => (
                    <Fragment key={settingLink.url}>
                      {index > 0 ? <Separator /> : null}
                      <LinkRow
                        label={settingLink.label}
                        onClick={() => {
                          onClickLink(settingLink.url);
                        }}
                      />
                    </Fragment>
                  ))}
                </Card>
              </FormSection>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

interface FormSectionProps {
  children: ReactNode;
  label: string;
}

function FormSection({ children, label }: FormSectionProps) {
  return (
    <View className="gap-2">
      <Label className="font-semibold text-foreground text-sm">{label}</Label>
      {children}
    </View>
  );
}

interface BehaviorChipButtonProps extends Omit<ButtonProps, "variant"> {
  isSelected: boolean;
  label: string;
}

function BehaviorChipButton({
  isSelected,
  label,
  className,
  ...props
}: BehaviorChipButtonProps) {
  return (
    <Button
      accessibilityState={{ selected: isSelected }}
      className={cn("h-10 flex-1 rounded-full shadow-none", className)}
      variant={isSelected ? "default" : "secondary"}
      {...props}
    >
      <Text className="text-center font-medium text-[13px]">{label}</Text>
    </Button>
  );
}

interface LinkRowProps {
  label: string;
  onClick: () => void;
}

function LinkRow({ label, onClick }: LinkRowProps) {
  return (
    <Pressable
      accessibilityLabel={`${label}を開く`}
      accessibilityRole="link"
      className="h-12 flex-row items-center justify-between px-4 active:bg-muted active:opacity-50"
      onPress={onClick}
    >
      <Text className="text-sm">{label}</Text>
      <Icon as={ExternalLink} className="size-[18px] text-muted-foreground" />
    </Pressable>
  );
}

export default SettingsScreen;
