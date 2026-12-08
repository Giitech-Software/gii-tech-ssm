/* Staff attendance reports are hydrated from Firebase and academic-year data on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Share, Text, TextInput, View } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { collection, getDocs, orderBy, query } from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { db } from "../../src/firebaseConfig";
import { fetchAcademicYears } from "../../src/services/adminAcademicYearService";
import {
  fetchTerms,
  type MobileTerm,
} from "../../src/services/adminTermService";

type Period = "day" | "week" | "month" | "term";
type StaffRecord = {
  id: string;
  staffId?: string;
  date?: string;
  status?: string;
  verificationMethod?: string;
  checkInAt?: string;
  movementEvents?: Array<{
    type: string;
    time?: string;
    reason?: string;
    earlyDeparture?: boolean;
  }>;
  note?: string;
};
const today = () => new Date().toISOString().slice(0, 10);
function range(period: Period, anchor: string, term?: MobileTerm) {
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
  } else {
    start.setDate(1);
    end.setMonth(start.getMonth() + 1);
    end.setDate(0);
  }
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}
export default function StaffAttendanceReportPage() {
  const [records, setRecords] = useState<StaffRecord[]>([]);
  const [terms, setTerms] = useState<MobileTerm[]>([]);
  const [period, setPeriod] = useState<Period>("day");
  const [date, setDate] = useState(today());
  const [termId, setTermId] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [snapshot, years] = await Promise.all([
        getDocs(
          query(collection(db, "staffAttendance"), orderBy("date", "desc")),
        ),
        fetchAcademicYears(),
      ]);
      setRecords(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as StaffRecord[],
      );
      setTerms(
        (await Promise.all(years.map((year) => fetchTerms(year.id)))).flat(),
      );
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to load staff attendance.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const selectedTerm = terms.find((item) => item.id === termId);
  const dates = range(period, date, selectedTerm);
  const filtered = useMemo(
    () =>
      records.filter((item) => {
        const recordDate = item.date || "";
        return (
          recordDate >= dates.start &&
          recordDate <= dates.end &&
          (status === "all" || item.status === status) &&
          (!search ||
            `${item.staffId} ${item.note || ""}`
              .toLowerCase()
              .includes(search.toLowerCase())) &&
          (termId === "all" ||
            (recordDate >= (selectedTerm?.startDate || "") &&
              recordDate <= (selectedTerm?.endDate || "")))
        );
      }),
    [
      dates.end,
      dates.start,
      records,
      search,
      selectedTerm?.endDate,
      selectedTerm?.startDate,
      status,
      termId,
    ],
  );
  const present = filtered.filter((item) => item.status === "present").length;
  const exportCsv = async () => {
    const quote = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const csv = [
      "Staff ID,Date,Status,Verification,Check-in time,Movement events",
      ...filtered.map((item) =>
        [
          item.staffId || "",
          item.date || "",
          item.status || "",
          item.verificationMethod || "",
          item.checkInAt || "",
          String(item.movementEvents?.length || 0),
        ]
          .map((value) => quote(String(value)))
          .join(","),
      ),
    ].join("\n");
    await Share.share({
      title: `Staff attendance ${period} report`,
      message: csv,
    });
  };
  const exportPdf = async () => {
    const rows = filtered
      .map(
        (item) =>
          `<tr><td>${item.staffId || "-"}</td><td>${item.date || "-"}</td><td>${item.status || "-"}</td><td>${item.verificationMethod || "-"}</td><td>${item.checkInAt ? new Date(item.checkInAt).toLocaleTimeString() : "-"}</td></tr>`,
      )
      .join("");
    const result = await Print.printToFileAsync({
      html: `<html><body style="font-family:Arial;padding:24px"><h1>Staff attendance report</h1><p>${period.toUpperCase()} · ${dates.start} to ${dates.end}</p><table style="width:100%;border-collapse:collapse"><tr><th>Staff ID</th><th>Date</th><th>Status</th><th>Verification</th><th>Check-in</th></tr>${rows}</table></body></html>`,
    });
    if (await Sharing.isAvailableAsync())
      await Sharing.shareAsync(result.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Share staff attendance PDF",
      });
  };
  return (
    <AdminPageShell
      title="Staff attendance oversight"
      subtitle="Review staff check-ins, verification methods, and movement events."
    >
      {error && (
        <Text className="mt-5 rounded-2xl bg-red-50 p-4 text-red-700">
          {error}
        </Text>
      )}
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
          {(["day", "week", "month", "term"] as Period[]).map((item) => (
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
          ))}
        </View>
        <TextInput
          className="mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
          value={date}
          onChangeText={setDate}
          placeholder="Anchor date: YYYY-MM-DD"
        />
        <View className="mt-3 flex-row gap-2">
          {terms.slice(0, 4).map((term) => (
            <Pressable
              key={term.id}
              onPress={() => {
                setTermId(term.id);
                setPeriod("term");
              }}
              className={`flex-1 rounded-xl p-3 ${termId === term.id ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                numberOfLines={1}
                className={`text-center text-xs font-bold ${termId === term.id ? "text-white" : "text-slate-700"}`}
              >
                {term.name}
              </Text>
            </Pressable>
          ))}
        </View>
        <View className="mt-3 flex-row gap-2">
          <TextInput
            className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
            value={search}
            onChangeText={setSearch}
            placeholder="Staff ID or note"
          />
          <Pressable
            onPress={() =>
              setStatus(
                status === "all"
                  ? "present"
                  : status === "present"
                    ? "late"
                    : status === "late"
                      ? "absent"
                      : "all",
              )
            }
            className="rounded-2xl bg-slate-100 px-4 py-3"
          >
            <Text className="text-xs font-bold capitalize text-slate-700">
              {status === "all" ? "All status" : status}
            </Text>
          </Pressable>
        </View>
        <Text className="mt-3 text-xs text-slate-500">
          Showing {dates.start} to {dates.end}
        </Text>
      </View>
      <View className="mt-5 flex-row justify-between">
        <Metric label="Present" value={String(present)} color="#10B981" />
        <Metric
          label="Late"
          value={String(
            filtered.filter((item) => item.status === "late").length,
          )}
          color="#F59E0B"
        />
        <Metric
          label="Absent"
          value={String(
            filtered.filter((item) => item.status === "absent").length,
          )}
          color="#EF4444"
        />
      </View>
      {loading ? (
        <Text className="mt-5 text-center text-sm text-slate-500">
          Loading staff records...
        </Text>
      ) : (
        filtered.map((item) => (
          <View
            key={item.id}
            className="mt-3 rounded-2xl border-[3px] border-violet-600 bg-white p-4"
          >
            <View className="flex-row justify-between">
              <Text className="font-extrabold text-slate-900">
                {item.staffId || "Staff member"}
              </Text>
              <Text className="font-bold capitalize text-white">
                {item.status || "recorded"}
              </Text>
            </View>
            <Text className="mt-1 text-xs text-slate-500">
              {item.date} · {item.verificationMethod || "manual"}
            </Text>
            <Text className="mt-2 text-sm text-slate-600">
              Check-in:{" "}
              {item.checkInAt
                ? new Date(item.checkInAt).toLocaleTimeString()
                : "Not recorded"}{" "}
              · Movements: {item.movementEvents?.length || 0}
            </Text>
          </View>
        ))
      )}
      {!loading && !filtered.length && (
        <Text className="mt-5 text-center text-sm text-slate-500">
          No staff attendance records found.
        </Text>
      )}
    </AdminPageShell>
  );
}
function Metric({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <View
      className="w-[31%] rounded-l-xl border border-l-4 border-slate-200 bg-white p-3"
      style={{ borderLeftColor: color }}
    >
      <Text className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </Text>
      <Text className="mt-2 text-lg font-black" style={{ color }}>
        {value}
      </Text>
    </View>
  );
}
