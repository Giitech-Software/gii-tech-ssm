"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fetchSignupOptionsPublic = void 0;
const app_1 = require("firebase-admin/app");
const firestore_1 = require("firebase-admin/firestore");
const https_1 = require("firebase-functions/v2/https");
(0, app_1.initializeApp)();
exports.fetchSignupOptionsPublic = (0, https_1.onCall)({ region: "africa-south1", cors: true }, async () => {
    const db = (0, firestore_1.getFirestore)();
    const read = async (name) => (await db.collection(name).get()).docs.map((item) => ({ id: item.id, name: String(item.data().name || item.data().title || item.id), classId: String(item.data().classId || "") }));
    const [departments, subjects, classes, streams] = await Promise.all([read("departments"), read("subjects"), read("classes"), read("streams")]);
    return { departments, subjects, classes, streams };
});
