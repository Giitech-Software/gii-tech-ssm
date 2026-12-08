import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  defaultMobileBands,
  getMobileGrading,
  mobileProfileBands,
  saveMobileGrading,
  type MobileEducationLevel,
  type MobileGradeBand,
} from "../../src/services/adminGradingService";

export default function AdminGradingPage() {
  const [level, setLevel] = useState<MobileEducationLevel>("shs");
  const [bands, setBands] = useState<MobileGradeBand[]>(defaultMobileBands);
  const [classWeight, setClassWeight] = useState(30);
  const [examWeight, setExamWeight] = useState(70);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void getMobileGrading().then((result) => {
      setLevel(result.educationLevel);
      setBands(result.bands);
      setClassWeight(result.classScoreWeight);
      setExamWeight(result.examScoreWeight);
    });
  }, []);
  const changeLevel = (next: MobileEducationLevel) => {
    setLevel(next);
    setBands(mobileProfileBands[next]);
  };
  const update = (index: number, key: keyof MobileGradeBand, value: string) =>
    setBands((current) =>
      current.map((band, item) =>
        item === index
          ? {
              ...band,
              [key]: key === "grade" || key === "label" ? value : Number(value),
            }
          : band,
      ),
    );
  const save = async () => {
    if (classWeight + examWeight !== 100)
      return setError("Weights must total 100%.");
    setSaving(true);
    setError("");
    try {
      await saveMobileGrading(bands, classWeight, examWeight, level);
      setMessage("Grading profile saved.");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to save grading profile.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <AdminPageShell
      title="Grading configuration"
      subtitle="Configure Preschool, Primary/JHS, and SHS grading profiles."
    >
      <View className="mt-5 gap-3">
        <View className="rounded-3xl border-[3px] border-blue-600 bg-white p-5">
          <Text className="font-extrabold text-slate-900">Education level</Text>
          <View className="mt-3 flex-row flex-wrap gap-2">
            {(
              ["preschool", "primary_jhs", "shs"] as MobileEducationLevel[]
            ).map((item) => (
              <Pressable
                key={item}
                onPress={() => changeLevel(item)}
                className={`rounded-full px-4 py-3 ${level === item ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={`text-xs font-bold ${level === item ? "text-white" : "text-slate-700"}`}
                >
                  {item === "primary_jhs" ? "Primary/JHS" : item.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <View className="rounded-3xl border-[3px] border-violet-600 bg-white p-5">
          <Text className="font-extrabold text-slate-900">Score weighting</Text>
          <View className="mt-3 flex-row gap-2">
            <TextInput
              keyboardType="numeric"
              value={String(classWeight)}
              onChangeText={(value) => setClassWeight(Number(value))}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-3"
              placeholder="Class %"
            />
            <TextInput
              keyboardType="numeric"
              value={String(examWeight)}
              onChangeText={(value) => setExamWeight(Number(value))}
              className="flex-1 rounded-xl border border-slate-200 px-3 py-3"
              placeholder="Exam %"
            />
          </View>
        </View>
        {bands.map((band, index) => (
          <View
            key={`${band.grade}-${index}`}
            className="rounded-3xl border-[3px] border-emerald-600 bg-white p-4"
          >
            <View className="flex-row gap-2">
              <TextInput
                value={band.grade}
                onChangeText={(value) => update(index, "grade", value)}
                className="w-20 rounded-xl border border-slate-200 px-3 py-3 font-bold"
              />
              <TextInput
                value={band.label}
                onChangeText={(value) => update(index, "label", value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-3"
              />
            </View>
            <View className="mt-2 flex-row gap-2">
              <TextInput
                keyboardType="numeric"
                value={String(band.min)}
                onChangeText={(value) => update(index, "min", value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-3"
              />
              <TextInput
                keyboardType="numeric"
                value={String(band.max)}
                onChangeText={(value) => update(index, "max", value)}
                className="flex-1 rounded-xl border border-slate-200 px-3 py-3"
              />
              <TextInput
                keyboardType="numeric"
                value={String(band.points)}
                onChangeText={(value) => update(index, "points", value)}
                className="w-20 rounded-xl border border-slate-200 px-3 py-3"
              />
            </View>
          </View>
        ))}
        <Pressable
          disabled={saving}
          onPress={() => void save()}
          className="rounded-2xl bg-primary px-4 py-4"
        >
          <Text className="text-center font-bold text-white">
            {saving ? "Saving..." : "Save grading profile"}
          </Text>
        </Pressable>
        {message && (
          <Text className="rounded-2xl bg-emerald-50 p-4 text-emerald-700">
            {message}
          </Text>
        )}
        {error && (
          <Text className="rounded-2xl bg-red-50 p-4 text-red-700">
            {error}
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
