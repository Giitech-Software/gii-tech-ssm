import { useEffect, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { doc, getDoc, serverTimestamp, updateDoc } from "firebase/firestore";
import { Image, Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
import { db, storage } from "../../src/firebaseConfig";

export default function SchoolBrandingPage() {
  const { tenantId } = useAuth();
  const [logoUrl, setLogoUrl] = useState("");
  const [address, setAddress] = useState("");
  const [headName, setHeadName] = useState("");
  const [headTitle, setHeadTitle] = useState("Head of School");
  const [signatureUrl, setSignatureUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    if (!tenantId) return;
    void getDoc(doc(db, "tenants", tenantId)).then((snapshot) => {
      const data = snapshot.data() || {};
      setLogoUrl(String(data.logoUrl || ""));
      setAddress(String(data.address || data.location || ""));
      setHeadName(String(data.headName || data.headOfSchool || ""));
      setHeadTitle(String(data.headTitle || "Head of School"));
      setSignatureUrl(String(data.signatureUrl || ""));
    });
  }, [tenantId]);
  const chooseImage = async (kind: "logo" | "signature") => {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ["image/png", "image/jpeg", "image/webp"],
      copyToCacheDirectory: true,
    });
    if (picked.canceled || !tenantId) return;
    const asset = picked.assets[0];
    if ((asset.size || 0) > 2 * 1024 * 1024)
      return setError("Choose an image smaller than 2 MB.");
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const fileRef = ref(storage, `tenants/${tenantId}/branding/${kind}`);
      const response = await fetch(asset.uri);
      if (!response.ok)
        throw new Error("The selected image could not be read.");
      await uploadBytes(fileRef, await response.blob(), {
        contentType: asset.mimeType || "image/png",
      });
      const url = await getDownloadURL(fileRef);
      await updateDoc(doc(db, "tenants", tenantId), {
        [kind === "logo" ? "logoUrl" : "signatureUrl"]: url,
        [`${kind}StoragePath`]: fileRef.fullPath,
        updatedAt: serverTimestamp(),
      });
      if (kind === "logo") setLogoUrl(url);
      else setSignatureUrl(url);
      setNotice(
        kind === "logo"
          ? "School logo updated."
          : "Head-of-school signature updated.",
      );
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : `Unable to upload the ${kind}.`,
      );
    } finally {
      setBusy(false);
    }
  };
  const saveHeader = async () => {
    if (!tenantId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await updateDoc(doc(db, "tenants", tenantId), {
        address: address.trim(),
        headName: headName.trim(),
        headTitle: headTitle.trim(),
        updatedAt: serverTimestamp(),
      });
      setNotice("School header details updated.");
    } catch (value) {
      setError(
        value instanceof Error
          ? value.message
          : "Unable to save school header details.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <AdminPageShell
      title="School branding"
      subtitle="Configure school identity and report approval details."
    >
      <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5 shadow-sm">
        <Text className="text-sm font-bold text-slate-700">School address</Text>
        <TextInput
          className="input mt-2 text-base"
          value={address}
          onChangeText={setAddress}
          placeholder="Street, town, region"
          placeholderTextColor="#94a3b8"
        />
        <Text className="mt-4 text-sm font-bold text-slate-700">
          Head of school
        </Text>
        <TextInput
          className="input mt-2 text-base"
          value={headName}
          onChangeText={setHeadName}
          placeholder="Full name"
          placeholderTextColor="#94a3b8"
        />
        <Text className="mt-4 text-sm font-bold text-slate-700">
          Approval title
        </Text>
        <TextInput
          className="input mt-2 text-base"
          value={headTitle}
          onChangeText={setHeadTitle}
          placeholder="Head of School"
          placeholderTextColor="#94a3b8"
        />
        <Pressable
          disabled={busy}
          onPress={() => void saveHeader()}
          className="mt-4 rounded-2xl bg-primary px-5 py-4"
        >
          <Text className="text-center font-bold text-white">
            Save header details
          </Text>
        </Pressable>
        <View className="mt-6 items-center border-t border-slate-200 pt-5">
          {logoUrl ? (
            <Image
              source={{ uri: logoUrl }}
              className="h-32 w-32 rounded-2xl"
              resizeMode="contain"
            />
          ) : (
            <View className="h-32 w-32 items-center justify-center rounded-2xl bg-slate-100">
              <Text className="text-xs text-slate-500">No logo yet</Text>
            </View>
          )}
          <Pressable
            disabled={busy}
            onPress={() => void chooseImage("logo")}
            className="mt-4 rounded-2xl bg-primary px-5 py-4"
          >
            <Text className="font-bold text-white">
              {logoUrl ? "Replace logo" : "Upload logo"}
            </Text>
          </Pressable>
        </View>
        <View className="mt-6 items-center border-t border-slate-200 pt-5">
          <Text className="text-sm font-bold text-slate-700">
            Head-of-school signature
          </Text>
          {signatureUrl ? (
            <Image
              source={{ uri: signatureUrl }}
              className="mt-3 h-16 w-56"
              resizeMode="contain"
            />
          ) : (
            <Text className="mt-3 text-xs text-slate-500">
              No signature uploaded
            </Text>
          )}
          <Pressable
            disabled={busy}
            onPress={() => void chooseImage("signature")}
            className="mt-4 rounded-2xl bg-slate-800 px-5 py-4"
          >
            <Text className="font-bold text-white">
              {signatureUrl ? "Replace signature" : "Upload signature"}
            </Text>
          </Pressable>
        </View>
        {!!error && (
          <Text className="mt-4 rounded-2xl border-2 border-red-200 bg-red-50 p-4 font-semibold text-red-700">
            {error}
          </Text>
        )}
        {!!notice && (
          <Text className="mt-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50 p-4 font-semibold text-emerald-700">
            {notice}
          </Text>
        )}
      </View>
    </AdminPageShell>
  );
}
