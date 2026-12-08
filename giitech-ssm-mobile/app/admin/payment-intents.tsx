import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { fetchPaymentIntents, reconcilePaymentIntent, type PaymentIntent } from "../../src/services/adminPaymentIntentService";

type ReconcileStatus = "paid" | "failed";

export default function AdminPaymentIntentsPage() {
  const [items, setItems] = useState<PaymentIntent[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try { setItems(await fetchPaymentIntents()); setError(""); }
    catch (value) { setError(value instanceof Error ? value.message : "Unable to load payment intents."); }
  }, []);

  // Initial remote data load is an external synchronization effect.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const reconcile = async (item: PaymentIntent, status: ReconcileStatus) => {
    setBusy(item.id); setError("");
    try { await reconcilePaymentIntent(item.id, status); await load(); }
    catch (value) { setError(value instanceof Error ? value.message : "Unable to reconcile payment."); }
    finally { setBusy(""); }
  };

  return <AdminPageShell title="Payment intents" subtitle="Monitor and reconcile Mobile Money payment requests.">
    {!!error && <Text className="status-danger mt-5">{error}</Text>}
    <View className="mt-5 gap-3">
      {items.map((item) => <PaymentIntentCard key={item.id} item={item} busy={busy === item.id || Boolean(busy)} onReconcile={(status) => void reconcile(item, status)} />)}
      {!items.length && !error && <Text className="surface-muted p-6 text-center text-slate-500">No payment intents found.</Text>}
    </View>
  </AdminPageShell>;
}

function PaymentIntentCard({ item, busy, onReconcile }: { item: PaymentIntent; busy: boolean; onReconcile: (status: ReconcileStatus) => void }) {
  const pending = item.status === "pending";
  return <View className="surface border-[3px] border-blue-600 p-5"><View className="flex-row items-start justify-between"><View><Text className="font-bold text-slate-900">{item.studentId || "Student"}</Text><Text className="mt-1 text-xs font-semibold uppercase tracking-wide text-primary">{item.provider || "mobile money"}</Text></View><Text className="font-black text-slate-900">GHS {Number(item.amount || 0).toFixed(2)}</Text></View><View className="surface-muted mt-3 p-3"><Text className="eyebrow text-slate-500">Payment status</Text><Text className="mt-1 text-sm font-bold capitalize text-slate-800">{item.status || "pending"}</Text></View>{pending && <View className="mt-4 flex-row gap-2"><Pressable disabled={busy} onPress={() => onReconcile("paid")} className="btn-primary flex-1 bg-emerald-600"><Text className="text-center font-bold text-white">Mark paid</Text></Pressable><Pressable disabled={busy} onPress={() => onReconcile("failed")} className="btn-secondary flex-1"><Text className="text-center font-bold text-red-700">Mark failed</Text></Pressable></View>}</View>;
}
