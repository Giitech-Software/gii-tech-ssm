import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  createTerm,
  fetchTerms,
  type MobileTerm,
} from "../../src/services/adminTermService";
export default function AdminTermsPage() {
  const [yearId, setYearId] = useState("");
  const [items, setItems] = useState<MobileTerm[]>([]);
  const [name, setName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [holidays, setHolidays] = useState("");
  const [message, setMessage] = useState("");
  const load = async () => {
    if (!yearId.trim()) return setMessage("Enter an academic-year ID.");
    setItems(await fetchTerms(yearId.trim()));
  };
  const add = async () => {
    if (!yearId || !name || !startDate || !endDate)
      return setMessage("Complete all term fields.");
    await createTerm({
      academicYearId: yearId.trim(),
      name: name.trim(),
      startDate,
      endDate,
      holidays: holidays
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    });
    setMessage("Term created.");
    setName("");
    setHolidays("");
    await load();
  };
  const input =
    "mb-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900";
  return (
    <AdminPageShell
      title="Academic terms"
      subtitle="Create teaching periods and record holidays or midterm breaks."
    >
      <View className="mt-5 rounded-2xl border-[3px] border-emerald-600 bg-white p-5 shadow-sm">
        <Text className="mb-3 text-xs font-bold uppercase tracking-widest text-primary">
          Term setup
        </Text>
        <TextInput
          value={yearId}
          onChangeText={setYearId}
          placeholder="Academic year ID"
          placeholderTextColor="#94a3b8"
          className={input}
        />
        <Pressable
          onPress={() => void load()}
          className="rounded-xl bg-slate-100 px-4 py-3"
        >
          <Text className="text-center font-bold text-slate-700">
            Load terms
          </Text>
        </Pressable>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Term 1"
          placeholderTextColor="#94a3b8"
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
        />
        <TextInput
          value={startDate}
          onChangeText={setStartDate}
          placeholder="Start date YYYY-MM-DD"
          placeholderTextColor="#94a3b8"
          className={input}
        />
        <TextInput
          value={endDate}
          onChangeText={setEndDate}
          placeholder="End date YYYY-MM-DD"
          placeholderTextColor="#94a3b8"
          className={input}
        />
        <TextInput
          value={holidays}
          onChangeText={setHolidays}
          placeholder="Break dates: YYYY-MM-DD, YYYY-MM-DD"
          placeholderTextColor="#94a3b8"
          className={input}
        />
        <Pressable
          onPress={() => void add()}
          className="mt-1 rounded-xl bg-primary px-4 py-3"
        >
          <Text className="text-center font-bold text-white">Add term</Text>
        </Pressable>
      </View>
      {message && (
        <Text className="mt-4 rounded-xl bg-slate-100 p-4 text-slate-700">
          {message}
        </Text>
      )}
      <View className="mt-5 gap-3">
        {items.map((item) => (
          <View
            key={item.id}
            className="rounded-2xl border-[3px] border-emerald-600 bg-white p-5 shadow-sm"
          >
            <Text className="font-bold text-slate-900">{item.name}</Text>
            <Text className="mt-1 text-sm text-slate-500">
              {item.startDate} — {item.endDate}
            </Text>
            {!!item.holidays?.length && (
              <Text className="mt-2 text-xs text-amber-700">
                {item.holidays.length} break day(s) configured
              </Text>
            )}
          </View>
        ))}
      </View>
    </AdminPageShell>
  );
}
