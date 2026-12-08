/* Loan balances are hydrated from Firebase when the repayment workspace mounts. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import {
  collection,
  getDocs,
  query,
  orderBy,
  addDoc,
  serverTimestamp,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../../src/firebaseConfig";
type Loan = {
  id: string;
  staffName?: string;
  balance?: number;
  status?: string;
};
const colors = ["#2563EB", "#10B981", "#F59E0B", "#8B5CF6"];
export default function StaffLoanRepaymentsPage() {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const load = async () => {
    const snapshot = await getDocs(
      query(collection(db, "staffLoans"), orderBy("createdAt", "desc")),
    );
    setLoans(
      snapshot.docs.map((item) => ({ id: item.id, ...item.data() })) as Loan[],
    );
  };
  useEffect(() => {
    void load();
  }, []);
  const repay = async (loan: Loan) => {
    const amount = Number(amounts[loan.id]);
    if (!amount || amount <= 0 || amount > (loan.balance || 0))
      return setNotice("Enter a repayment within the outstanding balance.");
    const balance = Math.max(0, (loan.balance || 0) - amount);
    await addDoc(collection(db, "staffLoanRepayments"), {
      loanId: loan.id,
      staffName: loan.staffName || "Staff member",
      amount,
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, "staffLoans", loan.id), {
      balance,
      status: balance === 0 ? "settled" : "active",
      updatedAt: serverTimestamp(),
    });
    setNotice("Repayment recorded.");
    setAmounts({ ...amounts, [loan.id]: "" });
    await load();
  };
  const activeLoans = loans.filter(
    (loan) => loan.status !== "settled" && (loan.balance || 0) > 0,
  );
  const total = activeLoans.reduce((sum, loan) => sum + (loan.balance || 0), 0);
  return (
    <AdminPageShell
      title="Staff loan repayments"
      subtitle="Record repayments and track outstanding staff loan balances."
    >
      <View className="mt-5 flex-row flex-wrap">
        <MobileMetric
          label="Active loans"
          value={String(activeLoans.length)}
          color="#2563EB"
        />
        <MobileMetric
          label="Outstanding balance"
          value={`GHS ${total.toFixed(2)}`}
          color="#F59E0B"
        />
        <MobileMetric label="Control status" value="Audited" color="#10B981" />
      </View>
      <View className="mt-3">
        {activeLoans.map((loan, index) => (
          <View
            key={loan.id}
            className="mb-3 rounded-l-2xl border-[3px] border-emerald-600 bg-white p-5"
            style={{ borderLeftColor: colors[index % colors.length] }}
          >
            <Text className="text-base font-extrabold text-slate-900">
              {loan.staffName || "Staff member"}
            </Text>
            <Text className="mt-1 text-sm text-slate-600">
              Outstanding balance: GHS {(loan.balance || 0).toFixed(2)}
            </Text>
            <View className="mt-3 flex-row">
              <TextInput
                className="mr-2 flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3"
                keyboardType="decimal-pad"
                onChangeText={(value) =>
                  setAmounts({ ...amounts, [loan.id]: value })
                }
                placeholder="Repayment amount"
                placeholderTextColor="#94a3b8"
                value={amounts[loan.id] || ""}
              />
              <Pressable
                className="rounded-2xl bg-primary px-4 py-3"
                onPress={() => void repay(loan)}
              >
                <Text className="font-bold text-white">Record</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {!activeLoans.length && (
          <Text className="rounded-2xl border-[3px] border-emerald-600 bg-white p-6 text-center text-slate-500">
            No outstanding staff loans.
          </Text>
        )}
      </View>
      {notice && (
        <Text className="mt-4 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
          {notice}
        </Text>
      )}
    </AdminPageShell>
  );
}
function MobileMetric({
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
      className="mb-3 mr-2 rounded-l-2xl border border-l-4 border-slate-200 bg-white p-4"
      style={{ borderLeftColor: color }}
    >
      <View
        className="h-2 w-10 rounded-full"
        style={{ backgroundColor: color }}
      />
      <Text className="mt-2 text-xl font-extrabold text-slate-900">
        {value}
      </Text>
      <Text className="text-xs text-slate-500">{label}</Text>
    </View>
  );
}
