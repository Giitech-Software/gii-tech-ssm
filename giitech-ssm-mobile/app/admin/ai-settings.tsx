import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { setTenantTeacherAiAccess } from "../../src/services/tenantTeacherAiService";
import {
  defaultMobileAiSettings,
  fetchAiSettings,
  saveAiSettings,
  type MobileAiSettings,
} from "../../src/services/adminAiSettingsService";
export default function AdminAiSettingsPage() {
  const [settings, setSettings] = useState<MobileAiSettings>(
    defaultMobileAiSettings,
  );
  const [teacherEnabled, setTeacherEnabled] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void fetchAiSettings()
      .then(setSettings)
      .catch((value) =>
        setError(
          value instanceof Error
            ? value.message
            : "Unable to load AI settings.",
        ),
      );
  }, []);
  const update = (key: keyof MobileAiSettings, value: string) =>
    setSettings((current) => ({
      ...current,
      [key]: Math.max(0, Number(value)),
    }));
  const save = async () => {
    try {
      await saveAiSettings(settings);
      await setTenantTeacherAiAccess(teacherEnabled);
      setMessage("AI settings and teacher access saved.");
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to save AI settings.",
      );
    }
  };
  return (
    <AdminPageShell
      title="AI cost controls"
      subtitle="Manage usage limits, token pricing, budget protection, and teacher access."
    >
      <View className="mt-5 gap-3 rounded-2xl border-[3px] border-violet-600 bg-violet-50 p-5 shadow-sm">
        {(
          [
            ["dailyGenerationLimit", "Daily generation limit"],
            ["inputCostPerMillion", "Input cost per million tokens"],
            ["outputCostPerMillion", "Output cost per million tokens"],
            ["monthlyBudget", "Monthly budget (0 disables)"],
          ] as const
        ).map(([key, label]) => (
          <View key={key}>
            <Text className="mb-1 text-sm font-bold text-slate-700">
              {label}
            </Text>
            <TextInput
              keyboardType="decimal-pad"
              value={String(settings[key])}
              onChangeText={(value) => update(key, value)}
              className="rounded-xl border border-slate-200 px-4 py-3"
            />
          </View>
        ))}
        <View className="mt-2 flex-row items-center justify-between">
          <View className="mr-4 flex-1">
            <Text className="text-sm font-bold text-slate-700">
              Allow teachers to use AI
            </Text>
            <Text className="mt-1 text-xs leading-5 text-slate-500">
              Controls AI grading and AI class analysis for this school.
            </Text>
          </View>
          <Pressable
            onPress={() => setTeacherEnabled((value) => !value)}
            className={`rounded-full px-4 py-2 ${teacherEnabled ? "bg-emerald-600" : "bg-slate-300"}`}
          >
            <Text className="font-bold text-white">
              {teacherEnabled ? "Enabled" : "Disabled"}
            </Text>
          </Pressable>
        </View>
        <Pressable
          onPress={() => void save()}
          className="mt-2 rounded-xl bg-primary px-4 py-3"
        >
          <Text className="text-center font-bold text-white">
            Save settings
          </Text>
        </Pressable>
      </View>
      {!!message && (
        <Text className="mt-4 rounded-xl bg-emerald-100 p-4 text-emerald-700">
          {message}
        </Text>
      )}
      {!!error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
    </AdminPageShell>
  );
}
