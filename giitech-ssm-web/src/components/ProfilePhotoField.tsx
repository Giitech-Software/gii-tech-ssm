import { useState } from "react";
import { ImagePlus } from "lucide-react";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "../firebaseConfig";

export default function ProfilePhotoField({
  value,
  storagePath,
  onChange,
}: {
  value?: string;
  storagePath: string;
  onChange: (url: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const upload = async (file: File) => {
    if (!file.type.startsWith("image/")) return setError("Choose an image file.");
    if (file.size > 2 * 1024 * 1024) return setError("Choose an image smaller than 2 MB.");
    setBusy(true); setError("");
    try {
      const photoRef = ref(storage, storagePath);
      await uploadBytes(photoRef, file, { contentType: file.type });
      onChange(await getDownloadURL(photoRef));
    } catch (value) {
      setError(value instanceof Error ? value.message : "Unable to upload the profile photo.");
    } finally { setBusy(false); }
  };
  return <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-2"><div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-white">{value ? <img src={value} alt="Profile preview" className="h-full w-full object-cover" /> : <ImagePlus className="text-slate-400" size={22} />}</div><div><p className="text-sm font-bold text-slate-800">Profile photo</p><p className="mt-1 text-xs text-slate-500">JPG, PNG, or WEBP up to 2 MB.</p><label className="mt-2 inline-flex cursor-pointer rounded-lg bg-primary px-3 py-2 text-xs font-bold text-white">{busy ? "Uploading..." : value ? "Replace photo" : "Upload photo"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={busy} onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); event.currentTarget.value = ""; }} /></label>{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div></div>;
}
