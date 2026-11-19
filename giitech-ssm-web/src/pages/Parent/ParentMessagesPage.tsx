import { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { db, auth } from "../../firebaseConfig";
import { Send, Mail } from "lucide-react";

/* 🔹 Message Type */
type Message = {
  id?: string;
  sender: string;
  participants: string[];
  text: string;
  timestamp?: { seconds: number; nanoseconds: number };
  role?: string;
  read?: boolean;
  readBy?: string[];
};

/* 🔹 Local reusable UI components */
const Button = ({
  onClick,
  children,
  variant = "primary",
  disabled = false,
}: any) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
      disabled
        ? "cursor-not-allowed bg-slate-400 text-white"
        : variant === "outline"
        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
        : "bg-primary text-white hover:bg-primary-dark"
    }`}
  >
    {children}
  </button>
);

const Card = ({ children, className = "" }: any) => (
  <div className={`surface ${className}`}>
    {children}
  </div>
);

const CardContent = ({ children }: any) => <div className="p-5">{children}</div>;

export default function ParentMessagesPage() {
  const [chatList, setChatList] = useState<any[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedTeacher, setSelectedTeacher] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);

  const currentUser = auth.currentUser;

  /* 🔹 Fetch and group chats by teacher */
  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "messages"),
      where("participants", "array-contains", currentUser.email),
      orderBy("timestamp", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...(doc.data() as Message) })
      );

      const grouped: Record<string, Message[]> = {};

      data.forEach((msg) => {
        const other = msg.participants.find(
          (p: string) => p !== currentUser.email
        );
        if (!other) return;
        if (!grouped[other]) grouped[other] = [];
        grouped[other].push(msg);
      });

      const chats = Object.entries(grouped).map(([teacherEmail, msgs]) => {
        const sorted = msgs.sort(
          (a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0)
        );
        const unread = sorted.filter(
          (m) => m.sender !== currentUser.email && !m.readBy?.includes(currentUser.email || "") && m.read !== true
        ).length;

        return {
          teacherEmail,
          lastMessage: sorted[0],
          unreadCount: unread,
          messages: sorted.reverse(),
        };
      });

      setChatList(chats);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [currentUser]);

  /* 🔹 Select a teacher chat */
  const handleSelectChat = (teacherEmail: string) => {
    setSelectedTeacher(teacherEmail);
    const chat = chatList.find((c) => c.teacherEmail === teacherEmail);
    if (chat) setMessages(chat.messages);
  };

  /* 🔹 Send a message */
  const handleSendMessage = async () => {
    if (!newMessage.trim() || !currentUser || !selectedTeacher) return;

    setSending(true);
    try {
      await addDoc(collection(db, "messages"), {
        sender: currentUser.email,
        participants: [currentUser.email, selectedTeacher],
        text: newMessage.trim(),
        timestamp: serverTimestamp(),
        role: "parent",
        read: false,
      });
      setNewMessage("");
    } catch (err) {
      console.error("Error sending message:", err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 lg:flex-row">
      {/* 🔹 Left: Inbox List */}
      <Card className="parent-inbox-card w-full lg:w-1/3">
        <CardContent>
          <div><p className="eyebrow">Family portal</p><h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-dark">
            <Mail className="text-primary" />
            Teacher Chats
          </h1><p className="mt-1 mb-4 text-sm text-slate-500">Communicate directly with your children’s teachers.</p></div>
          {loading ? (
            <p className="text-slate-500 text-sm">Loading chats...</p>
          ) : chatList.length === 0 ? (
            <p className="parent-inbox-empty text-slate-500 text-sm">No messages yet.</p>
          ) : (
            <div className="space-y-2 max-h-[70vh] overflow-y-auto">
              {chatList.map((chat) => (
                <div
                  key={chat.teacherEmail}
                  onClick={() => handleSelectChat(chat.teacherEmail)}
                  className={`p-3 rounded-lg cursor-pointer border ${
                      selectedTeacher === chat.teacherEmail
                      ? "border-primary bg-primary text-white"
                      : "bg-white hover:bg-slate-50"
                  } transition`}
                >
                  <div className="flex justify-between items-center">
                    <h3 className={`font-semibold ${selectedTeacher === chat.teacherEmail ? "text-white" : "text-slate-800"}`}>
                      {chat.teacherEmail}
                    </h3>
                    {chat.unreadCount > 0 && (
                      <span className="animate-pulse bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className={`truncate text-sm ${selectedTeacher === chat.teacherEmail ? "text-blue-100" : "text-slate-600"}`}>
                    {chat.lastMessage?.text || "No messages yet"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {chat.lastMessage?.timestamp
                      ? new Date(
                          chat.lastMessage.timestamp.seconds * 1000
                        ).toLocaleString()
                      : ""}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 🔹 Right: Chat Window */}
      <Card className="parent-chat-card min-w-0 flex-1">
        <CardContent>
          {selectedTeacher ? (
            <>
              <h2 className="mb-4 text-lg font-black text-dark">
                Chat with {selectedTeacher}
              </h2>

              <div className="mb-4 max-h-[60vh] space-y-3 overflow-y-auto rounded-lg bg-slate-50 p-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.sender === currentUser?.email
                        ? "justify-end"
                        : "justify-start"
                    }`}
                  >
                    <div
                      className={`p-3 rounded-lg max-w-[70%] text-sm ${
                        msg.sender === currentUser?.email
                          ? "bg-primary text-white"
                          : "bg-slate-200 text-slate-800"
                      }`}
                    >
                      <p>{msg.text}</p>
                      <p className="text-xs opacity-70 mt-1 text-right">
                        {msg.timestamp?.seconds
                          ? new Date(
                              msg.timestamp.seconds * 1000
                            ).toLocaleString()
                          : "—"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Message Input */}
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="parent-message-input flex-1 p-3 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Button onClick={handleSendMessage} disabled={sending}>
                  <Send className="w-4 h-4" />
                  {sending ? "Sending..." : "Send"}
                </Button>
              </div>
            </>
          ) : (
            <p className="parent-chat-empty text-slate-500 text-center py-20">
              Select a chat from the inbox to start messaging.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
