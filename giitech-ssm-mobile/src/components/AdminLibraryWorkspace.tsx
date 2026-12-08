/* Library data is hydrated from Firebase when this workspace mounts or refreshes. */
/* eslint-disable react-hooks/set-state-in-effect */
import { useCallback, useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AdminPageShell } from "./AdminPageShell";
import { StudentDataState } from "./StudentDataState";
import {
  addLibraryBook,
  fetchLibraryBooks,
  fetchLibraryLoans,
  issueLibraryBook,
  returnLibraryBook,
  type LibraryBook,
  type LibraryLoan,
} from "../services/libraryService";

const categories = [
  "Fiction",
  "Non-fiction",
  "Reference",
  "Textbook",
  "Biography",
  "Science",
  "Mathematics",
  "Other",
];
const input =
  "mt-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-base text-slate-900";
type Loan = LibraryLoan & { borrowerId: string; bookId: string };

export default function AdminLibraryWorkspace() {
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [section, setSection] = useState<
    "add" | "issue" | "catalogue" | "activity"
  >("catalogue");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    title: "",
    bookNumber: "",
    author: "",
    category: "",
    totalCopies: "1",
  });
  const [selectedBook, setSelectedBook] = useState("");
  const [borrowerId, setBorrowerId] = useState("");
  const [borrowerName, setBorrowerName] = useState("");
  const [dueDate, setDueDate] = useState("");
  const load = useCallback(async () => {
    setError("");
    try {
      const [nextBooks, nextLoans] = await Promise.all([
        fetchLibraryBooks(),
        fetchLibraryLoans(),
      ]);
      setBooks(nextBooks);
      setLoans(nextLoans);
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to load the library.",
      );
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const addBook = async () => {
    try {
      await addLibraryBook({ ...form, totalCopies: Number(form.totalCopies) });
      setForm({
        title: "",
        bookNumber: "",
        author: "",
        category: "",
        totalCopies: "1",
      });
      setMessage("Book added to the catalogue.");
      await load();
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to add this book.",
      );
    }
  };
  const issue = async () => {
    const book = books.find((item) => item.id === selectedBook);
    if (!book || !borrowerId.trim() || !borrowerName.trim() || !dueDate)
      return setError(
        "Select a book and complete borrower and due-date fields.",
      );
    try {
      await issueLibraryBook(
        book,
        borrowerId.trim(),
        borrowerName.trim(),
        dueDate,
      );
      setSelectedBook("");
      setBorrowerId("");
      setBorrowerName("");
      setDueDate("");
      setMessage("Book issued successfully.");
      await load();
    } catch (value) {
      setError(
        value instanceof Error ? value.message : "Unable to issue this book.",
      );
    }
  };
  return (
    <AdminPageShell
      title="School library"
      subtitle="Manage books, borrowing, returns, and due dates."
    >
      <StudentDataState
        error={error}
        loading={false}
        offline={false}
        onRefresh={load}
      />
      {!!message && (
        <Text className="mt-4 rounded-2xl bg-emerald-50 p-4 font-semibold text-emerald-700">
          {message}
        </Text>
      )}
      <View className="mt-5 flex-row flex-wrap gap-2">
        {(
          [
            ["add", "+ Add books"],
            ["issue", "Issue a book"],
            ["catalogue", "Book catalogue"],
            ["activity", "Borrowing activity"],
          ] as const
        ).map(([key, label]) => (
          <Pressable
            key={key}
            onPress={() => setSection(key)}
            className={`rounded-xl px-4 py-3 ${section === key ? "bg-primary" : "bg-slate-200"}`}
          >
            <Text
              className={`text-xs font-bold ${section === key ? "text-white" : "text-slate-700"}`}
            >
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {section === "add" && (
        <View className="mt-5 rounded-3xl border-[3px] border-blue-600 bg-white p-5">
          <Text className="text-lg font-extrabold text-slate-900">
            Add library book
          </Text>
          <TextInput
            className={input}
            placeholder="Book title"
            value={form.title}
            onChangeText={(value) => setForm({ ...form, title: value })}
          />
          <TextInput
            className={input}
            placeholder="Book number"
            value={form.bookNumber}
            onChangeText={(value) => setForm({ ...form, bookNumber: value })}
          />
          <TextInput
            className={input}
            placeholder="Author"
            value={form.author}
            onChangeText={(value) => setForm({ ...form, author: value })}
          />
          <Text className="mt-3 text-xs font-bold uppercase tracking-widest text-slate-500">
            Category
          </Text>
          <View className="mt-2 flex-row flex-wrap gap-2">
            {categories.map((category) => (
              <Pressable
                key={category}
                onPress={() => setForm({ ...form, category })}
                className={`rounded-full px-3 py-2 ${form.category === category ? "bg-primary" : "bg-slate-100"}`}
              >
                <Text
                  className={`text-xs font-bold ${form.category === category ? "text-white" : "text-slate-700"}`}
                >
                  {category}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            className={input}
            keyboardType="number-pad"
            placeholder="Total copies"
            value={form.totalCopies}
            onChangeText={(value) => setForm({ ...form, totalCopies: value })}
          />
          <Pressable
            onPress={() => void addBook()}
            className="mt-4 rounded-2xl bg-primary p-4"
          >
            <Text className="text-center font-extrabold text-white">
              Add book
            </Text>
          </Pressable>
        </View>
      )}
      {section === "issue" && (
        <View className="mt-5 rounded-3xl border-[3px] border-emerald-600 bg-white p-5">
          <Text className="text-lg font-extrabold text-slate-900">
            Issue a book
          </Text>
          <View className="mt-4 flex-row flex-wrap gap-2">
            {books
              .filter((book) => book.availableCopies > 0)
              .map((book) => (
                <Pressable
                  key={book.id}
                  onPress={() => setSelectedBook(book.id)}
                  className={`rounded-xl p-3 ${selectedBook === book.id ? "bg-primary" : "bg-slate-100"}`}
                >
                  <Text className="text-xs font-bold">{book.title}</Text>
                </Pressable>
              ))}
          </View>
          <TextInput
            className={input}
            placeholder="Borrower name"
            value={borrowerName}
            onChangeText={setBorrowerName}
          />
          <TextInput
            className={input}
            placeholder="Borrower ID"
            value={borrowerId}
            onChangeText={setBorrowerId}
          />
          <TextInput
            className={input}
            placeholder="Due date YYYY-MM-DD"
            value={dueDate}
            onChangeText={setDueDate}
          />
          <Pressable
            onPress={() => void issue()}
            className="mt-4 rounded-2xl bg-primary p-4"
          >
            <Text className="text-center font-extrabold text-white">
              Record borrowing
            </Text>
          </Pressable>
        </View>
      )}
      {section === "catalogue" && (
        <View className="mt-5 gap-3">
          {books.map((book) => (
            <View
              key={book.id}
              className="rounded-3xl border-[3px] border-blue-600 bg-white p-5"
            >
              <Text className="font-extrabold text-slate-900">
                {book.title}
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                {book.bookNumber} · {book.author} ·{" "}
                {book.category || "Uncategorised"}
              </Text>
              <Text className="mt-2 text-xs font-bold text-emerald-700">
                {book.availableCopies} of {book.totalCopies} available
              </Text>
            </View>
          ))}
        </View>
      )}
      {section === "activity" && (
        <View className="mt-5 gap-3">
          {loans.map((loan) => (
            <View
              key={loan.id}
              className="rounded-3xl border-[3px] border-violet-600 bg-white p-5"
            >
              <Text className="font-extrabold text-slate-900">
                {loan.bookTitle}
              </Text>
              <Text className="mt-1 text-sm text-slate-500">
                {loan.borrowerName} · due {loan.dueDate}
              </Text>
              <View className="mt-3 flex-row items-center justify-between">
                <Text className="text-xs font-bold uppercase text-slate-500">
                  {loan.status}
                </Text>
                {loan.status !== "returned" && (
                  <Pressable
                    onPress={() => void returnLibraryBook(loan).then(load)}
                    className="rounded-xl bg-slate-900 px-3 py-2"
                  >
                    <Text className="text-xs font-bold text-white">Return</Text>
                  </Pressable>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </AdminPageShell>
  );
}
