import { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { ImagePlus } from "lucide-react";
import { db, storage } from "../../firebaseConfig";
import { useAuth } from "../../contexts/AuthContext";

export default function SchoolBrandingPage() {
  const { tenantId } = useAuth();
  const [logoUrl, setLogoUrl] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [address, setAddress] = useState("");
  const [headName, setHeadName] = useState("");
  const [headTitle, setHeadTitle] = useState("Head of School");
  const [schoolMotto, setSchoolMotto] = useState("");
  const [signatureUrl, setSignatureUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { if (!tenantId) return; void getDoc(doc(db, "tenants", tenantId)).then((snapshot) => { const data = snapshot.data() || {}; setSchoolName(String(data.schoolName || "")); setAddress(String(data.address || data.location || "")); setHeadName(String(data.headName || data.headOfSchool || "")); setHeadTitle(String(data.headTitle || "Head of School")); setSchoolMotto(String(data.schoolMotto || data.motto || "")); setSignatureUrl(String(data.signatureUrl || "")); setLogoUrl(String(data.logoUrl || "")); }); }, [tenantId]);

  const saveDetails = async () => {
    if (!tenantId) return;
    setSaving(true); setError(""); setMessage("");
    try { await updateDoc(doc(db, "tenants", tenantId), { schoolName: schoolName.trim(), address: address.trim(), headName: headName.trim(), headTitle: headTitle.trim(), schoolMotto: schoolMotto.trim(), updatedAt: serverTimestamp() }); setMessage("School header details updated."); }
    catch (value) { setError(value instanceof Error ? value.message : "Unable to save school header details."); }
    finally { setSaving(false); }
  };

  const uploadSignature = async (file: File) => {
    if (!tenantId) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file for the signature.");
    if (file.size > 2 * 1024 * 1024) return setError("Choose a signature image smaller than 2 MB.");
    setSaving(true); setError(""); setMessage("");
    try { const signatureRef = ref(storage, `tenants/${tenantId}/branding/signature`); await uploadBytes(signatureRef, file, { contentType: file.type }); const url = await getDownloadURL(signatureRef); await updateDoc(doc(db, "tenants", tenantId), { signatureUrl: url, signatureStoragePath: signatureRef.fullPath, signatureContentType: file.type, updatedAt: serverTimestamp() }); setSignatureUrl(url); setMessage("Head-of-school signature updated."); }
    catch (value) { setError(value instanceof Error ? value.message : "Unable to upload the signature."); }
    finally { setSaving(false); }
  };

  const uploadLogo = async (file: File) => {
    if (!tenantId) return;
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > 2 * 1024 * 1024) return setError("Choose an image smaller than 2 MB.");
    setSaving(true); setError(""); setMessage("");
    try {
      const logoRef = ref(storage, `tenants/${tenantId}/branding/logo`);
      await uploadBytes(logoRef, file, { contentType: file.type });
      const url = await getDownloadURL(logoRef);
      await updateDoc(doc(db, "tenants", tenantId), { logoUrl: url, logoStoragePath: logoRef.fullPath, updatedAt: serverTimestamp() });
      setLogoUrl(url); setMessage("School logo updated. Users will see it after refreshing the app.");
    } catch (value) { const code = String((value as { code?: string })?.code || ""); setError(code === "storage/unauthorized" || code === "permission-denied" ? "You do not have permission to update this school logo. Contact your Tenant Administrator." : code === "storage/unknown" ? "School logo storage is not ready yet. Ask the platform administrator to finish Firebase Storage setup." : value instanceof Error ? value.message : "Unable to upload the school logo. Please try again."); }
    finally { setSaving(false); }
  };

  return <main className="mx-auto max-w-3xl space-y-6"><header><p className="eyebrow">School settings</p><h1 className="text-3xl font-black text-dark">School branding</h1><p className="mt-2 text-sm text-slate-500">Configure the official identity, contact details, and approval signature shown on school reports.</p></header>{message && <p className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700">{message}</p>}{error && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{error}</p>}<section className="surface space-y-5 p-6"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold text-slate-700">School name<input value={schoolName} onChange={(event) => setSchoolName(event.target.value)} className="input mt-1" placeholder="Official school name" /></label><label className="text-sm font-semibold text-slate-700">School address<input value={address} onChange={(event) => setAddress(event.target.value)} className="input mt-1" placeholder="Street, town, region" /></label><label className="text-sm font-semibold text-slate-700">Head of school<input value={headName} onChange={(event) => setHeadName(event.target.value)} className="input mt-1" placeholder="Full name" /></label><label className="text-sm font-semibold text-slate-700">Approval title<input value={headTitle} onChange={(event) => setHeadTitle(event.target.value)} className="input mt-1" placeholder="Head of School" /></label><label className="text-sm font-semibold text-slate-700">School motto<input value={schoolMotto} onChange={(event) => setSchoolMotto(event.target.value)} className="input mt-1" placeholder="Our guiding principle" /></label></div><button onClick={() => void saveDetails()} disabled={saving} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving..." : "Save header details"}</button><div className="flex flex-wrap items-center gap-6 border-t border-slate-200 pt-5"><div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">{logoUrl ? <img src={logoUrl} alt={`${schoolName} logo`} className="h-full w-full object-contain" /> : <ImagePlus className="text-slate-400" size={32} />}</div><div><h2 className="font-black text-dark">School logo</h2><p className="mt-1 text-sm text-slate-500">PNG, JPG, or WEBP. Maximum size: 2 MB.</p><label className="mt-4 inline-flex cursor-pointer rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-white hover:opacity-90">{saving ? "Uploading..." : logoUrl ? "Replace logo" : "Upload logo"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadLogo(file); event.currentTarget.value = ""; }} /></label></div></div><div className="flex flex-wrap items-center gap-6 border-t border-slate-200 pt-5"><div className="flex h-24 w-56 items-center justify-center overflow-hidden rounded-xl border border-dashed border-slate-300 bg-slate-50">{signatureUrl ? <img src={signatureUrl} alt="Head of school signature" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-400">No signature uploaded</span>}</div><div><h2 className="font-black text-dark">Head-of-school signature</h2><p className="mt-1 text-sm text-slate-500">Upload a transparent PNG or clear JPG. It will be placed above the approval line on reports.</p><label className="mt-4 inline-flex cursor-pointer rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-bold text-white">{signatureUrl ? "Replace signature" : "Upload signature"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={saving} onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadSignature(file); event.currentTarget.value = ""; }} /></label></div></div></section></main>;
}

