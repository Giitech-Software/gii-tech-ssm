import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  getSettings,
  saveSettings,
  type StaffAttendanceSettings,
} from "../../src/services/staffAttendanceService";

const initial: StaffAttendanceSettings = {
  startTime: "08:00",
  closingTime: "16:00",
  graceMinutes: 15,
  staffQrEnabled: false,
  staffBiometricEnabled: true,
  verificationMode: "biometric",
};
export default function StaffAttendanceSettingsPage() {
  const [settings, setSettings] = useState(initial);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    void getSettings()
      .then(setSettings)
      .catch(() => undefined);
  }, []);
  const setMode = (
    verificationMode: StaffAttendanceSettings["verificationMode"],
  ) =>
    setSettings({
      ...settings,
      verificationMode,
      staffBiometricEnabled:
        verificationMode === "biometric" || verificationMode === "both",
      staffQrEnabled: verificationMode === "qr" || verificationMode === "both",
    });
  const save = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await saveSettings(settings);
      setNotice("Staff attendance policy saved.");
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to save attendance policy. Check your administrator permissions.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <AdminPageShell
      title="Staff attendance policy"
      subtitle="Configure attendance hours and the verification method required for staff check-in."
    >
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
        <Text className="text-lg font-extrabold text-slate-900">
          Attendance hours
        </Text>
        <TextInput
          className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
          onChangeText={(startTime) => setSettings({ ...settings, startTime })}
          placeholder="Start time: 08:00"
          value={settings.startTime}
        />
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
          onChangeText={(closingTime) =>
            setSettings({ ...settings, closingTime })
          }
          placeholder="Closing time: 16:00"
          value={settings.closingTime}
        />
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
          keyboardType="number-pad"
          onChangeText={(value) =>
            setSettings({ ...settings, graceMinutes: Number(value) || 0 })
          }
          placeholder="Grace minutes"
          value={String(settings.graceMinutes)}
        />
      </View>
      <View className="mt-5 rounded-3xl border-[3px] border-violet-600 bg-white p-5">
        <Text className="text-lg font-extrabold text-slate-900">
          Required verification
        </Text>
        {(["biometric", "qr", "facial", "both", "disabled"] as const).map(
          (mode) => (
            <Pressable
              key={mode}
              onPress={() => setMode(mode)}
              className={`mt-3 rounded-2xl border p-4 ${settings.verificationMode === mode ? "border-primary bg-primary" : "border-slate-200"}`}
            >
              <Text
                className={`font-bold ${settings.verificationMode === mode ? "text-white" : "text-slate-900"}`}
              >
                {mode === "qr"
                  ? "Staff QR verification"
                  : mode === "biometric"
                    ? "Device biometric verification"
                    : mode === "facial"
                      ? "Facial recognition"
                      : mode === "both"
                        ? "Device biometric and staff QR"
                        : "Disable attendance capture"}
              </Text>
            </Pressable>
          ),
        )}
        <Pressable
          disabled={saving}
          onPress={() => void save()}
          className="mt-5 rounded-2xl bg-primary p-4"
        >
          <Text className="text-center font-bold text-white">
            {saving ? "Saving..." : "Save attendance policy"}
          </Text>
        </Pressable>
        {error && (
          <Text className="mt-4 rounded-2xl bg-red-50 p-4 font-semibold text-red-700">
            {error}
          </Text>
        )}
        {notice && (
          <Text className="mt-4 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
            {notice}
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
