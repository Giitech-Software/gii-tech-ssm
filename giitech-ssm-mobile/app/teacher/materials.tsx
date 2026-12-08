/* Firebase material hydration intentionally updates view state from the data-loading effect. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";
import { db, storage } from "../../src/firebaseConfig";
import { TeacherPageShell } from "../../src/components/TeacherPageShell";
import { useAuth } from "../../src/contexts/AuthContext";
type Material = {
  id: string;
  title: string;
  description?: string;
  classId: string;
  fileName: string;
  fileUrl: string;
  storagePath: string;
};
export default function TeacherMaterialsPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Material[]>([]);
  const [title, setTitle] = useState("");
  const [classId, setClassId] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!user) return;
    const snapshot = await getDocs(
      query(
        collection(db, "learningMaterials"),
        where("teacherId", "==", user.uid),
      ),
    );
    setItems(
      snapshot.docs.map(
        (item) => ({ id: item.id, ...item.data() }) as Material,
      ),
    );
  }, [user]);
  useEffect(() => {
    void load();
  }, [load]);
  const upload = async () => {
    if (!user || !title.trim() || !classId.trim())
      return setError("Enter a title and class ID.");
    const picked = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      type: [
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "text/*",
        "image/*",
        "video/*",
        "audio/*",
      ],
    });
    if (picked.canceled) return;
    const asset = picked.assets[0];
    if ((asset.size || 0) >= 50 * 1024 * 1024)
      return setError("Choose a file smaller than 50 MB.");
    setSaving(true);
    setError("");
    try {
      const path = `materials/${user.uid}/${Date.now()}_${asset.name.replace(/[^a-zA-Z0-9._-]+/g, "_")}`;
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      await uploadBytes(ref(storage, path), blob, {
        contentType: asset.mimeType || "application/octet-stream",
      });
      const fileUrl = await getDownloadURL(ref(storage, path));
      await addDoc(collection(db, "learningMaterials"), {
        teacherId: user.uid,
        title: title.trim(),
        classId: classId.trim(),
        description: description.trim(),
        fileName: asset.name,
        fileType: asset.mimeType || "application/octet-stream",
        fileUrl,
        storagePath: path,
        createdAt: new Date().toISOString(),
      });
      setTitle("");
      setClassId("");
      setDescription("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to upload material.");
    } finally {
      setSaving(false);
    }
  };
  const remove = async (item: Material) => {
    try {
      await deleteObject(ref(storage, item.storagePath));
      await deleteDoc(doc(db, "learningMaterials", item.id));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to remove material.");
    }
  };
  const inputClass =
    "mb-3 rounded-xl border-2 border-slate-400 bg-white px-4 py-3 text-slate-900";
  return (
    <TeacherPageShell
      title="Learning materials"
      subtitle="Upload resources for your classes and manage materials already shared."
    >
      <View className="mt-5 rounded-2xl border-[3px] border-emerald-600 bg-white p-5 shadow-sm">
        <Text className="text-xs font-bold uppercase tracking-widest text-emerald-700">
          Upload resource
        </Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Title"
          placeholderTextColor="#94a3b8"
          className={inputClass}
        />
        <TextInput
          value={classId}
          onChangeText={setClassId}
          placeholder="Class ID"
          placeholderTextColor="#94a3b8"
          className={inputClass}
        />
        <TextInput
          value={description}
          onChangeText={setDescription}
          placeholder="Description"
          placeholderTextColor="#94a3b8"
          multiline
          className={inputClass}
        />
        <Pressable
          disabled={saving}
          onPress={() => void upload()}
          className="rounded-xl bg-primary px-4 py-3"
        >
          <Text className="text-center font-bold text-white">
            {saving ? "Uploading..." : "Choose and upload file"}
          </Text>
        </Pressable>
      </View>
      {error && (
        <Text className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
          {error}
        </Text>
      )}
      <View className="mt-5 gap-3">
        {items.map((item) => (
          <View
            key={item.id}
            className="rounded-2xl border-[3px] border-blue-600 bg-white p-5 shadow-sm"
          >
            <Text className="font-bold text-slate-900">{item.title}</Text>
            <Text className="mt-1 text-xs font-semibold uppercase tracking-wide text-white">
              {item.classId} · {item.fileName}
            </Text>
            <Pressable
              onPress={() => void remove(item)}
              className="mt-3 self-start rounded-lg bg-red-50 px-3 py-2"
            >
              <Text className="font-bold text-red-700">Remove</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </TeacherPageShell>
  );
}
