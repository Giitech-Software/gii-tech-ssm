import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const friendlyAuthError = (value: unknown, fallback: string) => {
  const code = typeof value === "object" && value !== null && "code" in value ? String((value as { code?: unknown }).code || "") : "";
  if (code === "auth/too-many-requests") return "Too many sign-in attempts. Please wait a few minutes and try again, or use Forgot password if you need to reset your access.";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") return "The School ID, email, or password is not correct.";
  if (code === "auth/invalid-email") return "Enter a valid School ID or email address.";
  if (code === "auth/network-request-failed" || (value instanceof Error && /internet|network|offline|reach (firebase|the authentication service)|connection|connect/i.test(value.message))) return "Unable to connect to the school portal. Check your internet connection and try again.";
  return fallback;
};

export default function Login() {
  const { login, resetPassword } = useAuth(); const navigate = useNavigate();
  const [id, setId] = useState(""); const [password, setPassword] = useState(""); const [showPassword, setShowPassword] = useState(false); const [error, setError] = useState(""); const [loading, setLoading] = useState(false); const [resetSent, setResetSent] = useState(false);
  const submit = async (event: React.FormEvent) => { event.preventDefault(); setError(""); setLoading(true); try { await login(id, password); navigate("/"); } catch (value) { console.error("Login failed", value); setError(friendlyAuthError(value, "Unable to sign in. Please check your details and try again.")); } finally { setLoading(false); } };
  const reset = async () => { setError(""); setLoading(true); try { await resetPassword(id); setResetSent(true); } catch (value) { console.error("Password reset failed", value); setError(friendlyAuthError(value, "Unable to send reset instructions. Please check the School ID or email and try again.")); } finally { setLoading(false); } };
  return <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-slate-950 px-4 py-10"><div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" /><div className="absolute -bottom-32 -right-20 h-96 w-96 rounded-full bg-emerald-400/10 blur-3xl" /><div className="relative w-full max-w-md rounded-3xl border border-white/10 bg-white p-7 shadow-2xl sm:p-10"><p className="eyebrow">Secure school portal</p><h1 className="mt-2 text-3xl font-black tracking-tight text-dark">Welcome back</h1>{error && <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}{resetSent && <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">Password reset instructions sent to the account email.</div>}<form onSubmit={submit} className="mt-8 space-y-5"><label className="block text-base font-semibold text-dark">Enter your School ID or email<input value={id} onChange={event => setId(event.target.value)} required className="input" autoComplete="username" placeholder="Enter your school ID or email" /></label><label className="block text-base font-semibold text-dark">Password<div className="relative"><input type={showPassword ? "text" : "password"} value={password} onChange={event => setPassword(event.target.value)} required className="input pr-11" autoComplete="current-password" placeholder="Enter your password" /><button type="button" aria-label="Toggle password visibility" onClick={() => setShowPassword(value => !value)} className="absolute inset-y-0 right-3 flex items-center text-slate-500">{showPassword ? <EyeOff size={19} /> : <Eye size={19} />}</button></div></label><button disabled={loading} className="btn-primary w-full py-3">{loading ? "Logging in..." : "Login"}</button><button type="button" onClick={() => void reset()} disabled={loading} className="w-full text-sm font-bold text-primary">Forgot password?</button><button type="button" onClick={() => navigate("/signup")} disabled={loading} className="w-full text-sm font-bold text-slate-700">Request an account</button></form></div></div>;
}


