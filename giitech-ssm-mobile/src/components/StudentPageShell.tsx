import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TenantIdentityCard } from "./TenantIdentityCard";
import { useRouter } from "expo-router";

type StudentPageShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

export function StudentPageShell({
  title,
  subtitle,
  children,
}: StudentPageShellProps) {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-slate-100">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerClassName="mx-auto w-full max-w-3xl px-5 pb-12 pt-5"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <Pressable
            className="btn-secondary mb-5 self-start"
            onPress={router.back}
          >
            <Text className="text-sm font-bold text-sky-700">
              ‹ Back to dashboard
            </Text>
          </Pressable>
          <TenantIdentityCard />
          <View className="rounded-3xl border-[3px] border-blue-800 bg-blue-700 p-6 shadow-lg shadow-blue-950/30">
            <Text className="text-xs font-bold uppercase tracking-widest text-sky-200">
              Student dashboard
            </Text>
            <Text className="mt-3 text-3xl font-black text-white">{title}</Text>
            <Text className="mt-2 text-sm leading-5 text-blue-100">
              {subtitle}
            </Text>
          </View>
          <View className="mt-2">{children}</View>
          <Text className="mt-8 text-center text-xs text-slate-500">
            ASTEM-SSM, all rights reserved.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
