// src/pages/Teacher/TeacherMessagesPage.tsx
import { useEffect, useState } from "react";
import {
  collection,
  addDoc,
  getDocs,
  query,
  where,
  orderBy,
  onSnapshot,
} from "firebase/firestore";
import { db, auth } from "../../firebaseConfig";
import { Send, Mail } from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { TENANT_ID } from "../../config/tenant";

/* 🔹 Message Type */
interface ChatMessage {
  id: string;
  text: string;
  sender: string;
  participants: string[];
  timestamp: any;
  read?: boolean;
  readBy?: string[];
}

interface MessageContact { email: string; displayName: string; role: string; }

/* 🔹 Reusable Local UI */
const Button = ({ onClick, children, variant = "primary", disabled }: any) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
      variant === "outline"
        ? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
        : "bg-primary text-white hover:bg-primary-dark disabled:opacity-50"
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

export default function TeacherMessagesPage() {
  const { role } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatList, setChatList] = useState<any[]>([]);
  const [selectedChat, setSelectedChat] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<MessageContact[]>([]);
  const [newRecipient, setNewRecipient] = useState("");

  const currentUser = auth.currentUser;

  useEffect(() => {
    if (!currentUser) return;
    const allowedRoles = role === "staff" ? ["admin", "superadmin"] : role === "admin" || role === "superadmin" ? ["staff", "teacher", "parent", "student"] : ["parent", "admin"];
    void getDocs(query(collection(db, "users"), where("tenantId", "==", TENANT_ID))).then((snapshot) => {
      setContacts(snapshot.docs.map((item) => item.data() as Record<string, unknown>).filter((item) => typeof item.email === "string" && item.email !== currentUser.email && allowedRoles.includes(String(item.role))).map((item) => ({ email: String(item.email), displayName: String(item.displayName || item.email), role: String(item.role) })));
    }).catch(() => setContacts([]));
  }, [currentUser, role]);

  /* 🔹 Live listener for all messages involving the teacher */
  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "messages"),
      where("participants", "array-contains", currentUser.email),
      orderBy("timestamp", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data: ChatMessage[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as ChatMessage[];

      // Group by parent email
      const grouped: Record<string, ChatMessage[]> = {};
      data.forEach((msg) => {
        const other = msg.participants.find((p) => p !== currentUser.email);
        if (!other) return;
        if (!grouped[other]) grouped[other] = [];
        grouped[other].push(msg);
      });

      const chats = Object.entries(grouped).map(([parentEmail, msgs]) => {
        const sorted = msgs.sort(
          (a, b) => b.timestamp.seconds - a.timestamp.seconds
        );
        const unread = sorted.filter(
          (m) => m.sender !== currentUser.email && !m.readBy?.includes(currentUser.email || "") && m.read !== true
        ).length;
        return {
          parentEmail,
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

  /* 🔹 Select chat to view messages */
  const handleSelectChat = (parentEmail: string) => {
    setSelectedChat(parentEmail);
    const chat = chatList.find((c) => c.parentEmail === parentEmail);
    if (chat) setMessages(chat.messages);
  };

  const startConversation = () => {
    if (!newRecipient) return;
    setSelectedChat(newRecipient);
    setMessages([]);
    setNewRecipient("");
  };

  /* 🔹 Send message to selected parent */
  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedChat || !currentUser) return;
    setSending(true);
    try {
      await addDoc(collection(db, "messages"), {
        sender: currentUser.email,
        participants: [currentUser.email, selectedChat],
        text: newMessage.trim(),
        timestamp: new Date(),
        role: "teacher",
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
      {/* 🔹 Left: Chat List */}
      <Card className="teacher-inbox-card w-full rounded-xl border-[3px] border-amber-600 bg-white shadow-none lg:w-1/3">
        <CardContent>
          <div><p className="eyebrow">{role === "admin" || role === "superadmin" ? "Administration portal" : role === "staff" ? "Operations portal" : "Teaching portal"}</p><h1 className="mt-1 flex items-center gap-2 text-2xl font-black text-dark">
            <Mail className="text-primary" />
            Inbox
          </h1><p className="mb-4 mt-1 text-sm text-slate-500">{role === "admin" || role === "superadmin" ? "Communicate directly with staff, teachers, parents, and school teams." : role === "staff" ? "Communicate directly with administrators and school teams." : "Communicate directly with parents and guardians."}</p></div>
          {contacts.length > 0 && <div className="mb-4 flex gap-2"><select value={newRecipient} onChange={(event) => setNewRecipient(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="">Start a new conversation</option>{contacts.map((contact) => <option key={contact.email} value={contact.email}>{contact.displayName} · {contact.role}</option>)}</select><button type="button" disabled={!newRecipient} onClick={startConversation} className="rounded-lg bg-primary px-3 py-2 text-sm font-bold text-white disabled:opacity-50">Open</button></div>}
          {loading ? (
            <p className="text-slate-500 text-sm">Loading chats...</p>
          ) : chatList.length === 0 ? (
            <p className="teacher-inbox-empty rounded-xl border-[3px] border-amber-600 bg-amber-50 p-6 text-center text-sm font-bold text-amber-900">No messages yet.</p>
          ) : (
            <div className="space-y-2 max-h-[70vh] overflow-y-auto">
              {chatList.map((chat) => (
                <div
                  key={chat.parentEmail}
                  onClick={() => handleSelectChat(chat.parentEmail)}
                  className={`p-3 rounded-lg cursor-pointer border ${
                    selectedChat === chat.parentEmail
                      ? "border-primary bg-primary text-white"
                      : "border-emerald-600 bg-white hover:bg-emerald-50"
                  } transition`}
                >
                  <div className="flex justify-between items-center">
                    <h3 className={`font-semibold ${selectedChat === chat.parentEmail ? "text-white" : "text-slate-800"}`}>
                      {chat.parentEmail}
                    </h3>
                    {chat.unreadCount > 0 && (
                      <span className="animate-pulse bg-red-500 text-white text-xs px-2 py-1 rounded-full">
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                  <p className={`truncate text-sm ${selectedChat === chat.parentEmail ? "text-blue-100" : "text-slate-600"}`}>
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
      <Card className="teacher-chat-card min-w-0 flex-1 rounded-xl border-[3px] border-violet-600 bg-white shadow-none">
        <CardContent>
          {selectedChat ? (
            <>
              <h2 className="mb-4 text-lg font-black text-dark">
                Chat with {selectedChat}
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
                        {msg.timestamp
                          ? new Date(
                              msg.timestamp.seconds * 1000
                            ).toLocaleString()
                          : "—"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* 🔹 Message Input */}
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="flex-1 p-3 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <Button onClick={handleSendMessage} disabled={sending}>
                  <Send className="w-4 h-4" />
                  {sending ? "Sending..." : "Send"}
                </Button>
              </div>
            </>
          ) : (
            <p className="teacher-chat-empty rounded-xl border-[3px] border-violet-600 bg-violet-50 py-20 text-center text-sm font-bold text-violet-900">
              Select a chat from the inbox to start messaging.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
