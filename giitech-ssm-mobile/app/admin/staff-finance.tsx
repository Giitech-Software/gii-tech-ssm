/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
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
  department?: string;
  departmentId?: string;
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
  const [department, setDepartment] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [payrollSnapshot, loansSnapshot, welfareSnapshot] =
        await Promise.all([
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

      setPayroll(
        payrollSnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as Item[],
      );
      setLoans(
        loansSnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as Item[],
      );
      setWelfare(
        welfareSnapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as Item[],
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load staff finance.",
      );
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
      .filter(
        (item) =>
          (!term ||
            `${item.staffName || ""} ${item.taxIdentificationNumber || ""} ${item.ssnitNumber || ""}`
              .toLowerCase()
              .includes(term)) &&
          (!department ||
            (item.department || item.departmentId || "") === department),
      )
      .sort((a, b) =>
        String(b.period || "").localeCompare(String(a.period || "")),
      );
  }, [payroll, search]);

  return (
    <AdminPageShell
      title="Staff finance"
      subtitle="Review payroll, staff loans, and welfare records for your school."
    >
      <StudentDataState
        error={error}
        loading={loading}
        offline={false}
        onRefresh={load}
      />

      <View className="mt-5 flex-row gap-3">
        <Metric
          label="Payroll records"
          value={payroll.length}
          icon="cash-multiple"
        />
        <Metric
          label="Active loans"
          value={loans.filter((item) => item.status === "active").length}
          icon="bank-outline"
        />
        <Metric
          label="Pending welfare"
          value={welfare.filter((item) => item.status === "pending").length}
          icon="hand-heart-outline"
        />
      </View>

      <View className="mt-5 rounded-2xl border-[3px] border-violet-600 bg-white p-4">
        <Text className="text-base font-semibold text-slate-900">
          Search staff records
        </Text>
        <View className="mt-3 flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setDepartment("")}
            className={`rounded-full px-3 py-2 ${!department ? "bg-primary" : "bg-slate-100"}`}
          >
            <Text
              className={`text-xs font-bold ${!department ? "text-white" : "text-slate-700"}`}
            >
              All departments
            </Text>
          </Pressable>
          {[
            ...new Set(
              payroll
                .map((item) => item.department || item.departmentId || "")
                .filter(Boolean),
            ),
          ]
            .sort()
            .map((item) => (
              <Pressable
                key={item}
                onPress={() => setDepartment(item)}
                className={`rounded-full px-3 py-2 ${department === item ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={`text-xs font-bold ${department === item ? "text-white" : "text-slate-700"}`}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
        </View>
        <TextInput
          className="mt-3 rounded-xl border border-slate-200 px-4 py-3 text-slate-900"
          placeholder="Name, TIN, or SSNIT number"
          placeholderTextColor="#64748b"
          value={search}
          onChangeText={setSearch}
          autoCapitalize="none"
        />
      </View>

      <PayrollTable items={filteredPayroll} />
      <RecordSection
        title="Loan records"
        items={loans}
        empty="No loan records found."
        render={(item) =>
          `${item.staffName || "Unnamed staff"} Â· Balance ${money(item.balance)} Â· ${item.status || "record"}`
        }
      />
      <RecordSection
        title="Welfare records"
        items={welfare}
        empty="No welfare records found."
        render={(item) =>
          `${item.staffName || "Unnamed staff"} Â· ${money(item.amount)} Â· ${item.type || "record"} Â· ${item.status || "record"}`
        }
      />
    </AdminPageShell>
  );
}

function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}) {
  return (
    <View className="flex-1 rounded-2xl border border-slate-200 bg-white p-3">
      <MaterialCommunityIcons name={icon} size={20} color="#0f766e" />
      <Text className="mt-2 text-xl font-bold text-slate-900">{value}</Text>
      <Text className="mt-1 text-xs text-slate-600">{label}</Text>
    </View>
  );
}

function PayrollTable({ items }: { items: Item[] }) {
  return (
    <View className="mt-5 overflow-hidden rounded-2xl border-[3px] border-blue-600 bg-white">
      <View className="border-b border-slate-200 p-4">
        <Text className="text-base font-semibold text-slate-900">
          Payroll records
        </Text>
        <Text className="mt-1 text-xs text-slate-500">
          Employee, period, earnings, deductions, and net pay
        </Text>
      </View>
      <View className="p-4">
        <View className="flex-row border-b border-slate-200 bg-slate-50 pb-3">
          <Text className="w-40 text-xs font-bold uppercase text-slate-500">
            Employee
          </Text>
          <Text className="w-24 text-xs font-bold uppercase text-slate-500">
            Period
          </Text>
          <Text className="w-28 text-right text-xs font-bold uppercase text-slate-500">
            Gross
          </Text>
          <Text className="w-28 text-right text-xs font-bold uppercase text-slate-500">
            Deductions
          </Text>
          <Text className="w-28 text-right text-xs font-bold uppercase text-slate-500">
            Net pay
          </Text>
        </View>
        {items.map((item) => (
          <View
            key={item.id}
            className="flex-row border-b border-slate-100 py-4"
          >
            <View className="w-40 border-r border-slate-100 bg-blue-50/30 pr-2">
              <Text className="font-semibold text-slate-900">
                {item.staffName || "Unnamed staff"}
              </Text>
              <Text className="mt-1 text-xs text-slate-500">
                TIN: {item.taxIdentificationNumber || "Not recorded"}
              </Text>
              <Text className="text-xs text-slate-500">
                SSNIT: {item.ssnitNumber || "Not recorded"}
              </Text>
            </View>
            <Text className="w-24 border-r border-slate-100 bg-slate-50/60 px-2 text-sm text-slate-600">
              {item.period || "—"}
            </Text>
            <Text className="w-28 border-r border-slate-100 bg-emerald-50/30 px-2 text-right text-sm text-slate-700">
              {money(item.grossSalary)}
            </Text>
            <Text className="w-28 border-r border-slate-100 bg-orange-50/40 px-2 text-right text-sm font-medium text-slate-700">
              {money(item.deductionsTotal ?? item.deductions)}
            </Text>
            <Text className="w-28 bg-teal-50/50 px-2 text-right text-sm font-bold text-slate-900">
              {money(item.netSalary)}
            </Text>
          </View>
        ))}
        {!items.length && (
          <Text className="p-6 text-center text-sm text-slate-500">
            No payroll records match this search.
          </Text>
        )}
      </View>
    </View>
  );
}
function RecordSection({
  title,
  items,
  render,
  empty,
}: {
  title: string;
  items: Item[];
  render: (item: Item) => string;
  empty: string;
}) {
  return (
    <View className="mt-5 rounded-2xl border-[3px] border-emerald-600 bg-white p-4">
      <Text className="text-base font-semibold text-slate-900">{title}</Text>
      {items.length === 0 ? (
        <Text className="mt-3 text-sm text-slate-600">{empty}</Text>
      ) : (
        items.map((item) => (
          <Text key={item.id} className="mt-3 text-sm leading-5 text-slate-700">
            {render(item)}
          </Text>
        ))
      )}
    </View>
  );
}
