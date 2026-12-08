/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  activateAcademicYear,
  createAcademicYear,
  fetchAcademicYears,
  type MobileAcademicYear,
} from "../../src/services/adminAcademicYearService";
export default function AdminAcademicYearsPage() {
  const [items, setItems] = useState<MobileAcademicYear[]>([]);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [message, setMessage] = useState("");
  const load = useCallback(
    async () => setItems(await fetchAcademicYears()),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);
  const add = async () => {
    if (!name.trim() || !startDate || !endDate)
      return setMessage("Enter a name and both dates.");
    await createAcademicYear(name.trim(), startDate, endDate);
    setName("");
    setStartDate("");
    setEndDate("");
    setMessage("Academic year created.");
    await load();
  };
  return (
    <AdminPageShell
      title="Academic years"
      subtitle="Create school years and choose the active cycle."
    >
      <View className="mt-5 rounded-2xl border-[3px] border-amber-600 bg-white p-5">
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="2026/2027"
          className="mb-3 rounded-xl border border-slate-200 px-4 py-3"
        />
        <TextInput
          value={startDate}
          onChangeText={setStartDate}
          placeholder="Start date YYYY-MM-DD"
          className="mb-3 rounded-xl border border-slate-200 px-4 py-3"
        />
        <TextInput
          value={endDate}
          onChangeText={setEndDate}
          placeholder="End date YYYY-MM-DD"
          className="mb-3 rounded-xl border border-slate-200 px-4 py-3"
        />
        <Pressable
          onPress={() => void add()}
          className="rounded-xl bg-primary px-4 py-3"
        >
          <Text className="text-center font-bold text-white">
            Add academic year
          </Text>
        </Pressable>
      </View>
      {message && (
        <Text className="mt-4 rounded-xl bg-slate-100 p-4 text-slate-700">
          {message}
        </Text>
      )}
      <View className="mt-5 gap-3">
        {items.map((item) => (
          <View key={item.id} className="rounded-2xl border-[3px] border-amber-600 bg-white p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-bold text-slate-900">
                {item.name}
              </Text>
              {item.active && (
                <Text className="font-bold text-emerald-700">Active</Text>
              )}
            </View>
            <Text className="mt-1 text-sm text-slate-500">
              {item.startDate} — {item.endDate}
            </Text>
            {!item.active && (
              <Pressable
                onPress={() =>
                  void activateAcademicYear(item.id, items).then(load)
                }
                className="mt-3 self-start rounded-lg bg-primary px-3 py-2"
              >
                <Text className="font-bold text-white">Set active</Text>
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </AdminPageShell>
  );
}
