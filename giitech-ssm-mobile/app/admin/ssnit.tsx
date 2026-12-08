/* SSNIT payroll data is hydrated from Firebase when the workspace mounts. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Text, View, Pressable } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db } from "../../src/firebaseConfig";

type Row = {
  id: string;
  period: string;
  staffName: string;
  ssnitEmployeeDeduction?: number;
  ssnitEmployerContribution?: number;
};
type Status = "prepared" | "submitted" | "paid" | "confirmed";
export default function AdminSsnitPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [statuses, setStatuses] = useState<Record<string, Status>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    try {
      const payroll = await getDocs(query(collection(db, "staffPayroll")));
      const result = payroll.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      })) as Row[];
      setRows(result);
      const periods = [...new Set(result.map((item) => item.period))];
      const statusEntries = await Promise.all(
        periods.map(async (period) => {
          const item = await getDocs(query(collection(db, "ssnitRemittances")));
          const match = item.docs.find((docItem) => docItem.id === period);
          return [
            period,
            (match?.data().status || "prepared") as Status,
          ] as const;
        }),
      );
      setStatuses(Object.fromEntries(statusEntries));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load SSNIT report.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const advance = async (period: string) => {
    const current = statuses[period] || "prepared";
    const next =
      current === "prepared"
        ? "submitted"
        : current === "submitted"
          ? "paid"
          : "confirmed";
    await setDoc(
      doc(db, "ssnitRemittances", period),
      { period, status: next, updatedAt: serverTimestamp() },
      { merge: true },
    );
    setStatuses({ ...statuses, [period]: next });
  };
  const periods = [...new Set(rows.map((item) => item.period))];
  return (
    <AdminPageShell
      title="SSNIT compliance"
      subtitle="Review contributions and track remittance status by payroll period."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />
      {periods.map((period) => {
        const periodRows = rows.filter((row) => row.period === period);
        const employee = periodRows.reduce(
          (sum, row) => sum + (row.ssnitEmployeeDeduction || 0),
          0,
        );
        const employer = periodRows.reduce(
          (sum, row) => sum + (row.ssnitEmployerContribution || 0),
          0,
        );
        const status = statuses[period] || "prepared";
        return (
          <View
            key={period}
            className="mt-4 rounded-3xl border-[3px] border-emerald-600 bg-white p-5"
          >
            <View className="flex-row items-center">
              <MaterialCommunityIcons
                color="#4338ca"
                name="file-check-outline"
                size={24}
              />
              <Text className="ml-3 text-lg font-extrabold text-slate-900">
                {period}
              </Text>
            </View>
            <Text className="mt-3 text-sm text-slate-600">
              Employee deductions: GHS {employee.toFixed(2)}
            </Text>
            <Text className="mt-1 text-sm text-slate-600">
              Employer contributions: GHS {employer.toFixed(2)}
            </Text>
            <Text className="mt-1 text-sm font-bold text-slate-900">
              Total: GHS {(employee + employer).toFixed(2)}
            </Text>
            <View className="mt-4 flex-row items-center justify-between">
              <Text className="text-xs font-bold capitalize text-slate-500">
                Status: {status}
              </Text>
              {status !== "confirmed" && (
                <Pressable
                  className="rounded-xl bg-primary px-3 py-2"
                  onPress={() => void advance(period)}
                >
                  <Text className="text-xs font-bold text-white">
                    Advance status
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </AdminPageShell>
  );
}
