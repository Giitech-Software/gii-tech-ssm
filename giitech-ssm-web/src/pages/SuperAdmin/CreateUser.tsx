import { useState, useEffect } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { collection, doc, getDocs, query, updateDoc, where } from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "../../firebaseConfig";
import { TENANT_ID } from "../../config/tenant";
import { Eye, EyeOff } from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
}

interface StreamItem {
  id: string;
  name: string;
}

interface SubjectItem {
  id: string;
  title: string;
}
interface DepartmentItem { id: string; name: string; }

export default function Signup({ initialRole = "student" }: { initialRole?: string }) {
  const { signup, role: currentRole } = useAuth();

  // Base fields
  const [id, setId] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(initialRole);

  // Dynamic selections
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStream, setSelectedStream] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [birthPlace, setBirthPlace] = useState("");
  const [gender, setGender] = useState("");
  const [bulkRows, setBulkRows] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");

  // Firestore data
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentItem[]>([]);

  // UI states
  const [message, setMessage] = useState("");
  const [createdId, setCreatedId] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [profilePhoto, setProfilePhoto] = useState<File | null>(null);

  // 🔄 Load dropdown data dynamically
  useEffect(() => {
    const fetchDropdownData = async () => {
      try {
        // Fetch classes
        const classSnap = await getDocs(query(collection(db, "classes"), where("tenantId", "==", TENANT_ID)));
        const classList = classSnap.docs.map((doc) => ({
          id: doc.data().classId || doc.id,
          name: doc.data().name || doc.data().title || doc.id, // fallback
        }));
        setClasses(classList);

        // Fetch streams
        const streamSnap = await getDocs(query(collection(db, "streams"), where("tenantId", "==", TENANT_ID)));
        const streamList = streamSnap.docs.map((doc) => ({
          id: doc.data().streamId || doc.id,
          name: doc.data().name || doc.id,
        }));
        setStreams(streamList);

        // Fetch subjects
        const subjectSnap = await getDocs(query(collection(db, "subjects"), where("tenantId", "==", TENANT_ID)));
        const subjectList = subjectSnap.docs.map((doc) => ({
          id: doc.id,
          title: doc.data().name || doc.data().title || doc.id,
        }));
        setSubjects(subjectList);
        const departmentSnap = await getDocs(query(collection(db, "departments"), where("tenantId", "==", TENANT_ID)));
        setDepartments(departmentSnap.docs.map((item) => ({ id: item.id, name: item.data().name || item.id })));
      } catch (err) {
        console.error("Error loading dropdowns:", err);
      }
    };

    fetchDropdownData();
  }, []);

  // 🧩 Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Tenant administrators may provision school-level accounts, while
    // platform administration remains reserved for superadmins.
    // Superadmins retain access to every account type available in this form.
    if (currentRole !== "superadmin" && !(currentRole === "admin" && ["student", "staff", "teacher", "parent"].includes(role))) {
      setError("You do not have permission to create this account type.");
      return;
    }

    setError("");
    setMessage("");
    setCreatedId("");
    if (profilePhoto && (!profilePhoto.type.startsWith("image/") || profilePhoto.size > 2 * 1024 * 1024)) {
      setError("Choose an image smaller than 2 MB.");
      return;
    }
    setLoading(true);

    try {
      const extraData: Record<string, any> = {};
      if (role === "student") {
        extraData.classId = selectedClass || "";
        extraData.stream = selectedStream || "";
        extraData.departmentId = selectedDepartment || "";
        extraData.dateOfBirth = dateOfBirth.trim();
        extraData.birthPlace = birthPlace.trim();
        extraData.gender = gender;
      } else if (role === "teacher") {
        extraData.subjectId = selectedSubject || "";
        extraData.departmentId = selectedDepartment || "";
      } else if (role === "staff") {
        extraData.departmentId = selectedDepartment || "";
        extraData.gender = gender;
      }
      if (role === "teacher" || role === "staff") extraData.phone = phone.trim();

      const finalId = await signup(id.trim(), password, role, displayName.trim(), extraData);
      if (profilePhoto) {
        const photoRef = ref(storage, `${role === "student" ? "students" : "staff"}/${finalId}/profile-photo`);
        await uploadBytes(photoRef, profilePhoto, { contentType: profilePhoto.type });
        const photoUrl = await getDownloadURL(photoRef);
        const profileCollection = role === "student" ? "students" : role === "staff" ? "staff" : role === "teacher" ? "teachers" : "parents";
        await updateDoc(doc(db, profileCollection, finalId), { photoUrl, profilePhotoUrl: photoUrl });
        const userSnapshot = await getDocs(query(collection(db, "users"), where("id", "==", finalId)));
        if (!userSnapshot.empty) await updateDoc(userSnapshot.docs[0].ref, { photoUrl, profilePhotoUrl: photoUrl });
      }
      setCreatedId(finalId);
      setMessage(`${role} account created successfully.`);

      // reset form
      setId("");
      setDisplayName("");
      setPhone("");
      setPassword("");
      setRole(initialRole);
      setSelectedClass("");
      setSelectedStream("");
      setSelectedSubject("");
      setSelectedDepartment("");
      setProfilePhoto(null);
      setDateOfBirth("");
      setBirthPlace("");
      setGender("");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const importStudents = async () => {
    const rows = bulkRows.split(/\r?\n/).map((row) => row.trim()).filter(Boolean);
    if (!rows.length) return setBulkMessage("Paste at least one student row first.");
    setLoading(true); setError(""); setBulkMessage("");
    let created = 0;
    try {
      for (const row of rows) {
        const [name, passwordValue, studentId, dob, place] = row.split(",").map((value) => value.trim());
        if (!name) throw new Error("Each row requires a student name.");
        await signup(studentId || "", passwordValue || "Welcome123", "student", name, { classId: selectedClass, stream: selectedStream, departmentId: selectedDepartment, dateOfBirth: dob || "", birthPlace: place || "" });
        created += 1;
      }
      setBulkRows(""); setBulkMessage(`${created} student account${created === 1 ? "" : "s"} created successfully.`);
    } catch (value) {
      setBulkMessage(`${created} created. Import stopped: ${value instanceof Error ? value.message : "Unable to create the next student."}`);
    } finally { setLoading(false); }
  };

  return (
    <div className="flex min-h-full items-center justify-center bg-gradient-to-br from-blue-50 via-white to-sky-50 px-4 py-8">
      <div className={`create-user-page w-full max-w-4xl rounded-2xl border-[3px] bg-white p-8 ${role === "staff" ? "create-staff-page" : "border-blue-600"}`}>
        <h1 className="text-2xl font-bold text-primary text-center mb-6">
          {role === "student" ? "Create Student" : role === "staff" ? "Create Staff" : "Create New User"}
        </h1>

        {error && <div className="mb-4 text-red-600 text-sm font-medium">{error}</div>}
        {message && (
          <div className="mb-4 border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            <p className="font-medium">{message}</p>
            <p className="mt-1">
              User ID: <strong className="text-base">{createdId}</strong>
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="grid gap-4 md:grid-cols-2">
          {/* ID */}
          <div>
            <label className="block text-sm font-medium text-dark mb-1">User ID</label>
            <input
              type="text"
              autoComplete="off"
              name="new-account-user-id"
              value={id}
              onChange={(e) => setId(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
              placeholder="Leave blank to auto-generate"
            />
          </div>

          {/* Full Name */}
          <div>
            <label className="block text-sm font-medium text-dark mb-1">Full Name</label>
            <input
              type="text"
              autoComplete="name"
              name="new-account-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
              placeholder="e.g. John Doe"
            />
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm font-medium text-dark mb-1">Password</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                name="new-account-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 pr-11 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
                placeholder="Enter password"
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((visible) => !visible)}
                className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-slate-500 transition hover:text-primary"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <label className="block text-sm font-medium text-dark">Profile picture <span className="font-normal text-slate-500">(optional)</span></label>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setProfilePhoto(e.target.files?.[0] || null)} className="mt-2 block w-full text-sm" />
            <p className="mt-1 text-xs text-slate-500">JPG, PNG, or WEBP up to 2 MB. It is saved after the account is created.</p>
          </div>

          {(role === "teacher" || role === "staff") && <div>
            <label className="block text-sm font-medium text-dark mb-1">Phone number</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} required={role === "staff"} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100" placeholder="e.g. 024 000 0000" />
            {role === "staff" && <p className="mt-1 text-xs text-slate-500">Used for bulk SMS and WhatsApp communication.</p>}
          </div>}

          {(role === "student" || role === "staff") && <div>
            <label className="block text-sm font-medium text-dark mb-1">Sex</label>
            <select required value={gender} onChange={(e) => setGender(e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100">
              <option value="">Select sex</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </div>}

          {/* Role */}
          <div>
            <label className="block text-sm font-medium text-dark mb-1">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {initialRole === "student" ? <option value="student">Student</option> : <>
                <option value="parent">Parent</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
                <option value="staff">Non-Teaching Staff</option>
              </>}
            </select>
          </div>

          {/* Dynamic Fields */}
          {role === "student" && (
            <>
              {/* Class */}
              <div>
                <label className="block text-sm font-medium text-dark mb-1">Class</label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select Class</option>
                  {classes.length > 0 ? (
                    classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name}
                      </option>
                    ))
                  ) : (
                    <option disabled>No classes found</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-dark mb-1">Date of birth</label>
                <input type="date" value={dateOfBirth} onChange={(e) => setDateOfBirth(e.target.value)} required className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100" />
              </div>
              <div>
                <label className="block text-sm font-medium text-dark mb-1">Birth place</label>
                <input type="text" value={birthPlace} onChange={(e) => setBirthPlace(e.target.value)} placeholder="Town or city of birth" className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 shadow-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100" />
              </div>

              {/* Stream */}
              <div>
                <label className="block text-sm font-medium text-dark mb-1">Stream</label>
                <select
                  value={selectedStream}
                  onChange={(e) => setSelectedStream(e.target.value)}
                  className="w-full rounded-md border border-neutral px-3 py-2 focus:border-primary focus:outline-none"
                >
                  <option value="">Select Stream</option>
                  {streams.length > 0 ? (
                    streams.map((str) => (
                      <option key={str.id} value={str.id}>
                        {str.name}
                      </option>
                    ))
                  ) : (
                    <option disabled>No streams found</option>
                  )}
                </select>
              </div>

              {/* Department / school section */}
              <div>
                <label className="block text-sm font-medium text-dark mb-1">Department</label>
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full rounded-md border border-neutral px-3 py-2 focus:border-primary focus:outline-none"
                >
                  <option value="">Select Department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>{department.name}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {role === "teacher" && (
            <div>
              <label className="block text-sm font-medium text-dark mb-1">Subject</label>
              <input list="teacher-subject-options" value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} placeholder="Enter primary subject" className="w-full rounded-md border border-neutral px-3 py-2 focus:border-primary focus:outline-none" />
              <datalist id="teacher-subject-options">{subjects.map((sub) => <option key={sub.id} value={sub.title} />)}</datalist>
            </div>
          )}

          {(role === "teacher" || role === "staff") && (
            <div>
              <label className="block text-sm font-medium text-dark mb-1">Department</label>
              <select value={selectedDepartment} onChange={(e) => setSelectedDepartment(e.target.value)} className="w-full rounded-md border border-neutral px-3 py-2 focus:border-primary focus:outline-none">
                <option value="">Select Department</option>
                {departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}
              </select>
            </div>
          )}

          {role === "student" && (currentRole === "admin" || currentRole === "superadmin") && <div className="create-student-import rounded-xl border-[3px] border-teal-600 bg-sky-50 p-4 md:col-span-2">
            <h2 className="font-semibold text-slate-900">Bulk student import</h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">One student per line: Name, temporary password, student ID, date of birth (YYYY-MM-DD), birth place. The selected class, stream, and department above are applied to every row.</p>
            <textarea value={bulkRows} onChange={(e) => setBulkRows(e.target.value)} rows={4} placeholder="Ama Mensah\nKojo Mensah\nAbena Owusu" className="mt-3 w-full rounded-md border border-blue-200 bg-white px-3 py-2 text-sm" />
            <p className="mt-2 text-xs text-slate-500">One name per line. IDs are autogenerated and every imported student receives the temporary password <strong>Welcome123</strong>.</p>
            {bulkMessage && <p className="mt-2 text-xs font-semibold text-primary">{bulkMessage}</p>}
            <button type="button" onClick={() => void importStudents()} disabled={loading} className="mt-3 rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{loading ? "Importing..." : "Import students"}</button>
          </div>}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-secondary py-3 font-semibold text-dark transition hover:bg-accent2 disabled:opacity-50 md:col-span-2"
          >
            {loading ? "Creating..." : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
