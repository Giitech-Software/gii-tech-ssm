/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { TENANT_ID } from "../../src/config/tenant";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../src/firebaseConfig";
export default function StaffFinanceReportPage() {
  const [payroll, setPayroll] = useState<any[]>([]);
  const [loans, setLoans] = useState<any[]>([]);
  const [welfare, setWelfare] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [p, l, w] = await Promise.all([
        getDocs(
          query(
            collection(db, "staffPayroll"),
            where("tenantId", "==", TENANT_ID),
          ),
        ),
        getDocs(
          query(
            collection(db, "staffLoans"),
            where("tenantId", "==", TENANT_ID),
          ),
        ),
        getDocs(
          query(
            collection(db, "staffWelfare"),
            where("tenantId", "==", TENANT_ID),
          ),
        ),
      ]);
      setPayroll(p.docs.map((x) => x.data()));
      setLoans(l.docs.map((x) => x.data()));
      setWelfare(w.docs.map((x) => x.data()));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load the staff finance report.",
      );
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void load();
  }, []);
  const total = payroll.reduce(
    (sum, item) => sum + Number(item.netSalary || 0),
    0,
  );
  const outstanding = loans.reduce(
    (sum, item) => sum + Number(item.balance || 0),
    0,
  );
  return (
    <AdminPageShell
      title="Staff finance report"
      subtitle="Review payroll, loan exposure, and welfare totals across staff records."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />
      <View className="mt-5 flex-row flex-wrap justify-between">
        <Metric
          label="Payroll records"
          value={payroll.length}
          color="#2563EB"
        />
        <Metric
          label="Net payroll"
          value={`GHS ${total.toFixed(2)}`}
          color="#10B981"
        />
        <Metric
          label="Loan balance"
          value={`GHS ${outstanding.toFixed(2)}`}
          color="#F59E0B"
        />
        <Metric
          label="Welfare records"
          value={welfare.length}
          color="#8B5CF6"
        />
      </View>
      <View className="mt-5 rounded-3xl border-[3px] border-emerald-600 bg-white p-5">
        <Text className="text-lg font-extrabold text-slate-900">Coverage</Text>
        <Text className="mt-3 text-sm text-slate-600">
          Active loans:{" "}
          {loans.filter((item) => item.status === "active").length}
        </Text>
        <Text className="mt-2 text-sm text-slate-600">
          Settled loans:{" "}
          {loans.filter((item) => item.status === "settled").length}
        </Text>
        <Text className="mt-2 text-sm text-slate-600">
          Pending welfare records:{" "}
          {welfare.filter((item) => item.status === "pending").length}
        </Text>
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
  value: string | number;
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
      <Text className="mt-2 text-xs font-bold uppercase text-slate-500">
        {label}
      </Text>
      <Text className="mt-2 text-xl font-black text-dark">{value}</Text>
    </View>
  );
}
