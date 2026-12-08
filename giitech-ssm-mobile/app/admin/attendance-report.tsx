/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Share, Text, TextInput, View } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import {
  fetchAdminOperations,
  type AdminAttendanceRecord,
} from "../../src/services/adminOperationsService";
import { fetchAcademicYears } from "../../src/services/adminAcademicYearService";
import {
  fetchTerms,
  type MobileTerm,
} from "../../src/services/adminTermService";

type Period = "day" | "week" | "month" | "term" | "year";
const today = () => new Date().toISOString().slice(0, 10);
const range = (period: Period, anchor: string, term?: MobileTerm) => {
  if (period === "term" && term)
    return { start: term.startDate, end: term.endDate };
  if (period === "day") return { start: anchor, end: anchor };
  const point = new Date(`${anchor}T00:00:00`);
  const start = new Date(point);
  const end = new Date(point);
  if (period === "week") {
    const day = point.getDay() || 7;
    start.setDate(point.getDate() - day + 1);
    end.setDate(start.getDate() + 6);
  } else if (period === "year") {
    start.setMonth(0, 1);
    end.setMonth(11, 31);
  } else {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1);
    end.setDate(0);
  }
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
};

export default function AdminAttendanceReportPage() {
  const { user } = useAuth();
  const [records, setRecords] = useState<AdminAttendanceRecord[]>([]);
  const [terms, setTerms] = useState<MobileTerm[]>([]);
  const [period, setPeriod] = useState<Period>("month");
  const [date, setDate] = useState(today());
  const [termId, setTermId] = useState("all");
  const [classId, setClassId] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const [operations, years] = await Promise.all([
        fetchAdminOperations(user.uid),
        fetchAcademicYears(),
      ]);
      setRecords(operations.attendance);
      setTerms(
        (await Promise.all(years.map((year) => fetchTerms(year.id)))).flat(),
      );
      setOffline(operations.source === "cache");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load attendance report.",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const selectedTerm = terms.find((item) => item.id === termId);
  const dates = range(period, date, selectedTerm);
  const classes = [
    ...new Set(records.map((item) => item.classId).filter(Boolean)),
  ];
  const filtered = useMemo(
    () =>
      records.filter(
        (item) =>
          item.date >= dates.start &&
          item.date <= dates.end &&
          (classId === "all" || item.classId === classId) &&
          (!search ||
            `${item.studentName} ${item.studentId}`
              .toLowerCase()
              .includes(search.toLowerCase())) &&
          (termId === "all" ||
            (selectedTerm &&
              item.date >= selectedTerm.startDate &&
              item.date <= selectedTerm.endDate)),
      ),
    [classId, dates.end, dates.start, records, search, selectedTerm, termId],
  );
  const counts = {
    Present: filtered.filter((item) => item.status === "Present").length,
    Late: filtered.filter((item) => item.status === "Late").length,
    Excused: filtered.filter((item) => item.status === "Excused").length,
    Absent: filtered.filter((item) => item.status === "Absent").length,
  };
  const rate = filtered.length
    ? Math.round(((counts.Present + counts.Late) / filtered.length) * 100)
    : 0;
  const exportCsv = async () => {
    const quote = (value: unknown) =>
      `"${String(value || "").replace(/"/g, '""')}"`;
    const csv = [
      "Student,Student ID,Date,Class,Status",
      ...filtered.map((item) =>
        [item.studentName, item.studentId, item.date, item.classId, item.status]
          .map(quote)
          .join(","),
      ),
    ].join("\n");
    await Share.share({ title: `Attendance ${period} report`, message: csv });
  };
  const exportPdf = async () => {
    const rows = filtered
      .map(
        (item) =>
          `<tr><td>${item.studentName}</td><td>${item.studentId}</td><td>${item.date}</td><td>${item.classId || "-"}</td><td>${item.status}</td></tr>`,
      )
      .join("");
    const result = await Print.printToFileAsync({
      html: `<html><body style="font-family:Arial;padding:24px"><h1>Attendance report</h1><p>${period.toUpperCase()} · ${dates.start} to ${dates.end}</p><p>Attendance rate: ${rate}%</p><table style="width:100%;border-collapse:collapse"><tr><th>Student</th><th>ID</th><th>Date</th><th>Class</th><th>Status</th></tr>${rows}</table></body></html>`,
    });
    if (await Sharing.isAvailableAsync())
      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share attendance PDF",
      });
  };
  return (
    <AdminPageShell
      title="Attendance report"
      subtitle="Review student attendance by learner, class, staff-recorded method, and academic period."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={offline}
        onRefresh={load}
      />
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-bold uppercase tracking-widest text-slate-500">
            Report period
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              disabled={!filtered.length}
              onPress={() => void exportCsv()}
              className="rounded-xl bg-primary px-3 py-2"
            >
              <Text className="text-xs font-bold text-white">CSV</Text>
            </Pressable>
            <Pressable
              disabled={!filtered.length}
              onPress={() => void exportPdf()}
              className="rounded-xl bg-slate-900 px-3 py-2"
            >
              <Text className="text-xs font-bold text-white">PDF</Text>
            </Pressable>
          </View>
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {(["day", "week", "month", "term", "year"] as Period[]).map(
            (item) => (
              <Pressable
                key={item}
                onPress={() => setPeriod(item)}
                className={`rounded-full px-4 py-3 ${period === item ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={`text-xs font-bold capitalize ${period === item ? "text-white" : "text-slate-700"}`}
                >
                  {item}
                </Text>
              </Pressable>
            ),
          )}
        </View>
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
          value={date}
          onChangeText={setDate}
          placeholder="Anchor date: YYYY-MM-DD"
          placeholderTextColor="#94a3b8"
        />
        <View className="mt-3 flex-row flex-wrap gap-2">
          {terms.slice(0, 6).map((term) => (
            <Pressable
              key={term.id}
              onPress={() => {
                setTermId(term.id);
                setPeriod("term");
              }}
              className={`rounded-xl p-3 ${termId === term.id ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                numberOfLines={1}
                className={`text-xs font-bold ${termId === term.id ? "text-white" : "text-slate-700"}`}
              >
                {term.name}
              </Text>
            </Pressable>
          ))}
        </View>
        <View className="mt-3 flex-row flex-wrap gap-2">
          {["all", ...classes].map((item) => (
            <Pressable
              key={item}
              onPress={() => setClassId(item)}
              className={`rounded-xl p-3 ${classId === item ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                className={`text-xs font-bold ${classId === item ? "text-white" : "text-slate-700"}`}
              >
                {item === "all" ? "All classes" : item}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
          value={search}
          onChangeText={setSearch}
          placeholder="Search student name or ID"
          placeholderTextColor="#94a3b8"
        />
        <Text className="mt-3 text-xs text-slate-500">
          Showing {dates.start} to {dates.end}
        </Text>
      </View>
      <View className="mt-5 flex-row flex-wrap justify-between">
        {(
          [
            ["Rate", `${rate}%`],
            ["Present", counts.Present],
            ["Late", counts.Late],
            ["Excused", counts.Excused],
            ["Absent", counts.Absent],
          ] as const
        ).map(([label, value]) => (
          <Metric key={label} label={label} value={String(value)} />
        ))}
      </View>
      <View className="mt-4 rounded-3xl border-[3px] border-emerald-600 bg-white p-5">
        <Text className="font-extrabold text-slate-900">
          Status distribution
        </Text>
        <View className="mt-4 h-5 flex-row overflow-hidden rounded-full">
          {(
            [
              ["Present", "bg-emerald-500"],
              ["Late", "bg-amber-400"],
              ["Excused", "bg-blue-500"],
              ["Absent", "bg-red-500"],
            ] as const
          ).map(([label, color]) => (
            <View
              key={label}
              className={color}
              style={{
                width: `${filtered.length ? (counts[label] / filtered.length) * 100 : 0}%`,
              }}
            />
          ))}
        </View>
        <View className="mt-3 flex-row flex-wrap gap-3">
          {Object.entries(counts).map(([label, value]) => (
            <Text key={label} className="text-xs text-slate-600">
              {label}: <Text className="font-bold">{value}</Text>
            </Text>
          ))}
        </View>
      </View>
      {filtered.map((item) => (
        <View
          key={item.id}
          className="mt-3 rounded-2xl border-[3px] border-violet-600 bg-white p-4"
        >
          <Text className="font-extrabold text-slate-900">
            {item.studentName}
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            {item.studentId} · {item.date} · {item.classId || "No class"}
          </Text>
          <Text
            className={`mt-2 font-bold ${item.status === "Present" ? "text-emerald-600" : item.status === "Late" ? "text-amber-600" : item.status === "Excused" ? "text-blue-600" : "text-red-600"}`}
          >
            {item.status}
          </Text>
        </View>
      ))}
      {!loading && !filtered.length && (
        <Text className="mt-5 rounded-2xl border-[3px] border-violet-600 bg-white p-5 text-center text-sm text-slate-500">
          No attendance records found.
        </Text>
      )}
    </AdminPageShell>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View className="surface mb-2 w-[18%] min-w-[30%] p-3">
      <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </Text>
      <Text className="mt-2 text-lg font-black text-primary">{value}</Text>
    </View>
  );
}
