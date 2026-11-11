/* Staff financial records are hydrated from Firebase on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SharedPageShell as StaffPageShell } from "../../src/components/SharedPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import { TENANT_ID } from "../../src/config/tenant";
import { collection, getDocs, query, where } from "firebase/firestore";
import { db } from "../../src/firebaseConfig";

type Item = { id: string; status?: string; period?: string; grossSalary?: number; deductionsTotal?: number; taxDeduction?: number; taxIdentificationNumber?: string; ssnitEmployeeDeduction?: number; ssnitEmployerContribution?: number; ssnitNumber?: string; welfareDeduction?: number; netSalary?: number; balance?: number; amount?: number; type?: string };
const money = (value?: number) => `GHS ${(value || 0).toFixed(2)}`;

export default function StaffFinancePage() {
  const { user } = useAuth();
  const [payroll, setPayroll] = useState<Item[]>([]); const [loans, setLoans] = useState<Item[]>([]); const [welfare, setWelfare] = useState<Item[]>([]); const [loading, setLoading] = useState(false); const [error, setError] = useState("");
  const load = async () => { if (!user?.uid) return; setLoading(true); setError(""); try { const [p, l, w] = await Promise.all([getDocs(query(collection(db, "staffPayroll"), where("tenantId", "==", TENANT_ID), where("staffId", "==", user.uid))), getDocs(query(collection(db, "staffLoans"), where("tenantId", "==", TENANT_ID), where("staffId", "==", user.uid))), getDocs(query(collection(db, "staffWelfare"), where("tenantId", "==", TENANT_ID), where("staffId", "==", user.uid)))]); setPayroll((p.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]).filter((item) => ["approved", "paid", "released"].includes(String(item.status || "").toLowerCase()))); setLoans(l.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]); setWelfare(w.docs.map((item) => ({ id: item.id, ...item.data() })) as Item[]); } catch (loadError) { setError(loadError instanceof Error ? loadError.message : "Unable to load your financial records."); } finally { setLoading(false); } };
  // The loader closes over the authenticated user id; this effect intentionally reruns when that id changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(); }, [user?.uid]);
  return <StaffPageShell title="My financial records" subtitle="Review released payslips, SSNIT contributions, loan balances, and welfare history."><StudentDataState error={error} loading={loading} offline={false} onRefresh={load} /><View className="mt-5"><Section title="Released payslips" icon="cash-multiple" items={payroll} render={(item) => <><Text>{item.period || "Payroll period"}</Text><Text className="mt-1 text-sm text-slate-600">Net pay: {money(item.netSalary)} · Total deductions: {money(item.deductionsTotal)}</Text><Text className="mt-1 text-xs text-slate-500">Tax: {money(item.taxDeduction)} · Employee SSNIT: {money(item.ssnitEmployeeDeduction)} · Welfare: {money(item.welfareDeduction)}</Text><Text className="mt-1 text-xs text-slate-500">Employer SSNIT: {money(item.ssnitEmployerContribution)} · Employer cost: {money((item.grossSalary || 0) + (item.ssnitEmployerContribution || 0))}</Text>{item.taxIdentificationNumber ? <Text className="mt-1 text-xs text-slate-500">TIN: {item.taxIdentificationNumber}</Text> : null}{item.ssnitNumber ? <Text className="mt-1 text-xs text-slate-500">SSNIT No.: {item.ssnitNumber}</Text> : null}</>} /><Section title="Loans" icon="bank-outline" items={loans} render={(item) => <>Balance: {money(item.balance)} · {item.status}</>} /><Section title="Welfare" icon="hand-heart-outline" items={welfare} render={(item) => <>{money(item.amount)} · {item.type || "record"}</>} /></View></StaffPageShell>;
}
function Section({ title, icon, items, render }: { title: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; items: Item[]; render: (item: Item) => ReactNode }) { return <View className="surface mb-4 p-5"><View className="flex-row items-center"><MaterialCommunityIcons color="#4338ca" name={icon} size={23} /><Text className="ml-3 text-lg font-extrabold text-slate-900">{title}</Text></View>{items.map((item) => <View key={item.id} className="surface-muted mt-3 p-4"><View>{render(item)}</View><Text className="mt-1 text-xs capitalize text-slate-500">Status: {item.status || "record"}</Text></View>)}{!items.length && <Text className="mt-4 text-sm text-slate-500">No records available.</Text>}</View>; }
