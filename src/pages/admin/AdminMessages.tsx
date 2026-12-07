import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Send,
  Search,
  Plus,
  X,
  Megaphone,
  Check,
  CheckCheck,
  Loader2,
  ChevronLeft,
  MessageSquare,
  Users,
} from "lucide-react";
import toast from "react-hot-toast";

import type { AppDispatch, RootState } from "../../store/store";
import {
  type Message,
  type MessageAudience,
  sendMessage,
  fetchChatMessages,
  receiveMessage,
  resetChatMessages,
} from "../../store/slices/adminMessageSlice";
import {
  fetchUsers,
  addToActiveConversations,
  fetchActiveConversations,
} from "../../store/slices/adminUserSlice";
import { getSocket } from "../../services/socket";
import { api } from "../../api/axios";

// --- TYPES ---
interface User {
  _id: string;
  name: string;
  pj: string;
  role: "judge" | "dr" | "admin";
  cohort?: number;
}

interface BroadcastEntry {
  _id: string;
  name: string;
  isBroadcast: true;
}

interface SelectedChat {
  id: string;
  name: string;
  isBroadcast?: boolean;
}

// Payload interface to satisfy the Redux Thunk's strict typing
interface SendMessagePayload {
  text: string;
  receiver?: string;
  receivers?: string[];
  isBroadcast?: boolean;
  audience?: MessageAudience;
  targetRole?: "judge" | "dr";
}

const MAX_TEXT = 5000;

/** The last message of a conversation, for the list */
interface Preview {
  text: string | null;
  hasImage: boolean;
  fromMe?: boolean;
  createdAt: string;
  audience?: MessageAudience;
}

const previewText = (p: Preview) => (p.text ? p.text.replace(/\s+/g, " ").trim() : p.hasImage ? "Photo" : "");

const AUDIENCES: { value: MessageAudience; label: string; hint: string }[] = [
  { value: "ALL", label: "Everyone", hint: "Judges and deputy registrars" },
  { value: "JUDGES", label: "Judges", hint: "Judges only" },
  { value: "DR", label: "Deputy registrars", hint: "Deputy registrars only" },
];

const audienceName = (a?: MessageAudience) =>
  a === "JUDGES" ? "Judges" : a === "DR" ? "Deputy registrars" : "Everyone";

/** "PJ 1234", without doubling a PJ that is already written that way */
const pjText = (pj: string) => (/^pj/i.test(pj.trim()) ? pj.trim() : `PJ ${pj.trim()}`);

const roleName = (r: string) => (r === "dr" ? "Deputy registrar" : r === "judge" ? "Judge" : r);

const initials = (name: string) =>
  name
    .replace(/^(hon\.?|justice|mr\.?|mrs\.?|ms\.?|dr\.?)\s+/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
};

