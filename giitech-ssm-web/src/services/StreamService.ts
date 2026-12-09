// src/services/StreamService.ts
import { db } from "../firebaseConfig";
import {
  collection,
  getDocs,
  setDoc,
  doc,
  deleteDoc,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { generateUserId } from "../utils/idGenerator";
import { TENANT_ID } from "../config/tenant";

export const fetchStreams = async () => {
  const snapshot = await getDocs(query(collection(db, "streams"), where("tenantId", "==", TENANT_ID)));
  return snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
};

export const addStream = async (name: string, classId: string) => {
  if (!name.trim()) throw new Error("Stream name is required");

  const streamId = await generateUserId("stream", TENANT_ID);

  await setDoc(doc(db, "streams", streamId), {
    streamId,
    name,
    classId,
    tenantId: TENANT_ID,
    createdAt: serverTimestamp(),
  });
};

export const updateStream = async (streamId: string, name: string, classId: string) => {
  if (!name.trim()) throw new Error("Stream name is required");
  await setDoc(doc(db, "streams", streamId), {
    name: name.trim(),
    classId,
    tenantId: TENANT_ID,
  }, { merge: true });

  // Keep the legacy embedded stream list on classes synchronized as well.
  const classSnapshot = await getDocs(query(collection(db, "classes"), where("tenantId", "==", TENANT_ID)));
  await Promise.all(classSnapshot.docs.map(async (classDoc) => {
    const streams = Array.isArray(classDoc.data().streams) ? classDoc.data().streams : [];
    const containsStream = streams.some((item: any) => item.streamId === streamId);
    if (!containsStream && classDoc.id !== classId) return;
    const updatedStreams = streams
      .filter((item: any) => item.streamId !== streamId)
      .concat(classDoc.id === classId ? [{ streamId, name: name.trim() }] : []);
    await setDoc(classDoc.ref, { streams: updatedStreams }, { merge: true });
  }));
};

export const deleteStream = async (streamId: string) => {
  await deleteDoc(doc(db, "streams", streamId));
};
