/* Student directory data is hydrated from the remote school data source on mount. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Image } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { AdminPageShell } from "../../src/components/AdminPageShell";
import { StudentDataState } from "../../src/components/StudentDataState";
import { useAuth } from "../../src/contexts/AuthContext";
import { useSync } from "../../src/contexts/SyncContext";
import { storage } from "../../src/firebaseConfig";
import {
  classNameFor,
  fetchAdminDirectory,
  type AdminDirectoryData,
  type DirectoryStatus,
  type StudentDirectoryRecord,
} from "../../src/services/adminService";

const statuses: DirectoryStatus[] = ["active", "inactive", "withdrawn", "archived"];

export default function AdminStudentsPage() {
  const { user } = useAuth();
  const { queueWrite } = useSync();
  const [directory, setDirectory] = useState<AdminDirectoryData | null>(null);
  const [editing, setEditing] = useState<StudentDirectoryRecord | null>(null);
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
      setError(loadError instanceof Error ? loadError.message : "Unable to load students.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (directory?.students || []).filter(
      (student) =>
        !term ||
        `${student.displayName} ${student.studentId} ${student.email}`.toLowerCase().includes(term)
    );
  }, [directory, search]);

  const save = async (profile: StudentDirectoryRecord) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const result = await queueWrite({
        path: `students/${profile.id}`,
        type: "set",
        merge: true,
        serverTimestampFields: ["updatedAt"],
        data: {
          displayName: profile.displayName.trim(),
          classId: profile.classId,
          streamId: profile.streamId,
          stream: profile.streamId,
          gender: profile.gender,
          dateOfBirth: profile.dateOfBirth,
          status: profile.status,
        },
      });
      setEditing(null);
      setMessage(result === "synced" ? "Student profile updated." : "Student update saved offline and queued.");
      await load();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Unable to save this student.");
    } finally {
      setSaving(false);
    }
  };
  const uploadPhoto = async (profile: StudentDirectoryRecord) => { const picked = await DocumentPicker.getDocumentAsync({ type: ["image/png", "image/jpeg", "image/webp"], copyToCacheDirectory: true }); if (picked.canceled) return; const asset = picked.assets[0]; if ((asset.size || 0) > 2 * 1024 * 1024) return setError("Choose an image smaller than 2 MB."); setSaving(true); try { const photoRef = ref(storage, `students/${profile.id}/profile-photo`); const response = await fetch(asset.uri); await uploadBytes(photoRef, await response.blob(), { contentType: asset.mimeType || "image/jpeg" }); const url = await getDownloadURL(photoRef); await queueWrite({ path: `students/${profile.id}`, type: "set", merge: true, serverTimestampFields: ["updatedAt"], data: { photoUrl: url, profilePhotoUrl: url } }); setEditing({ ...profile, photoUrl: url, profilePhotoUrl: url }); setMessage("Student photo updated."); await load(); } catch (value) { setError(value instanceof Error ? value.message : "Unable to upload student photo."); } finally { setSaving(false); } };

  return (
    <AdminPageShell subtitle="Maintain enrollment profiles, class placement, and student status." title="Student directory">
      <StudentDataState error={error} loading={loading} offline={offline} onRefresh={load} />
      {!!message && <Text className="status-success mt-4 text-sm font-semibold">{message}</Text>}
      <TextInput autoCapitalize="none" className="input mt-5 text-base" onChangeText={setSearch} placeholder="Search name, ID, or email" placeholderTextColor="#94a3b8" value={search} />
      {!loading && !filtered.length && !error && <Text className="surface-muted mt-8 p-6 text-center text-sm text-slate-500">No students found.</Text>}
      <View className="mt-4">
        {filtered.map((student) => (
          <View className="surface mb-2 rounded-xl border-[3px] border-slate-200 bg-white p-3 shadow-sm" style={{ borderLeftColor: student.status === "active" ? "#2563eb" : student.status === "withdrawn" ? "#d97706" : "#64748b" }} key={student.id}>
            <View className="flex-row items-start justify-between">
              <View className="mr-3 flex-1">
                <Text className="text-base font-extrabold text-slate-900">{student.displayName}</Text>
                <Text className="mt-1 text-xs font-semibold text-slate-500">{student.studentId} | {student.email || "No email"}</Text>
              </View>
              <Text className={`rounded-full px-3 py-2 text-xs font-bold ${student.status === "active" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{student.status}</Text>
            </View>
            <Text className="mt-2 text-sm text-slate-600">{classNameFor(directory?.classes || [], student.classId)}</Text>
            {!!student.parentId && <Text className="mt-1 text-xs text-slate-500">Parent: {student.parentId}</Text>}
            {student.pending && <Text className="mt-3 text-xs font-bold uppercase text-amber-700">Queued update</Text>}
            <View className="mt-3 flex-row">
              <Pressable className="btn-primary mr-2 flex-1" onPress={() => setEditing(student)}>
                <Text className="text-sm font-bold text-white">Edit profile</Text>
              </Pressable>
              {student.status === "active" && (
                <Pressable className="flex-1 items-center rounded-2xl bg-amber-50 px-3 py-3" disabled={saving} onPress={() => save({ ...student, status: "withdrawn" })}>
                  <Text className="text-sm font-bold text-amber-700">Mark withdrawn</Text>
                </Pressable>
              )}
            </View>
          </View>
        ))}
      </View>
      {!!editing && (
        <Modal animationType="slide" onRequestClose={() => setEditing(null)} transparent visible>
          <View className="flex-1 justify-end bg-slate-900/40">
            <View className="max-h-[92%] rounded-t-3xl bg-white p-5">
              <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text className="text-lg font-extrabold text-slate-900">Edit student profile</Text>
          <View className="mt-4 items-center">{editing.photoUrl ? <Image source={{ uri: editing.photoUrl }} className="h-24 w-24 rounded-full" /> : <View className="h-24 w-24 items-center justify-center rounded-full bg-slate-100"><Text className="text-xs text-slate-500">No photo</Text></View>}<Pressable disabled={saving} onPress={() => void uploadPhoto(editing)} className="mt-3 rounded-2xl bg-slate-800 px-4 py-3"><Text className="font-bold text-white">Upload profile photo</Text></Pressable></View>
          <TextInput className="input mt-4 text-base" onChangeText={(value) => setEditing({ ...editing, displayName: value })} placeholder="Full name" placeholderTextColor="#94a3b8" value={editing.displayName} />
          <TextInput className="input mt-3 text-base" onChangeText={(value) => setEditing({ ...editing, dateOfBirth: value })} placeholder="Date of birth (YYYY-MM-DD)" placeholderTextColor="#94a3b8" value={editing.dateOfBirth} />
          <Text className="mt-4 text-xs font-bold uppercase tracking-widest text-slate-500">Class</Text>
          <View className="mt-2 flex-row flex-wrap">
            <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${!editing.classId ? "bg-primary" : "bg-slate-100"}`} onPress={() => setEditing({ ...editing, classId: "", streamId: "" })}><Text className={`text-sm font-bold ${!editing.classId ? "text-white" : "text-slate-700"}`}>Unassigned</Text></Pressable>
            {directory?.classes.map((item) => {
              const value = item.classId || item.id;
              return <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${editing.classId === value ? "bg-primary" : "bg-slate-100"}`} key={item.id} onPress={() => setEditing({ ...editing, classId: value, streamId: "" })}><Text className={`text-sm font-bold ${editing.classId === value ? "text-white" : "text-slate-700"}`}>{item.name}</Text></Pressable>;
            })}
          </View>
          <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">Stream</Text>
          <View className="mt-2 flex-row flex-wrap">
            <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${!editing.streamId ? "bg-primary" : "bg-slate-100"}`} onPress={() => setEditing({ ...editing, streamId: "" })}><Text className={`text-sm font-bold ${!editing.streamId ? "text-white" : "text-slate-700"}`}>Unassigned</Text></Pressable>
            {directory?.streams.filter((item) => !editing.classId || item.classId === editing.classId).map((item) => {
              const value = item.streamId || item.id;
              return <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${editing.streamId === value ? "bg-primary" : "bg-slate-100"}`} key={item.id} onPress={() => setEditing({ ...editing, streamId: value })}><Text className={`text-sm font-bold ${editing.streamId === value ? "text-white" : "text-slate-700"}`}>{item.name}</Text></Pressable>;
            })}
          </View>
          <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">Status</Text>
          <View className="mt-2 flex-row flex-wrap">
            {statuses.map((status) => <Pressable className={`mb-2 mr-2 rounded-full px-4 py-3 ${editing.status === status ? "bg-slate-800" : "bg-slate-100"}`} key={status} onPress={() => setEditing({ ...editing, status })}><Text className={`text-sm font-bold capitalize ${editing.status === status ? "text-white" : "text-slate-700"}`}>{status}</Text></Pressable>)}
          </View>
          <View className="mt-3 flex-row">
            <Pressable className="mr-2 flex-1 items-center rounded-2xl bg-slate-100 px-3 py-4" onPress={() => setEditing(null)}><Text className="text-sm font-bold text-slate-700">Cancel</Text></Pressable>
            <Pressable className="flex-1 items-center rounded-2xl bg-primary px-3 py-4" disabled={saving} onPress={() => save(editing)}><Text className="text-sm font-bold text-white">{saving ? "Saving..." : "Save changes"}</Text></Pressable>
          </View>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}
    </AdminPageShell>
  );
}
