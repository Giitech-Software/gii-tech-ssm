/* Institutional metrics use the same normalized field handling as the web analytics workspace. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { collection, getDocs, query, where } from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { db } from "../../src/firebaseConfig";
import { TENANT_ID } from "../../src/config/tenant";

type Period = {
  id: string;
  name?: string;
  startDate?: unknown;
  endDate?: unknown;
};
type Metrics = {
  active: number;
  total: number;
  score: number;
  attendance: number;
  staff: number;
  turnout: number;
  loaded: Record<string, number>;
  unclassified: Record<string, number>;
};
const empty: Metrics = {
  active: 0,
  total: 0,
  score: 0,
  attendance: 0,
  staff: 0,
  turnout: 0,
  loaded: {},
  unclassified: {},
};
const scoped = (data: Record<string, unknown>) =>
  !data.tenantId || String(data.tenantId) === TENANT_ID;
const value = (record: Record<string, unknown>, keys: string[]) =>
  keys
    .map((key) => record[key])
    .find((item) => item !== undefined && item !== null && String(item) !== "");
const dateText = (input: unknown) => {
  if (!input) return "";
  if (typeof input === "string") return input.slice(0, 10);
  if (input instanceof Date) return input.toISOString().slice(0, 10);
  if (
    typeof input === "object" &&
    input !== null &&
    "toDate" in input &&
    typeof (input as { toDate?: unknown }).toDate === "function"
  )
    return (input as { toDate: () => Date })
      .toDate()
      .toISOString()
      .slice(0, 10);
  if (typeof input === "object" && input !== null && "seconds" in input)
    return new Date(Number((input as { seconds: number }).seconds) * 1000)
      .toISOString()
      .slice(0, 10);
  return "";
};
export default function InstitutionalAnalyticsPage() {
  const [metrics, setMetrics] = useState<Metrics>(empty);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const scopedCollection = (name: string) =>
        query(collection(db, name), where("tenantId", "==", TENANT_ID));
      const [
        students,
        grades,
        attendance,
        staff,
        staffAttendance,
        years,
        terms,
      ] = await Promise.all([
        getDocs(scopedCollection("students")),
        getDocs(scopedCollection("grades")),
        getDocs(scopedCollection("attendance")),
        getDocs(scopedCollection("staff")),
        getDocs(scopedCollection("staffAttendance")),
        getDocs(scopedCollection("academicYears")),
        getDocs(scopedCollection("terms")),
      ]);
      const learnerRows = students.docs
        .map((item) => item.data())
        .filter(scoped);
      const gradeRows = grades.docs
        .map((item) => item.data())
        .filter(scoped)
        .map((item) =>
          Number(value(item, ["finalScore", "score", "mark", "totalScore"])),
        )
        .filter(Number.isFinite);
      const attendanceRows = attendance.docs
        .map((item) => item.data())
        .filter(scoped);
      const staffRows = staff.docs.map((item) => item.data()).filter(scoped);
      const staffRecords = staffAttendance.docs
        .map((item) => item.data())
        .filter(scoped);
      const periods: Period[] = [...years.docs, ...terms.docs].map((item) => ({
        id: item.id,
        ...item.data(),
      })) as Period[];
      const periodFor = (item: Record<string, unknown>) => {
        const raw = String(
          value(item, [
            "term",
            "termId",
            "academicYear",
            "academicYearId",
            "yearId",
          ]) || "",
        );
        const found = periods.find(
          (period) => period.id === raw || String(period.name || "") === raw,
        );
        if (found?.name) return String(found.name);
        const date = dateText(
          value(item, ["date", "createdAt", "submittedAt"]),
        );
        const byDate = periods.find((period) => {
          const start = dateText(period.startDate);
          const end = dateText(period.endDate);
          return date && start && end && date >= start && date <= end;
        });
        return String(byDate?.name || raw || "Unclassified");
      };
      const attended = attendanceRows.filter(
        (item) =>
          item.present === true ||
          ["present", "late"].includes(String(item.status || "").toLowerCase()),
      ).length;
      const staffTurnout = staffRows.length
        ? Math.min(
            100,
            Math.round(
              (staffRecords.filter((item) =>
                ["present", "late"].includes(
                  String(item.status || "").toLowerCase(),
                ),
              ).length /
                staffRows.length) *
                100,
            ),
          )
        : 0;
      setMetrics({
        active: learnerRows.filter(
          (item) => String(item.status || "active").toLowerCase() === "active",
        ).length,
        total: learnerRows.length,
        score: gradeRows.length
          ? Math.round(
              gradeRows.reduce((sum, value) => sum + value, 0) /
                gradeRows.length,
            )
          : 0,
        attendance: attendanceRows.length
          ? Math.round((attended / attendanceRows.length) * 100)
          : 0,
        staff: staffRows.length,
        turnout: staffTurnout,
        loaded: {
          students: learnerRows.length,
          grades: grades.size,
          attendance: attendance.size,
          staff: staffRows.length,
          staffAttendance: staffAttendance.size,
        },
        unclassified: {
          grades: grades.docs.filter(
            (item) =>
              Number.isFinite(
                Number(
                  value(item.data(), [
                    "finalScore",
                    "score",
                    "mark",
                    "totalScore",
                  ]),
                ),
              ) && periodFor(item.data()) === "Unclassified",
          ).length,
          attendance: attendanceRows.filter(
            (item) => periodFor(item) === "Unclassified",
          ).length,
          staffAttendance: staffRecords.filter(
            (item) => periodFor(item) === "Unclassified",
          ).length,
        },
      });
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Unable to load institutional analytics.",
      );
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <AdminPageShell
      title="Institutional analytics"
      subtitle="Normalized tenant indicators for learner outcomes, enrollment, attendance, and staff turnout."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />
      <View className="mt-5 flex-row flex-wrap justify-between">
        <Metric
          label="Active learners"
          value={`${metrics.active}/${metrics.total}`}
          color="#2563EB"
        />
        <Metric
          label="Average score"
          value={`${metrics.score}%`}
          color="#8B5CF6"
        />
        <Metric
          label="Attendance"
          value={`${metrics.attendance}%`}
          color="#10B981"
        />
        <Metric
          label="Staff turnout"
          value={`${metrics.turnout}%`}
          color="#F59E0B"
        />
      </View>
      <AnalyticsPanels metrics={metrics} />
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
        <Text className="text-lg font-black text-slate-900">
          Data diagnostics
        </Text>
        {Object.entries(metrics.loaded).map(([key, count]) => (
          <Text key={key} className="mt-2 text-sm text-slate-600">
            Loaded {key}: {count}
          </Text>
        ))}
        {Object.entries(metrics.unclassified).map(([key, count]) => (
          <Text key={key} className="mt-2 text-sm text-amber-700">
            Unclassified {key}: {count}
          </Text>
        ))}
        <Pressable
          className="mt-4 rounded-2xl bg-primary px-4 py-4"
          onPress={() => void load()}
        >
          <Text className="text-center font-bold text-white">
            Refresh indicators
          </Text>
        </Pressable>
      </View>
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
      className="surface surface-hover mb-3 w-[48%] rounded-l-xl border border-l-4 border-slate-200 bg-white p-4"
      style={{ borderLeftColor: color }}
    >
      <View
        className="h-2 w-8 rounded-full"
        style={{ backgroundColor: color }}
      />
      <Text className="mt-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </Text>
      <Text className="mt-2 text-xl font-black text-slate-900">{value}</Text>
    </View>
  );
}
function AnalyticsPanels({ metrics }: { metrics: Metrics }) {
  const panels = [
    [
      "Enrollment by academic period",
      "Active learners compared with enrollment records.",
      `${metrics.active}/${metrics.total} active learners`,
      "#2563EB",
    ],
    [
      "Assessment and examination performance",
      "Use mock, terminal, BECE, and other assessment names to compare outcomes.",
      `${metrics.score}% average score`,
      "#8B5CF6",
    ],
    [
      "Attendance health",
      "Period-level attendance risk indicators.",
      `${metrics.attendance}% attendance rate`,
      "#10B981",
    ],
    [
      "Staff turnout",
      "Staff presence and late turnout by academic period.",
      `${metrics.turnout}% staff turnout`,
      "#F59E0B",
    ],
  ] as const;
  return (
    <View className="mt-5 gap-3">
      {panels.map(([title, subtitle, value, color]) => (
        <View
          key={title}
          className="rounded-l-2xl border-[3px] border-slate-200 bg-white p-5"
          style={{ borderLeftColor: color }}
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1">
              <Text className="text-base font-extrabold text-slate-900">
                {title}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-slate-500">
                {subtitle}
              </Text>
            </View>
            <View
              className="ml-3 h-2 w-8 rounded-full"
              style={{ backgroundColor: color }}
            />
          </View>
          <Text className="mt-5 text-sm font-bold text-slate-700">{value}</Text>
        </View>
      ))}
    </View>
  );
}