/** Today: the time. Yesterday: "Yesterday". Otherwise the date. */
const listTime = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const AdminMessages: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const scrollRef = useRef<HTMLDivElement>(null);

  // --- UI STATE ---
  const [selectedChat, setSelectedChat] = useState<SelectedChat | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [inputText, setInputText] = useState("");
  const [selectedCohort, setSelectedCohort] = useState<number | "all">("all");

  // --- MODAL & BROADCAST STATE ---
  const [isBroadcastModalOpen, setIsBroadcastModalOpen] = useState(false);
  const [recipientSearch, setRecipientSearch] = useState("");
  const [modalCohortFilter, setModalCohortFilter] = useState<number | "all">("all");
  const [modalRoleFilter, setModalRoleFilter] = useState<"all" | "judge" | "dr">("all");
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [isGlobalBroadcast, setIsGlobalBroadcast] = useState(true);
  const [broadcastAudience, setBroadcastAudience] = useState<MessageAudience>("ALL");
  // Who an announcement typed in the Announcements thread goes to
  const [threadAudience, setThreadAudience] = useState<MessageAudience>("ALL");

  // --- REDUX DATA ---
  const { chatMessages, sending } = useSelector(
    (state: RootState) => state.adminChat,
  );
  const {
    profile: admin,
    users: allUsers,
    activeConversationIds,
  } = useSelector(
    (state: RootState) =>
      state.users as {
        profile: User;
        users: User[];
        activeConversationIds: string[];
      },
  );

  // The last message of each conversation, and of the announcements
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const [lastAnnouncement, setLastAnnouncement] = useState<Preview | null>(null);

  const loadPreviews = useCallback(async () => {
    try {
      const { data } = await api.get("/chat/admin/conversations");
      const next: Record<string, Preview> = {};
      for (const c of data?.data?.conversations ?? []) next[c.userId] = c;
      setPreviews(next);
      setLastAnnouncement(data?.data?.broadcast ?? null);
    } catch {
      // the list still works without previews
    }
  }, []);

  useEffect(() => {
    dispatch(fetchUsers());
    dispatch(fetchActiveConversations());
    const t = setTimeout(() => void loadPreviews(), 0);
    return () => clearTimeout(t);
  }, [dispatch, loadPreviews]);

  const availableCohorts = useMemo(() => {
    const cohorts = allUsers
      .map((u) => u.cohort)
      .filter((c): c is number => c !== undefined);
    return Array.from(new Set(cohorts)).sort((a, b) => b - a);
  }, [allUsers]);

  const roleCounts = useMemo(
    () => ({
      judge: allUsers.filter((u) => u.role === "judge").length,
      dr: allUsers.filter((u) => u.role === "dr").length,
    }),
    [allUsers],
  );

  // --- SIDEBAR FILTERING ---
  const searching = searchQuery.trim() !== "";
  const people = useMemo<User[]>(() => {
    const q = searchQuery.toLowerCase();
    return allUsers.filter((user) => {
      if (user.role !== "judge" && user.role !== "dr") return false;
      const matchesSearch =
        user.name.toLowerCase().includes(q) || user.pj.toLowerCase().includes(q);
      const matchesCohort = selectedCohort === "all" || user.cohort === selectedCohort;
      if (searching) return matchesSearch && matchesCohort;
      return (activeConversationIds.includes(user._id) || Boolean(previews[user._id])) && matchesCohort;
    }).sort((a, b) => {
      // newest conversation first; people without a message yet go last
      const at = previews[a._id] ? new Date(previews[a._id]!.createdAt).getTime() : 0;
      const bt = previews[b._id] ? new Date(previews[b._id]!.createdAt).getTime() : 0;
      return bt - at;
    });
  }, [allUsers, searchQuery, searching, activeConversationIds, selectedCohort, previews]);

  const showAnnouncements = !searching && selectedCohort === "all";
  const announcements: BroadcastEntry = {
    _id: "broadcast_global",
    name: "Announcements",
    isBroadcast: true,
  };

  // --- MODAL RECIPIENT FILTERING ---
  const filteredRecipientOptions = useMemo(() => {
    const query = recipientSearch.toLowerCase().trim();
    return allUsers.filter((u) => {
      if (u.role !== "judge" && u.role !== "dr") return false;
      const matchesCohort = modalCohortFilter === "all" || u.cohort === modalCohortFilter;
      const matchesRole = modalRoleFilter === "all" || u.role === modalRoleFilter;
      const matchesSearch =
        !query || u.name.toLowerCase().includes(query) || u.pj.toLowerCase().includes(query);
      return matchesCohort && matchesRole && matchesSearch;
    });
  }, [allUsers, recipientSearch, modalCohortFilter, modalRoleFilter]);

  // --- CHAT LOGIC ---
  useEffect(() => {
    if (!selectedChat) return;
    dispatch(resetChatMessages());
    const fetchParams = selectedChat.isBroadcast
      ? { isBroadcast: true }
      : { receiverId: selectedChat.id };
    dispatch(fetchChatMessages(fetchParams));
    if (!selectedChat.isBroadcast)
      getSocket()?.emit("join_chat", selectedChat.id);
  }, [selectedChat, dispatch]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleNewMessage = (msg: Message) => {
      void loadPreviews();
      const sId = typeof msg.sender === "string" ? msg.sender : msg.sender?._id;
      const rId =
        typeof msg.receiver === "string" ? msg.receiver : msg.receiver?._id;

      const isRelevant =
        selectedChat?.id === sId ||
        selectedChat?.id === rId ||
        (selectedChat?.isBroadcast && msg.isBroadcast);

      if (isRelevant) {
        dispatch(receiveMessage(msg));
      }
    };

    socket.on("message:new", handleNewMessage);
    socket.on("message:broadcast", handleNewMessage);
    return () => {
      socket.off("message:new", handleNewMessage);
      socket.off("message:broadcast", handleNewMessage);
    };
  }, [selectedChat, dispatch, loadPreviews]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const confirmAnnouncement = (audience: MessageAudience) => {
    const count =
      audience === "JUDGES" ? roleCounts.judge : audience === "DR" ? roleCounts.dr : roleCounts.judge + roleCounts.dr;
    return window.confirm(`Send this announcement to ${audienceName(audience).toLowerCase()} (${count} people)? It cannot be taken back.`);
  };

  // --- SEND HANDLER ---
  const handleSendMessage = useCallback(
    async (e?: React.FormEvent) => {
      e?.preventDefault();
      if (!selectedChat?.id || !inputText.trim() || sending) return;
      if (selectedChat.isBroadcast && !confirmAnnouncement(threadAudience)) return;

      try {
        const recipient = allUsers.find((u) => u._id === selectedChat.id);

        const payload: SendMessagePayload = selectedChat.isBroadcast
          ? {
              text: inputText.trim(),
              isBroadcast: true,
              audience: threadAudience,
            }
          : {
              text: inputText.trim(),
              receiver: selectedChat.id,
              // Narrowing the role to exclude 'admin' as per the error
              targetRole:
                recipient?.role === "judge" || recipient?.role === "dr"
                  ? recipient.role
                  : undefined,
            };

        const result = await dispatch(sendMessage(payload)).unwrap();
        const socket = getSocket();
        const messages: Message[] = Array.isArray(result) ? result : [result];

        messages.forEach((m) =>
          socket?.emit(m.isBroadcast ? "message:broadcast" : "message:send", m),
        );

        if (!selectedChat.isBroadcast)
          dispatch(addToActiveConversations(selectedChat.id));
        setInputText("");
        void loadPreviews();
      } catch (err) {
        toast.error(typeof err === "string" ? err : "The message could not be sent.");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dispatch, selectedChat, inputText, allUsers, sending, threadAudience, roleCounts],
  );

  const closeModal = () => {
    setIsBroadcastModalOpen(false);
    setBroadcastMessage("");
    setSelectedRecipients([]);
    setRecipientSearch("");
  };

  const handleBroadcastSubmit = async () => {
    if (!isGlobalBroadcast && selectedRecipients.length === 0)
      return toast.error("Choose who the message is for.");
    if (!broadcastMessage.trim()) return toast.error("Write the message first.");
    if (isGlobalBroadcast && !confirmAnnouncement(broadcastAudience)) return;

    try {
      const sent: Message[] = [];
      if (isGlobalBroadcast) {
        const payload: SendMessagePayload = {
          text: broadcastMessage.trim(),
          isBroadcast: true,
          audience: broadcastAudience,
        };
        const result = await dispatch(sendMessage(payload)).unwrap();
        sent.push(...(Array.isArray(result) ? result : [result]));
        setSelectedChat({ id: "broadcast_global", name: "Announcements", isBroadcast: true });
      } else {
        // The server takes one role per send, so judges and deputy registrars go separately
        for (const role of ["judge", "dr"] as const) {
          const ids = selectedRecipients.filter((id) => allUsers.find((u) => u._id === id)?.role === role);
          if (!ids.length) continue;
          const result = await dispatch(
            sendMessage({ text: broadcastMessage.trim(), receivers: ids, targetRole: role }),
          ).unwrap();
          sent.push(...(Array.isArray(result) ? result : [result]));
        }
      }

      const socket = getSocket();
      sent.forEach((msg) => {
        socket?.emit(msg.isBroadcast ? "message:broadcast" : "message:send", msg);
        const tid = typeof msg.receiver === "string" ? msg.receiver : msg.receiver?._id;
        if (tid && !msg.isBroadcast) dispatch(addToActiveConversations(tid));
      });

      if (!isGlobalBroadcast) {
        const lastId = selectedRecipients[selectedRecipients.length - 1];
        const user = allUsers.find((u) => u._id === lastId);
        if (user) setSelectedChat({ id: user._id, name: user.name });
      }

      void loadPreviews();
      toast.success(
        isGlobalBroadcast
          ? "Announcement sent."
          : selectedRecipients.length === 1
            ? "Message sent."
            : `Message sent to ${selectedRecipients.length} people.`,
      );
      closeModal();
    } catch (err) {
      toast.error(typeof err === "string" ? err : "The message could not be sent.");
    }
  };

  const openModal = (announcement: boolean) => {
    setIsGlobalBroadcast(announcement);
    setIsBroadcastModalOpen(true);
  };

  const chosen = selectedChat ? allUsers.find((u) => u._id === selectedChat.id) : undefined;

  // Messages with a heading where the day changes
  const thread = useMemo(() => {
    const out: ({ kind: "day"; label: string; key: string } | { kind: "msg"; msg: Message; key: string })[] = [];
    let last = "";
    chatMessages.forEach((msg, i) => {
      const label = dayLabel(msg.createdAt);
      if (label !== last) {
        out.push({ kind: "day", label, key: `d-${msg._id ?? i}` });
        last = label;
      }
      out.push({ kind: "msg", msg, key: msg._id || String(i) });
    });
    return out;
  }, [chatMessages]);

  const row = (active: boolean) =>
    `group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${
      active ? "bg-[#1a3a32]/[0.07]" : "hover:bg-slate-50"
    }`;

  return (
    <div className="flex h-[calc(100vh-160px)] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white font-sans shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* LEFT: who you have written to */}
      <aside
        className={`${selectedChat ? "hidden md:flex" : "flex"} w-full shrink-0 flex-col border-r border-slate-100 md:w-80 lg:w-[22rem]`}
      >
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-[#1a3a32]">Messages</h2>
            <button
              onClick={() => openModal(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a3a32] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#122923]"
            >
              <Plus size={15} className="text-[#c2a336]" /> New message
            </button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
            <input
              type="text"
              placeholder="Find a judge or DR by name or PJ"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-sm outline-none ring-[#1a3a32]/20 placeholder:text-slate-400 focus:bg-white focus:ring-2"
            />
          </div>
          {availableCohorts.length > 0 && (
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {(["all", ...availableCohorts] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCohort(c)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    selectedCohort === c
                      ? "border-[#1a3a32] bg-[#1a3a32] text-white"
                      : "border-slate-200 bg-white text-slate-500 hover:border-slate-300"
                  }`}
                >
                  {c === "all" ? "All" : `Cohort ${c}`}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {showAnnouncements && (
            <button
              onClick={() => setSelectedChat({ id: announcements._id, name: announcements.name, isBroadcast: true })}
              className={row(selectedChat?.id === announcements._id)}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#c2a336]/20 text-[#8a6b2c]">
                <Megaphone size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-bold text-slate-800">Announcements</span>
                  {lastAnnouncement && <span className="shrink-0 text-[11px] text-slate-400">{listTime(lastAnnouncement.createdAt)}</span>}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {lastAnnouncement
                    ? `To ${audienceName(lastAnnouncement.audience).toLowerCase()}: ${previewText(lastAnnouncement)}`
                    : "To judges and deputy registrars"}
                </span>
              </span>
            </button>
          )}

          <p className="px-3 pb-1 pt-4 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {searching ? "Search results" : "Conversations"}
          </p>

          {people.map((item) => {
            const active = selectedChat?.id === item._id;
            return (
              <button
                key={item._id}
                onClick={() => setSelectedChat({ id: item._id, name: item.name })}
                className={row(active)}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                    active ? "bg-[#1a3a32] text-white" : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {initials(item.name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="truncate text-sm font-bold text-slate-800">{item.name}</span>
                    {!searching && previews[item._id] && (
                      <span className="shrink-0 text-[11px] text-slate-400">{listTime(previews[item._id]!.createdAt)}</span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {!searching && previews[item._id]
                      ? `${previews[item._id]!.fromMe ? "You: " : ""}${previewText(previews[item._id]!)}`
                      : `${item.pj ? `${pjText(item.pj)} · ` : ""}${roleName(item.role)}`}
                  </span>
                </span>
              </button>
            );
          })}

          {people.length === 0 && (
            <div className="px-4 py-10 text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                {searching ? <Search size={20} /> : <MessageSquare size={20} />}
              </span>
              <p className="text-sm font-semibold text-slate-600">
                {searching ? "No one matches that search" : "No conversations yet"}
              </p>
              {!searching && (
                <p className="mt-1 text-xs leading-relaxed text-slate-400">
                  Press New message to write to someone, or search for a judge above.
                </p>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT: the conversation */}
      <section className={`${selectedChat ? "flex" : "hidden md:flex"} min-w-0 flex-1 flex-col bg-[#f7f8f6]`}>
        {selectedChat ? (
          <>
            <header className="flex items-center gap-3 border-b border-slate-100 bg-white px-4 py-3">
              <button
                onClick={() => setSelectedChat(null)}
                aria-label="Back to conversations"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 md:hidden"
              >
                <ChevronLeft size={22} />
              </button>
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  selectedChat.isBroadcast ? "bg-[#c2a336]/20 text-[#8a6b2c]" : "bg-[#1a3a32] text-sm font-bold text-white"
                }`}
              >
                {selectedChat.isBroadcast ? <Megaphone size={18} /> : initials(selectedChat.name)}
              </span>
              <div className="min-w-0">
                <h3 className="truncate font-serif text-lg font-bold leading-tight text-[#1a3a32]">{selectedChat.name}</h3>
                <p className="truncate text-xs text-slate-500">
                  {selectedChat.isBroadcast
                    ? "Every announcement you send, newest at the bottom"
                    : `${chosen?.pj ? `${pjText(chosen.pj)} · ` : ""}${chosen ? roleName(chosen.role) : ""}`}
                </p>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-5 md:px-8">
              {thread.map((item) => {
                if (item.kind === "day") {
                  return (
                    <div key={item.key} className="my-4 flex justify-center">
                      <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-sm ring-1 ring-slate-200/70">
                        {item.label}
                      </span>
                    </div>
                  );
                }
                const msg = item.msg;
                const senderId = typeof msg.sender === "string" ? msg.sender : msg.sender?._id;
                // Only the Registry writes here, so anything an admin sent is ours even before the profile has loaded
                const isFromMe = msg.senderType === "admin" || senderId === admin?._id;
                const readCount = Math.max((msg.readBy?.length ?? 0) - 1, 0);
                const readByThem = !msg.isBroadcast && selectedChat.id && msg.readBy?.includes(selectedChat.id);
                return (
                  <div key={item.key} className={`mb-3 flex ${isFromMe ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-sm md:max-w-[70%] ${
                        isFromMe
                          ? "rounded-br-md bg-[#1a3a32] text-white"
                          : "rounded-bl-md border border-slate-200/70 bg-white text-slate-800"
                      }`}
                    >
                      {msg.isBroadcast && (
                        <p className={`mb-1 text-[11px] font-bold uppercase tracking-wide ${isFromMe ? "text-[#e0c765]" : "text-[#8a6b2c]"}`}>
                          To {audienceName(msg.audience).toLowerCase()}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{msg.text}</p>
                      <div className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] ${isFromMe ? "text-white/60" : "text-slate-400"}`}>
                        {msg.isBroadcast && isFromMe && (
                          <span title="People who have opened it" className="flex items-center gap-1">
                            <Users size={11} /> {readCount} read
                          </span>
                        )}
                        <span>{timeOf(msg.createdAt)}</span>
                        {isFromMe && !msg.isBroadcast && (
                          <span title={readByThem ? "Read" : "Sent, not read yet"} className="flex items-center gap-0.5">
                            {readByThem ? <CheckCheck size={14} className="text-[#e0c765]" /> : <Check size={14} />}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {chatMessages.length === 0 && (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white text-slate-300 shadow-sm ring-1 ring-slate-200/70">
                    <MessageSquare size={24} />
                  </span>
                  <p className="text-sm font-semibold text-slate-600">Nothing sent yet</p>
                  <p className="mt-1 text-xs text-slate-400">Write the first message below.</p>
                </div>
              )}
              <div ref={scrollRef} />
            </div>

            <form onSubmit={handleSendMessage} className="border-t border-slate-100 bg-white p-3 md:p-4">
              {selectedChat.isBroadcast && (
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-slate-500">Send to</span>
                  {AUDIENCES.map((a) => (
                    <button
                      type="button"
                      key={a.value}
                      onClick={() => setThreadAudience(a.value)}
                      className={`rounded-full border px-3 py-1 font-semibold transition ${
                        threadAudience === a.value
                          ? "border-[#c2a336] bg-[#c2a336]/20 text-[#6f5620]"
                          : "border-slate-200 text-slate-500 hover:border-slate-300"
                      }`}
                    >
                      {a.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-3">
                <textarea
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  rows={1}
                  maxLength={MAX_TEXT}
                  placeholder={selectedChat.isBroadcast ? "Write an announcement" : `Write to ${selectedChat.name}`}
                  className="max-h-40 min-h-[46px] flex-1 resize-y rounded-xl bg-slate-100 px-4 py-3 text-sm outline-none ring-[#1a3a32]/20 placeholder:text-slate-400 focus:bg-white focus:ring-2"
                />
                <button
                  type="submit"
                  disabled={sending || !inputText.trim()}
                  aria-label="Send"
                  className="flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-xl bg-[#1a3a32] text-white transition hover:bg-[#122923] disabled:opacity-40"
                >
                  {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-400">Enter to send · Shift+Enter for a new line</p>
            </form>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <span className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#1a3a32] shadow-sm ring-1 ring-slate-200/70">
              <MessageSquare size={28} />
            </span>
            <h3 className="font-serif text-xl font-bold text-[#1a3a32]">Registry messages</h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Pick a conversation on the left, or write something new. Judges and deputy registrars read what you send, and cannot reply here.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => openModal(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a32] px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#122923]"
              >
                <Plus size={16} className="text-[#c2a336]" /> Message people
              </button>
              <button
                onClick={() => openModal(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-[#1a3a32] hover:bg-slate-50"
              >
                <Megaphone size={16} className="text-[#c2a336]" /> Send an announcement
              </button>
            </div>
          </div>
        )}
      </section>

      {/* NEW MESSAGE */}
      {isBroadcastModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="font-serif text-xl font-bold text-[#1a3a32]">New message</h2>
              <button onClick={closeModal} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
                <X size={22} />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-6">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                {([
                  [false, "Message people", "Choose who gets it"],
                  [true, "Announcement", "To a whole group"],
                ] as const).map(([flag, title, sub]) => (
                  <button
                    key={title}
                    onClick={() => {
                      setIsGlobalBroadcast(flag);
                      setSelectedRecipients([]);
                    }}
                    className={`rounded-lg px-3 py-2.5 text-left transition ${
                      isGlobalBroadcast === flag ? "bg-white shadow-sm" : "hover:bg-white/60"
                    }`}
                  >
                    <span className="block text-sm font-bold text-[#1a3a32]">{title}</span>
                    <span className="block text-xs text-slate-500">{sub}</span>
                  </button>
                ))}
              </div>

              {isGlobalBroadcast ? (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Send to</p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {AUDIENCES.map((a) => {
                      const on = broadcastAudience === a.value;
                      const count =
                        a.value === "JUDGES" ? roleCounts.judge : a.value === "DR" ? roleCounts.dr : roleCounts.judge + roleCounts.dr;
                      return (
                        <button
                          key={a.value}
                          onClick={() => setBroadcastAudience(a.value)}
                          className={`rounded-xl border-2 p-3 text-left transition ${
                            on ? "border-[#c2a336] bg-[#c2a336]/10" : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <span className="block text-sm font-bold text-[#1a3a32]">{a.label}</span>
                          <span className="block text-xs text-slate-500">{count} people</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[180px] flex-1">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                      <input
                        type="text"
                        placeholder="Search by name or PJ"
                        value={recipientSearch}
                        onChange={(e) => setRecipientSearch(e.target.value)}
                        className="w-full rounded-xl bg-slate-100 py-2.5 pl-9 pr-3 text-sm outline-none ring-[#1a3a32]/20 focus:bg-white focus:ring-2"
                      />
                    </div>
                    <select
                      value={modalRoleFilter}
                      onChange={(e) => setModalRoleFilter(e.target.value as "all" | "judge" | "dr")}
                      className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-[#1a3a32] outline-none"
                    >
                      <option value="all">Judges and DRs</option>
                      <option value="judge">Judges</option>
                      <option value="dr">Deputy registrars</option>
                    </select>
                    {availableCohorts.length > 0 && (
                      <select
                        value={modalCohortFilter}
                        onChange={(e) => setModalCohortFilter(e.target.value === "all" ? "all" : Number(e.target.value))}
                        className="rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-semibold text-[#1a3a32] outline-none"
                      >
                        <option value="all">All cohorts</option>
                        {availableCohorts.map((c) => (
                          <option key={c} value={c}>
                            Cohort {c}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600">
                      {selectedRecipients.length ? `${selectedRecipients.length} chosen` : "No one chosen yet"}
                    </span>
                    <span className="flex gap-3 font-semibold text-[#1a3a32]">
                      <button
                        onClick={() =>
                          setSelectedRecipients((prev) => [...new Set([...prev, ...filteredRecipientOptions.map((u) => u._id)])])
                        }
                        disabled={!filteredRecipientOptions.length}
                        className="hover:underline disabled:opacity-40"
                      >
                        Choose all shown ({filteredRecipientOptions.length})
                      </button>
                      {selectedRecipients.length > 0 && (
                        <button onClick={() => setSelectedRecipients([])} className="text-slate-500 hover:underline">
                          Clear
                        </button>
                      )}
                    </span>
                  </div>

                  <div className="custom-scrollbar grid max-h-56 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                    {filteredRecipientOptions.map((u) => {
                      const on = selectedRecipients.includes(u._id);
                      return (
                        <button
                          key={u._id}
                          onClick={() =>
                            setSelectedRecipients((prev) => (on ? prev.filter((x) => x !== u._id) : [...prev, u._id]))
                          }
                          className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-left transition ${
                            on ? "border-[#1a3a32] bg-[#1a3a32] text-white" : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-bold">{u.name}</span>
                            <span className={`block truncate text-xs ${on ? "text-white/70" : "text-slate-500"}`}>
                              {u.pj ? `${pjText(u.pj)} · ` : ""}
                              {roleName(u.role)}
                            </span>
                          </span>
                          {on && <Check size={16} className="shrink-0 text-[#e0c765]" />}
                        </button>
                      );
                    })}
                    {filteredRecipientOptions.length === 0 && (
                      <p className="col-span-full py-6 text-center text-sm text-slate-400">No one matches.</p>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="new-message-text" className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-500">
                  Message
                  <span className="font-medium normal-case tracking-normal text-slate-400">
                    {broadcastMessage.length}/{MAX_TEXT}
                  </span>
                </label>
                <textarea
                  id="new-message-text"
                  value={broadcastMessage}
                  maxLength={MAX_TEXT}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  placeholder="Write the message"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none transition focus:border-[#1a3a32]/40 focus:bg-white focus:ring-2 focus:ring-[#1a3a32]/10"
                  rows={5}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 px-6 py-4">
              <p className="text-xs text-slate-500">
                {isGlobalBroadcast
                  ? `Goes to ${audienceName(broadcastAudience).toLowerCase()}. It cannot be taken back.`
                  : "Each person gets it as a private message."}
              </p>
              <div className="flex shrink-0 items-center gap-3">
                <button onClick={closeModal} className="px-3 text-sm font-semibold text-slate-500 hover:text-slate-700">
                  Cancel
                </button>
                <button
                  onClick={handleBroadcastSubmit}
                  disabled={sending || !broadcastMessage.trim() || (!isGlobalBroadcast && selectedRecipients.length === 0)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1a3a32] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#122923] disabled:opacity-40"
                >
                  {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                  {isGlobalBroadcast
                    ? "Send announcement"
                    : selectedRecipients.length > 1
                      ? `Send to ${selectedRecipients.length} people`
                      : "Send"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMessages;
