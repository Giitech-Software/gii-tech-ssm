/* Institutional AI is server-side and uses the same superadmin authorization as web. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { collection, getDocs } from "firebase/firestore";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { db } from "../../src/firebaseConfig";
import { TENANT_ID } from "../../src/config/tenant";
import {
  generateInstitutionalAiAnalysis,
  requestInstitutionalAiAccess,
  type MobileInstitutionalAiAnalysis,
} from "../../src/services/institutionalAiService";

const scoped = (data: Record<string, unknown>) =>
  !data.tenantId || String(data.tenantId) === TENANT_ID;
export default function InstitutionalAiPage() {
  const [analysis, setAnalysis] =
    useState<MobileInstitutionalAiAnalysis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const run = useCallback(async () => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const [students, grades, attendance, staff, staffAttendance] =
        await Promise.all([
          getDocs(collection(db, "students")),
          getDocs(collection(db, "grades")),
          getDocs(collection(db, "attendance")),
          getDocs(collection(db, "staff")),
          getDocs(collection(db, "staffAttendance")),
        ]);
      const learnerRows = students.docs
        .map((item) => item.data())
        .filter(scoped);
      const gradeRows = grades.docs
        .map((item) => item.data())
        .filter(scoped)
        .map((item) => Number(item.finalScore ?? item.score ?? item.mark))
        .filter(Number.isFinite);
      const attendanceRows = attendance.docs
        .map((item) => item.data())
        .filter(scoped);
      const staffRows = staff.docs.map((item) => item.data()).filter(scoped);
      const staffAttendanceRows = staffAttendance.docs
        .map((item) => item.data())
        .filter(scoped);
      const attended = attendanceRows.filter(
        (item) =>
          item.present === true ||
          ["present", "late"].includes(String(item.status || "").toLowerCase()),
      ).length;
      const staffTurnout = staffRows.length
        ? Math.round(
            (staffAttendanceRows.filter((item) =>
              ["present", "late"].includes(
                String(item.status || "").toLowerCase(),
              ),
            ).length /
              staffRows.length) *
              100,
          )
        : 0;
      setAnalysis(
        await generateInstitutionalAiAnalysis({
          tenantId: TENANT_ID,
          students: {
            active: learnerRows.filter(
              (item) =>
                String(item.status || "active").toLowerCase() === "active",
            ).length,
            total: learnerRows.length,
          },
          performance: {
            averageScore: gradeRows.length
              ? Math.round(
                  gradeRows.reduce((sum, value) => sum + value, 0) /
                    gradeRows.length,
                )
              : 0,
            entries: gradeRows.length,
          },
          attendance: {
            rate: attendanceRows.length
              ? Math.round((attended / attendanceRows.length) * 100)
              : 0,
            records: attendanceRows.length,
          },
          staff: { count: staffRows.length, turnout: staffTurnout },
        }),
      );
    } catch (value) {
      const code = String((value as { code?: string })?.code || "");
      if (code.includes("permission-denied")) {
        try {
          await requestInstitutionalAiAccess();
          setMessage(
            "AI access is awaiting superadmin authorisation. Your request has been sent.",
          );
        } catch {
          setError(
            "AI analysis is restricted. Contact the superadmin for authorisation.",
          );
        }
      } else
        setError(
          value instanceof Error
            ? value.message
            : "Unable to generate institutional analysis.",
        );
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => {
    void run();
  }, [run]);
  const sections: Array<[string, string[] | undefined]> = [
    ["Key findings", analysis?.keyFindings],
    ["Possible causes", analysis?.possibleCauses],
    ["Positive effects", analysis?.positiveEffects],
    ["Negative effects", analysis?.negativeEffects],
    ["Risks", analysis?.risks],
    ["Recommended actions", analysis?.recommendations],
  ];
  return (
    <AdminPageShell
      title="AI institutional analysis"
      subtitle="Gemini decision support for school performance, attendance, enrollment, and staff indicators."
    >
      <Pressable
        disabled={busy}
        onPress={() => void run()}
        className="mt-5 rounded-2xl bg-primary px-4 py-4 disabled:opacity-50"
      >
        <Text className="text-center font-bold text-white">
          {busy ? "Analysing..." : "Run analysis"}
        </Text>
      </Pressable>
      {!!error && (
        <Text className="mt-4 rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </Text>
      )}
      {!!message && (
        <Text className="mt-4 rounded-xl bg-amber-100 p-4 font-semibold text-amber-800">
          {message}
        </Text>
      )}
      {analysis && (
        <>
          <View className="mt-5 rounded-2xl border-[3px] border-blue-600 bg-sky-50 p-5">
            <View className="flex-row items-center justify-between">
              <Text className="text-lg font-black text-slate-900">
                Executive summary
              </Text>
              <Text className="text-xs font-bold uppercase text-slate-600">
                {analysis.confidence} confidence
              </Text>
            </View>
            <Text className="mt-3 text-sm leading-6 text-slate-700">
              {analysis.executiveSummary}
            </Text>
          </View>
          <View className="mt-4 gap-3">
            {sections.map(([title, items]) => (
              <View
                key={title}
                className="rounded-2xl border-[3px] border-violet-600 bg-white p-5"
              >
                <Text className="text-base font-black text-slate-900">
                  {title}
                </Text>
                {(items || []).map((item, index) => (
                  <Text
                    key={index}
                    className="mt-2 text-sm leading-5 text-slate-600"
                  >
                    • {item}
                  </Text>
                ))}
              </View>
            ))}
          </View>
          <Text className="mt-4 text-xs leading-5 text-slate-500">
            AI output is decision support. Verify findings before making
            academic, employment, financial, or disciplinary decisions.
          </Text>
        </>
      )}
    </AdminPageShell>
  );
}
