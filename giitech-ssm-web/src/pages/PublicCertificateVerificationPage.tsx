import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { doc, getDoc } from "firebase/firestore";
import { QRCodeSVG } from "qrcode.react";
import { db } from "../firebaseConfig";

export default function PublicCertificateVerificationPage() {
  const { certificateId } = useParams(); const [record, setRecord] = useState<Record<string, any> | null>(null); const [message, setMessage] = useState("Verifying certificate...");
  useEffect(() => { if (!certificateId) return; void getDoc(doc(db, "certifications", certificateId)).then((snapshot) => { if (!snapshot.exists() || !["approved", "issued"].includes(String(snapshot.data().status))) setMessage("Certificate not found or not approved for public verification."); else { setRecord(snapshot.data()); setMessage(""); } }).catch(() => setMessage("Unable to verify this certificate.")); }, [certificateId]);
  const url = window.location.href;
  return <main className="mx-auto max-w-xl space-y-6 p-5"><header><p className="eyebrow">Certificate verification</p><h1 className="mt-1 text-3xl font-black">SHTS/NVTI certificate</h1><p className="mt-2 text-sm text-slate-600">This page verifies an issued technical or vocational certificate.</p></header>{message && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">{message}</p>}{record && <section className="rounded-2xl border-2 border-emerald-300 bg-white p-6 text-center shadow-sm"><h2 className="text-xl font-black text-slate-900">{String(record.certificateTitle || record.name || "Certificate")}</h2><p className="mt-3 font-bold">{String(record.learnerName || "Learner")}</p><p className="mt-1 text-sm text-slate-500">Certificate number: {String(record.certificateNumber || "-")}</p><p className="mt-1 text-sm text-slate-500">Issued: {String(record.issueDate || "-")}</p><div className="mt-6 flex justify-center"><QRCodeSVG value={url} size={150} /></div><p className="mt-3 text-xs text-slate-500">Scan to verify this certificate record.</p><button onClick={() => window.print()} className="mt-5 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white">Download / print certificate</button></section>}</main>;
}
