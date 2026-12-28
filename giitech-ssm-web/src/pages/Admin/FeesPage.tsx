import React, { useEffect, useState } from "react";
import {
  fetchFees,
  addFee,
  deleteFee,
  updateFee,
} from "../../services/FeeService";
import { fetchClasses } from "../../services/ClassService";
import { fetchStreams } from "../../services/StreamService";
import { getDepartments } from "../../services/departmentService";

const FeesPage: React.FC = () => {
  const [fees, setFees] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [streams, setStreams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // form states
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedStream, setSelectedStream] = useState("none");
  const [paymentSchedule, setPaymentSchedule] = useState([
    { window: "First week of reopening", percentage: "10" },
    { window: "First month", percentage: "15" },
    { window: "After midterm", percentage: "50" },
    { window: "Before exams begin", percentage: "100" },
  ]);

  const [editFeeId, setEditFeeId] = useState<string | null>(null);
  const [editData, setEditData] = useState<any>({});
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // 🔹 Load data (departments, classes, streams, fees)
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        const [deptData, classData, streamData, feeData] = await Promise.all([
          getDepartments(),
          fetchClasses(),
          fetchStreams(),
          fetchFees(),
        ]);
        setDepartments(deptData);
        setClasses(classData);
        setStreams(streamData);
        setFees(feeData);
      } catch (err: any) {
        console.error(err);
        setError("Failed to load data.");
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  // 🔹 Auto clear messages
  useEffect(() => {
    if (success || error) {
      const timer = setTimeout(() => {
        setSuccess(null);
        setError(null);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [success, error]);

  const idOf = (item: any) => String(item?.classId || item?.id || "");
  const departmentIdOf = (item: any) => String(item?.departmentId || item?.department || item?.departmentName || "");
  const streamIdOf = (item: any) => String(item?.streamId || item?.id || "");
  const sameOption = (left: unknown, right: unknown) => String(left || "").trim() === String(right || "").trim();
  const classesForDepartment = (departmentId: string) => classes.filter((cls) => !departmentId || sameOption(departmentIdOf(cls), departmentId));
  const streamsForClass = (classId: string) => classId ? streams.filter((stream) => sameOption(stream.classId, classId)) : [];
  const filteredClasses = classesForDepartment(selectedDepartment);
  const filteredStreams = streamsForClass(selectedClass);
  const selectedDepartmentRecord = departments.find((dept) => sameOption(dept.departmentId || dept.id, selectedDepartment));
  const selectedClassRecord = classes.find((cls) => sameOption(idOf(cls), selectedClass));
  const selectedStreamRecord = streams.find((stream) => sameOption(streamIdOf(stream), selectedStream));

  // 🔹 Add fee
  const handleAddFee = async () => {
    try {
      if (!name || !amount || !selectedDepartment)
        throw new Error("Enter a fee name, amount, and department.");
      if (selectedStream !== "none" && !selectedClass)
        throw new Error("Select a class before selecting a stream.");
      const schedule = paymentSchedule.map((item) => ({ ...item, percentage: Number(item.percentage) })).filter((item) => item.percentage > 0);
      if (!schedule.length || schedule.some((item) => item.percentage > 100)) throw new Error("Enter valid payment percentages between 1 and 100.");

      const streamValue = selectedStream === "none" ? undefined : selectedStream;

      await addFee(name, parseFloat(amount), {
        departmentId: selectedDepartment,
        departmentName: selectedDepartmentRecord?.name || "",
        classId: selectedClass || undefined,
        className: selectedClassRecord?.name || "",
        streamId: streamValue,
        streamName: selectedStreamRecord?.name || "",
        paymentSchedule: schedule,
      });
      setSuccess("✅ Fee added successfully!");
      setName("");
      setAmount("");
      setSelectedDepartment("");
      setSelectedClass("");
      setSelectedStream("none");
      setPaymentSchedule([{ window: "First week of reopening", percentage: "10" }, { window: "First month", percentage: "15" }, { window: "After midterm", percentage: "50" }, { window: "Before exams begin", percentage: "100" }]);

      const feeData = await fetchFees();
      setFees(feeData);
    } catch (err: any) {
      setError(err.message);
    }
  };

  // 🔹 Delete fee
  const handleDelete = async (feeId: string) => {
    if (!window.confirm("Delete this fee?")) return;
    try {
      await deleteFee(feeId);
      setFees((prev) => prev.filter((f) => f.feeId !== feeId));
      setSuccess("🗑️ Fee deleted successfully!");
    } catch (err: any) {
      setError("❌ Failed to delete fee.");
    }
  };

  // 🔹 Start edit
  const handleEdit = (fee: any) => {
    setEditFeeId(fee.feeId);
    setEditData({
      name: fee.name,
      amount: fee.amount,
      departmentId: fee.departmentId || "",
      classId: fee.classId,
      streamId: fee.streamId || "none",
        paymentSchedule: (fee.paymentSchedule || []).map((item: { window: string; percentage: number }) => ({ ...item, percentage: String(item.percentage) })),
    });
  };

  // 🔹 Save edit
  const handleUpdate = async () => {
    if (!editFeeId) return;
    try {
      await updateFee(editFeeId, {
        name: editData.name,
        amount: parseFloat(editData.amount),
        departmentId: editData.departmentId || null,
        departmentName: departments.find((dept) => sameOption(dept.departmentId || dept.id, editData.departmentId))?.name || "",
        classId: editData.classId || null,
        className: classes.find((cls) => sameOption(idOf(cls), editData.classId))?.name || "",
        streamId: editData.streamId === "none" ? null : editData.streamId,
        streamName: streams.find((stream) => sameOption(streamIdOf(stream), editData.streamId))?.name || "",
      });
      setSuccess("✅ Fee updated successfully!");
      setEditFeeId(null);
      const refreshed = await fetchFees();
      setFees(refreshed);
    } catch (err: any) {
      setError("❌ Failed to update fee.");
    }
  };

  return (
    <div className="manage-fees-page mx-auto max-w-7xl space-y-6">
      <div><p className="eyebrow">Finance operations</p><h1 className="mt-1 text-3xl font-black tracking-tight text-dark">Manage fees</h1><p className="mt-1 text-sm text-slate-500">Configure fee structures by department, class, and stream.</p></div>

      {error && <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>}

      {/* --- Add Fee Form --- */}
      <div className="manage-fees-form surface p-4">
        <h2 className="text-lg font-semibold mb-3">Add New Fee</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <input
            type="text"
            placeholder="Fee Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-w-0 w-full rounded border p-2"
          />
          <input
            type="number"
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="min-w-0 w-full rounded border p-2"
          />

          <select
            value={selectedDepartment}
            onChange={(e) => {
              setSelectedDepartment(e.target.value);
              setSelectedClass("");
              setSelectedStream("none");
            }}
            className="min-w-0 w-full rounded border p-2"
          >
            <option value="">Select Department</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.departmentId || dept.id}>
                {dept.name}
              </option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            disabled={!selectedDepartment}
            className="min-w-0 w-full rounded border p-2"
          >
            <option value="">Select Class</option>
            {filteredClasses.map((cls) => (
              <option key={idOf(cls)} value={idOf(cls)}>
                {cls.name}
              </option>
            ))}
          </select>

          <select
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
            disabled={!selectedClass}
            className="min-w-0 w-full rounded border p-2 sm:col-span-2 xl:col-span-1"
          >
            <option value="none">– (No Stream)</option>
            {filteredStreams.map((str) => (
              <option key={streamIdOf(str)} value={streamIdOf(str)}>
                {str.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3">
          <p className="text-sm font-bold text-slate-800">Parent payment schedule</p>
          <p className="mt-1 text-xs text-slate-600">Set the cumulative fee percentage expected by each payment milestone. Parents and students will see these notices in their portals.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {paymentSchedule.map((item, index) => <label key={item.window} className="text-xs font-semibold text-slate-700">{item.window}<div className="mt-1 flex items-center gap-2"><input type="number" min="1" max="100" value={item.percentage} onChange={(event) => setPaymentSchedule((current) => current.map((term, termIndex) => termIndex === index ? { ...term, percentage: event.target.value } : term))} className="w-full rounded border bg-white px-3 py-2 text-sm" /><span>% due</span></div></label>)}
          </div>
        </div>

        <button
          onClick={handleAddFee}
          className="mt-4 bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
        >
          Add Fee
        </button>
      </div>

      {/* --- Fees Table --- */}
      {loading ? (
        <p>Loading fees...</p>
      ) : (
        <div className="manage-fees-table overflow-x-auto rounded-xl border-2 bg-white shadow"><table className="w-full min-w-[760px]">
          <thead className="bg-slate-100 text-slate-700 text-sm uppercase">
            <tr>
              <th className="p-2 border">Fee ID</th>
              <th className="p-2 border">Name</th>
              <th className="p-2 border">Amount</th>
              <th className="p-2 border">Department</th>
              <th className="p-2 border">Class</th>
              <th className="p-2 border">Stream</th>
              <th className="p-2 border">Actions</th>
            </tr>
          </thead>
          <tbody>
            {fees.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-3 text-center text-slate-500">
                  No fees found.
                </td>
              </tr>
            ) : (
              fees.map((fee) => (
                <tr key={fee.feeId} className="text-sm border-b hover:bg-slate-50">
                  {editFeeId === fee.feeId ? (
                    <>
                      <td className="p-2 border text-slate-500">{fee.feeId}</td>
                      <td className="p-2 border">
                        <input
                          value={editData.name}
                          onChange={(e) =>
                            setEditData({ ...editData, name: e.target.value })
                          }
                          className="border p-1 rounded w-full"
                        />
                      </td>
                      <td className="p-2 border">
                        <input
                          type="number"
                          value={editData.amount}
                          onChange={(e) =>
                            setEditData({ ...editData, amount: e.target.value })
                          }
                          className="border p-1 rounded w-full"
                        />
                      </td>
                      <td className="p-2 border">
                        <select
                          value={editData.departmentId || ""}
                          onChange={(e) => setEditData({ ...editData, departmentId: e.target.value, classId: "", streamId: "none" })}
                          className="border p-1 rounded w-full"
                        >
                          <option value="">Select Department</option>
                          {departments.map((dept) => (
                            <option key={dept.id} value={dept.departmentId || dept.id}>{dept.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 border">
                        <select
                          value={editData.classId || ""}
                          onChange={(e) =>
                            setEditData({
                              ...editData,
                              classId: e.target.value,
                              streamId: "none",
                            })
                          }
                          className="border p-1 rounded w-full"
                        >
                          <option value="">All classes</option>
                          {classesForDepartment(editData.departmentId || "").map((cls) => (
                            <option key={idOf(cls)} value={idOf(cls)}>
                              {cls.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 border">
                        <select
                          value={editData.streamId}
                          onChange={(e) =>
                            setEditData({
                              ...editData,
                              streamId: e.target.value,
                            })
                          }
                          className="border p-1 rounded w-full"
                        >
                          <option value="none">– (No Stream)</option>
                          {streamsForClass(editData.classId || "").map((str) => (
                            <option key={streamIdOf(str)} value={streamIdOf(str)}>
                              {str.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2 border text-center">
                        <button
                          onClick={handleUpdate}
                          className="text-green-600 hover:text-green-800 mr-2"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditFeeId(null)}
                          className="text-slate-500 hover:text-slate-700"
                        >
                          Cancel
                        </button>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-2 border text-slate-500">{fee.feeId}</td>
                      <td className="p-2 border">{fee.name}</td>
                      <td className="p-2 border">{fee.amount}</td>
                      <td className="p-2 border">
                        {departments.find((dept) => sameOption(dept.departmentId || dept.id, fee.departmentId))?.name || fee.departmentName || "-"}
                      </td>
                      <td className="p-2 border">
                        {classes.find((cls) => cls.classId === fee.classId)?.name ||
                          classes.find((cls) => idOf(cls) === fee.classId)?.name || fee.className || "All classes"}
                      </td>
                      <td className="p-2 border">
                        {streams.find((s) => streamIdOf(s) === fee.streamId)?.name || fee.streamName || "–"}
                      </td>
                      <td className="p-2 border text-center">
                        <button
                          onClick={() => handleEdit(fee)}
                          className="text-blue-500 hover:text-blue-700 mr-3"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => handleDelete(fee.feeId)}
                          className="text-red-500 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </td>
                    </>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table></div>
      )}
    </div>
  );
};

export default FeesPage;
