/* Staff directory data is hydrated from the remote school data source on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Image } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import { useSync } from "../../src/contexts/SyncContext";
import { storage } from "../../src/firebaseConfig";
import {
  departmentNameFor,
  fetchAdminDirectory,
  type AdminDirectoryData,
  type DirectoryStatus,
  type StaffDirectoryRecord,
} from "../../src/services/adminService";

const statuses: DirectoryStatus[] = ["active", "inactive", "archived"];

export default function AdminStaffPage() {
  const { user } = useAuth();
  const { queueWrite } = useSync();
  const [directory, setDirectory] = useState<AdminDirectoryData | null>(null);
  const [editing, setEditing] = useState<StaffDirectoryRecord | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const result = await fetchAdminDirectory(user.uid);
      setDirectory(result.data);
      setOffline(result.source === "cache");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Unable to load staff.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (directory?.staff || []).filter(
      (member) =>
        !term ||
        `${member.displayName} ${member.teacherId} ${member.email}`.toLowerCase().includes(term)
    );
  }, [directory, search]);

  const save = async (profile: StaffDirectoryRecord) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await queueWrite({
        path: `${profile.collectionName}/${profile.id}`,
        type: "set",
        merge: true,
        serverTimestampFields: ["updatedAt"],
        data: {
          displayName: profile.displayName.trim(),
          departmentId: profile.departmentId,
          department: profile.departmentId,
          subject: profile.subject.trim(),
          phone: profile.phone.trim(),
          status: profile.status,
          attendanceEnabled: profile.attendanceEnabled !== false,
        },
      });
      setEditing(null);
      setMessage(result === "synced" ? "Staff profile updated." : "Staff update saved offline and queued.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save this staff profile.");
    } finally {
      setSaving(false);
    }
  };
  const uploadPhoto = async (profile: StaffDirectoryRecord) => { const picked = await DocumentPicker.getDocumentAsync({ type: ["image/png", "image/jpeg", "image/webp"], copyToCacheDirectory: true }); if (picked.canceled) return; const asset = picked.assets[0]; if ((asset.size || 0) > 2 * 1024 * 1024) return setError("Choose an image smaller than 2 MB."); setSaving(true); try { const photoRef = ref(storage, `staff/${profile.id}/profile-photo`); const response = await fetch(asset.uri); await uploadBytes(photoRef, await response.blob(), { contentType: asset.mimeType || "image/jpeg" }); const url = await getDownloadURL(photoRef); await queueWrite({ path: `${profile.collectionName}/${profile.id}`, type: "set", merge: true, serverTimestampFields: ["updatedAt"], data: { photoUrl: url, profilePhotoUrl: url } }); setEditing({ ...profile, photoUrl: url, profilePhotoUrl: url }); setMessage("Staff photo updated."); await load(); } catch (value) { setError(value instanceof Error ? value.message : "Unable to upload staff photo."); } finally { setSaving(false); } };

  return (
    <AdminPageShell subtitle="Maintain teaching staff profiles, departments, and operational status." title="Staff directory">
      <StudentDataState error={error} loading={loading} offline={offline} onRefresh={load} />
      {!!message && <Text className="status-success mt-4 text-sm font-semibold">{message}</Text>}
      <TextInput autoCapitalize="none" className="input mt-5 text-base" onChangeText={setSearch} placeholder="Search name, ID, or email" placeholderTextColor="#94a3b8" value={search} />
      {!loading && !filtered.length && !error && <Text className="surface-muted mt-8 p-6 text-center text-sm text-slate-500">No staff profiles found.</Text>}
      <View className="mt-4">
        {filtered.map((member) => (
          <View className="surface mb-2 rounded-xl border-[3px] border-slate-200 bg-white p-3 shadow-sm" style={{ borderLeftColor: member.status === "active" ? "#2563eb" : member.status === "archived" ? "#dc2626" : "#64748b" }} key={member.id}>
            <View className="flex-row items-start justify-between">
              <View className="mr-3 flex-1">
                <Text className="text-base font-extrabold text-slate-900">{member.displayName}</Text>
                <Text className="mt-1 text-xs font-semibold text-slate-500">{member.teacherId} | {member.email || "No email"}</Text>
              </View>
              <Text className={`rounded-full px-3 py-2 text-xs font-bold ${member.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{member.status}</Text>
            </View>
            <Text className="mt-2 text-sm text-slate-600">{departmentNameFor(directory?.departments || [], member.departmentId)} | {member.subject || "No subject"}</Text>
            {member.pending && <Text className="mt-3 text-xs font-bold uppercase text-amber-700">Queued update</Text>}
            <View className="mt-3 flex-row">
              <Pressable className="mr-2 flex-1 items-center rounded-2xl bg-primary px-3 py-3" onPress={() => setEditing(member)}><Text className="text-sm font-bold text-white">Edit profile</Text></Pressable>
              {member.status !== "archived" && <Pressable className="flex-1 items-center rounded-2xl bg-red-50 px-3 py-3" disabled={saving} onPress={() => save({ ...member, status: "archived" })}><Text className="text-sm font-bold text-red-700">Archive</Text></Pressable>}
            </View>
          </View>
        ))}
      </View>
      {!!editing && (
        <View className="surface mt-4 border-primary p-5">
          <Text className="text-lg font-extrabold text-slate-900">Edit staff profile</Text>
          <View className="mt-4 items-center">{editing.photoUrl ? <Image source={{ uri: editing.photoUrl }} className="h-24 w-24 rounded-full" /> : <View className="h-24 w-24 items-center justify-center rounded-full bg-slate-100"><Text className="text-xs text-slate-500">No photo</Text></View>}<Pressable disabled={saving} onPress={() => void uploadPhoto(editing)} className="mt-3 rounded-2xl bg-slate-800 px-4 py-3"><Text className="font-bold text-white">Upload profile photo</Text></Pressable></View>
          <TextInput className="input mt-4 text-base" onChangeText={(value) => setEditing({ ...editing, displayName: value })} placeholder="Full name" placeholderTextColor="#94a3b8" value={editing.displayName} />
          <TextInput className="input mt-3 text-base" onChangeText={(value) => setEditing({ ...editing, phone: value })} placeholder="Phone" placeholderTextColor="#94a3b8" value={editing.phone} />
          <TextInput className="input mt-3 text-base" onChangeText={(value) => setEditing({ ...editing, subject: value })} placeholder="Subject" placeholderTextColor="#94a3b8" value={editing.subject} />
          <Text className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">Department</Text>
          <View className="mt-2 flex-row flex-wrap">
            <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${!editing.departmentId ? "bg-primary" : "bg-slate-100"}`} onPress={() => setEditing({ ...editing, departmentId: "" })}><Text className={`text-sm font-bold ${!editing.departmentId ? "text-white" : "text-slate-700"}`}>Unassigned</Text></Pressable>
            {directory?.departments.map((item) => <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${editing.departmentId === item.id ? "bg-primary" : "bg-slate-100"}`} key={item.id} onPress={() => setEditing({ ...editing, departmentId: item.id })}><Text className={`text-sm font-bold ${editing.departmentId === item.id ? "text-white" : "text-slate-700"}`}>{item.name}</Text></Pressable>)}
          </View>
          <Pressable className="mt-3 flex-row items-center rounded-2xl border border-primary/20 bg-blue-50 p-4" onPress={() => setEditing({ ...editing, attendanceEnabled: editing.attendanceEnabled === false })}><View className={`mr-3 h-5 w-5 rounded border ${editing.attendanceEnabled !== false ? "bg-primary" : "bg-white"}`} /><View className="flex-1"><Text className="font-bold text-slate-800">Allow staff check-in/out</Text><Text className="mt-1 text-xs text-slate-500">Authorise this staff member to record attendance.</Text></View></Pressable>
          <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">Status</Text>
          <View className="mt-2 flex-row flex-wrap">
            {statuses.map((status) => <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${editing.status === status ? "bg-slate-800" : "bg-slate-100"}`} key={status} onPress={() => setEditing({ ...editing, status })}><Text className={`text-sm font-bold capitalize ${editing.status === status ? "text-white" : "text-slate-700"}`}>{status}</Text></Pressable>)}
          </View>
          <View className="mt-3 flex-row">
            <Pressable className="mr-2 flex-1 items-center rounded-2xl bg-slate-100 px-3 py-4" onPress={() => setEditing(null)}><Text className="text-sm font-bold text-slate-700">Cancel</Text></Pressable>
            <Pressable className="flex-1 items-center rounded-2xl bg-primary px-3 py-4" disabled={saving} onPress={() => save(editing)}><Text className="text-sm font-bold text-white">{saving ? "Saving..." : "Save changes"}</Text></Pressable>
          </View>
        </View>
      )}
    </AdminPageShell>
  );
}
