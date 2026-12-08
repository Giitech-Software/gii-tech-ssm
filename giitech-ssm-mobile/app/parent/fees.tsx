import { Pressable, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ParentPageShell } from "../../src/components/ParentPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useParentData } from "../../src/hooks/useParentData";
import { parentOutstandingBalance } from "../../src/services/parentDetailService";
import { initiateMobileMoneyPayment } from "../../src/services/mobileMoneyService";
import { useState } from "react";

const currency = (value: number) => `GHS ${value.toFixed(2)}`;

export default function ParentFeesPage() {
  const [studentId, setStudentId] = useState("");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [provider, setProvider] = useState("mtn");
  const [paying, setPaying] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState("");
  const { data, loading, error, load } = useParentData();
  void setProvider;
  const outstanding = parentOutstandingBalance(data?.ledgers || []);
  const totalCharged = (data?.ledgers || []).reduce(
    (sum, ledger) => sum + ledger.charged,
    0,
  );
  const totalPaid = (data?.ledgers || []).reduce(
    (sum, ledger) => sum + ledger.paid,
    0,
  );

  return (
    <ParentPageShell
      subtitle="Review ward balances and payment receipts."
      title="Fees and payments"
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={data?.source === "cache"}
        onRefresh={load}
      />
      <View className="mt-5 flex-row gap-2">
        <FeeSummaryCard
          color="#2563eb"
          background="#eff6ff"
          icon="wallet-outline"
          label="Total Charged"
          value={currency(totalCharged)}
        />
        <FeeSummaryCard
          color="#059669"
          background="#ecfdf5"
          icon="bank-outline"
          label="Total Paid"
          value={currency(totalPaid)}
        />
        <FeeSummaryCard
          color="#d97706"
          background="#fffbeb"
          icon="receipt-text-outline"
          label="Outstanding"
          value={currency(outstanding)}
        />
      </View>
      <Text className="mt-6 text-lg font-extrabold text-slate-900">
        Ward balances
      </Text>
      {data?.ledgers.map((ledger) => (
        <View
          className="surface mt-3 border-[3px] border-blue-600 p-5"
          key={ledger.studentId}
        >
          <Text className="text-base font-extrabold text-slate-900">
            {ledger.studentName}
          </Text>
          <Text className="mt-1 text-xs text-slate-500">
            {ledger.studentId}
          </Text>
          <Text className="mt-3 text-sm text-slate-600">
            Paid: {currency(ledger.paid)}
          </Text>
          <Text className="mt-1 text-sm font-bold text-red-700">
            Balance: {currency(ledger.balance)}
          </Text>
        </View>
      ))}
      <Text className="mt-6 text-lg font-extrabold text-slate-900">
        Payment history
      </Text>
      <View className="mt-4 rounded-2xl border-[3px] border-emerald-600 bg-white p-5">
        <Text className="text-base font-extrabold text-slate-900">
          Mobile Money payment
        </Text>
        <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">
          Select ward
        </Text>
        <View className="mt-2 flex-row flex-wrap">
          {(data?.students || []).map((student) => (
            <Pressable
              key={student.studentId}
              onPress={() => setStudentId(student.studentId)}
              className={`mb-2 mr-2 rounded-full px-3 py-2 ${studentId === student.studentId ? "bg-primary" : "bg-slate-100"}`}
            >
              <Text
                className={`text-xs font-bold ${studentId === student.studentId ? "text-white" : "text-slate-700"}`}
              >
                {student.displayName}
              </Text>
            </Pressable>
          ))}
        </View>
        <TextInput
          value={studentId}
          onChangeText={setStudentId}
          placeholder="Or enter ward student ID"
          placeholderTextColor="#94a3b8"
          className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
        />
        <TextInput
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="Amount in GHS"
          placeholderTextColor="#94a3b8"
          className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
        />
        <TextInput
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="Mobile Money phone"
          placeholderTextColor="#94a3b8"
          className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900"
        />
        <Pressable
          disabled={
            paying || !studentId || !(Number(amount) > 0) || !phone.trim()
          }
          onPress={async () => {
            setPaying(true);
            setPaymentMessage("");
            try {
              const result = await initiateMobileMoneyPayment({
                studentId,
                amount: Number(amount),
                phone,
                provider,
              });
              setPaymentMessage(
                `Payment intent ${result.intentId} created. Complete the prompt on your phone.`,
              );
            } catch (e) {
              setPaymentMessage(
                e instanceof Error ? e.message : "Unable to start payment.",
              );
            } finally {
              setPaying(false);
            }
          }}
          className="mt-4 rounded-xl bg-primary px-4 py-3"
        >
          <Text className="text-center font-bold text-white">
            {paying ? "Starting..." : "Start Mobile Money payment"}
          </Text>
        </Pressable>
        {paymentMessage && (
          <Text className="mt-3 text-sm text-slate-600">{paymentMessage}</Text>
        )}
      </View>
      {data?.payments.map((payment) => (
        <View
          className="mt-3 rounded-2xl border-[3px] border-blue-600 bg-white p-5 shadow-sm"
          key={payment.id}
        >
          <View className="flex-row items-start justify-between">
            <View className="mr-3 flex-1">
              <Text className="text-base font-extrabold text-slate-900">
                {payment.receiptNumber}
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                {payment.studentName} | {payment.term}
              </Text>
              <Text className="mt-1 text-xs capitalize text-slate-500">
                {payment.paymentMethod}
              </Text>
            </View>
            <Text className="text-base font-black text-emerald-700">
              {currency(payment.amount)}
            </Text>
          </View>
        </View>
      ))}
      {!loading && !data?.ledgers.length && !error && (
        <Text className="surface-muted mt-8 border-[3px] border-blue-600 p-6 text-center text-sm text-slate-500">
          No fee records found yet.
        </Text>
      )}
    </ParentPageShell>
  );
}

function FeeSummaryCard({
  color,
  background,
  icon,
  label,
  value,
}: {
  color: string;
  background: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  label: string;
  value: string;
}) {
  return (
    <View
      className="flex-1 rounded-xl border border-l-4 border-slate-200 bg-white p-3 shadow-sm"
      style={{ borderLeftColor: color }}
    >
      <View
        className="h-8 w-8 items-center justify-center rounded-lg"
        style={{ backgroundColor: background }}
      >
        <MaterialCommunityIcons name={icon} size={18} color={color} />
      </View>
      <Text
        className="mt-2 text-base font-black text-slate-900"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
      <Text
        className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-500"
        numberOfLines={2}
      >
        {label}
      </Text>
    </View>
  );
}
