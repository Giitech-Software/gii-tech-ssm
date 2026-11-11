/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { TENANT_ID } from "../../src/config/tenant";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../src/firebaseConfig";

type Item = {
  id: string;
  staffName?: string;
  status?: string;
  period?: string;
  grossSalary?: number;
  deductions?: number;
  deductionsTotal?: number;
  taxDeduction?: number;
  taxIdentificationNumber?: string;
  ssnitEmployeeDeduction?: number;
  ssnitEmployerContribution?: number;
  ssnitNumber?: string;
  welfareDeduction?: number;
  netSalary?: number;
  balance?: number;
  amount?: number;
  type?: string;
};

const money = (value?: number) => `GHS ${(value || 0).toFixed(2)}`;

export default function AdminStaffFinancePage() {
  const [payroll, setPayroll] = useState<Item[]>([]);
  const [loans, setLoans] = useState<Item[]>([]);
  const [welfare, setWelfare] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [payrollSnapshot, loansSnapshot, welfareSnapshot] = await Promise.all([
        getDocs(query(collection(db, "staffPayroll"), where("tenantId", "==", TENANT_ID))),
        getDocs(query(collection(db, "staffLoans"), where("tenantId", "==", TENANT_ID))),
        getDocs(query(collection(db, "staffWelfare"), where("tenantId", "==", TENANT_ID))),
      ]);

      setPayroll(payrollSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]);
      setLoans(loansSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]);
      setWelfare(welfareSnapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load staff finance.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredPayroll = useMemo(() => {
    const term = search.trim().toLowerCase();
    return payroll
      .filter((item) => !term || `${item.staffName || ""} ${item.taxIdentificationNumber || ""} ${item.ssnitNumber || ""}`.toLowerCase().includes(term))
      .sort((a, b) => String(b.period || "").localeCompare(String(a.period || "")));
  }, [payroll, search]);

  return (
    <AdminPageShell title="Staff finance" subtitle="Review payroll, staff loans, and welfare records for your school.">
      <StudentDataState error={error} loading={loading} offline={false} onRefresh={load} />

      <View className="mt-5 flex-row gap-3">
        <Metric label="Payroll records" value={payroll.length} icon="cash-multiple" />
        <Metric label="Active loans" value={loans.filter((item) => item.status === "active").length} icon="bank-outline" />
        <Metric label="Pending welfare" value={welfare.filter((item) => item.status === "pending").length} icon="hand-heart-outline" />
      </View>

      <View className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
        <Text className="text-base font-semibold text-slate-900">Search staff records</Text>
        <TextInput
          className="mt-3 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
          placeholder="Name, TIN, or SSNIT number"
          placeholderTextColor="#64748b"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />
      </View>

      <RecordSection
        title="Payroll records"
        items={filteredPayroll}
        empty="No payroll records match this search."
        render={(item) => `${item.staffName || "Unnamed staff"} · Gross ${money(item.grossSalary)} · Tax ${money(item.taxDeduction)} · Employee SSNIT ${money(item.ssnitEmployeeDeduction)} · Welfare ${money(item.welfareDeduction)} · Total deductions ${money(item.deductionsTotal ?? item.deductions)} · Net ${money(item.netSalary)} · Employer SSNIT ${money(item.ssnitEmployerContribution)} · Employer cost ${money((item.grossSalary || 0) + (item.ssnitEmployerContribution || 0))} · ${item.status || "draft"}${item.taxIdentificationNumber ? ` · TIN ${item.taxIdentificationNumber}` : ""}${item.ssnitNumber ? ` · SSNIT ${item.ssnitNumber}` : ""}`}
      />
      <RecordSection title="Loan records" items={loans} empty="No loan records found." render={(item) => `${item.staffName || "Unnamed staff"} · Balance ${money(item.balance)} · ${item.status || "record"}`} />
      <RecordSection title="Welfare records" items={welfare} empty="No welfare records found." render={(item) => `${item.staffName || "Unnamed staff"} · ${money(item.amount)} · ${item.type || "record"} · ${item.status || "record"}`} />
    </AdminPageShell>
  );
}

function Metric({ label, value, icon }: { label: string; value: number; icon: keyof typeof MaterialCommunityIcons.glyphMap }) {
  return (
    <View className="flex-1 rounded-2xl border border-slate-200 bg-white p-3">
      <MaterialCommunityIcons name={icon} size={20} color="#0f766e" />
      <Text className="mt-2 text-xl font-bold text-slate-900">{value}</Text>
      <Text className="mt-1 text-xs text-slate-600">{label}</Text>
    </View>
  );
}

function RecordSection({ title, items, render, empty }: { title: string; items: Item[]; render: (item: Item) => string; empty: string }) {
  return (
    <View className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
      <Text className="text-base font-semibold text-slate-900">{title}</Text>
      {items.length === 0 ? <Text className="mt-3 text-sm text-slate-600">{empty}</Text> : items.map((item) => <Text key={item.id} className="mt-3 text-sm leading-5 text-slate-700">{render(item)}</Text>)}
    </View>
  );
}
