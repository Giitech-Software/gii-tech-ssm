import { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuth } from "../src/contexts/AuthContext";

export default function ResetPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!identifier.trim()) { setError("Enter your school ID or email address."); return; }
    setLoading(true); setMessage(""); setError("");
    try { await resetPassword(identifier); setIdentifier(""); setMessage("Password reset link sent. Check your inbox and follow the instructions to create a new password."); }
    catch (value) { setError(value instanceof Error ? value.message : "Unable to send the password reset link."); }
    finally { setLoading(false); }
  };

  return <ScrollView className="flex-1 bg-slate-950" contentContainerClassName="flex-grow justify-center px-5 py-10">
    <View className="surface mx-auto w-full max-w-xl p-6">
      <Text className="eyebrow">Account recovery</Text>
      <Text className="mt-2 text-3xl font-black tracking-tight text-slate-900">Reset your password</Text>
      <Text className="mt-2 text-sm leading-5 text-slate-500">Enter your school ID or email address. We&apos;ll send a secure reset link to your account email.</Text>
      {!!message && <Text className="status-success mt-5 text-sm leading-5">{message}</Text>}
      {!!error && <Text className="status-danger mt-5 text-sm leading-5">{error}</Text>}
      <Text className="mt-6 text-xs font-bold uppercase tracking-widest text-slate-500">School ID or email</Text>
      <TextInput className="input mt-2" placeholder="STU001 or you@example.com" placeholderTextColor="#94a3b8" value={identifier} onChangeText={setIdentifier} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" onSubmitEditing={() => void submit()} />
      <Pressable disabled={loading} onPress={() => void submit()} className="btn-primary mt-4">
        <Text className="font-bold text-white">{loading ? "Sending reset link..." : "Send reset link"}</Text>
      </Pressable>
      <Pressable onPress={() => router.replace("/")} className="mt-5 items-center"><Text className="font-bold text-primary">Back to login</Text></Pressable>
    </View>
  </ScrollView>;
}
