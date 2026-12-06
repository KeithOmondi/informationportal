// What the Registry has sent: announcements to everyone in the audience, and messages written to this person.
// It is read only. Opening a tab marks what is in it as read.
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import {
  fetchUserGroups,
  fetchUserMessages,
  markThreadAsRead,
  resetChatMessages,
} from "../../store/slices/userChatSlice";
import { Megaphone, X, Loader2, Mail, Scale } from "lucide-react";

type ChatTab = "broadcast" | "private";

const TABS: { id: ChatTab; label: string; channel: string; empty: string; emptyHint: string }[] = [
  {
    id: "broadcast",
    label: "Announcements",
    channel: "global_broadcast",
    empty: "No announcements yet",
    emptyHint: "Circulars from the Registry for all judges will appear here.",
  },
  {
    id: "private",
    label: "For you",
    channel: "admin_private",
    empty: "Nothing sent to you yet",
    emptyHint: "Messages the Registry writes to you personally will appear here.",
  },
];

interface JudgeMessageProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return "Today";
  if (sameDay(d, yesterday)) return "Yesterday";
  return d.toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: d.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
};

const JudgeMessagePage = ({ isOpen = true, onClose }: JudgeMessageProps) => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const { chatMessages, groups } = useAppSelector((state) => state.userChat);

  const [activeTab, setActiveTab] = useState<ChatTab>("broadcast");
  // The tab whose messages have arrived; until it is the open tab, the panel shows "Loading"
  const [loadedTab, setLoadedTab] = useState<ChatTab | null>(null);
  const loading = loadedTab !== activeTab;
  const endRef = useRef<HTMLDivElement>(null);

  const handleClose = () => {
    if (onClose) onClose();
    else navigate(-1);
  };

  const unread = (tab: ChatTab) => groups.find((g) => g._id === TABS.find((t) => t.id === tab)!.channel)?.unreadCount ?? 0;

  /* Load the tab, and look for new messages every few seconds while the panel is open */
  useEffect(() => {
    if (!isOpen) return;
    const params = activeTab === "broadcast" ? { isBroadcast: true } : {};
    let cancelled = false;

    void dispatch(fetchUserGroups());
    void dispatch(fetchUserMessages(params)).finally(() => {
      if (!cancelled) setLoadedTab(activeTab);
    });

    const interval = setInterval(() => {
      void dispatch(fetchUserGroups());
      void dispatch(fetchUserMessages(params));
    }, 5000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [dispatch, isOpen, activeTab]);

  /* What is on screen counts as read */
  const waiting = unread(activeTab);
  useEffect(() => {
    if (isOpen && !loading && waiting > 0) void dispatch(markThreadAsRead({ type: activeTab }));
  }, [dispatch, isOpen, loading, waiting, activeTab]);

  const thread = useMemo(() => {
    const out: ({ kind: "day"; label: string; key: string } | { kind: "msg"; msg: (typeof chatMessages)[number] })[] = [];
    let last = "";
    chatMessages.forEach((msg) => {
      const label = dayLabel(msg.createdAt);
      if (label !== last) {
        out.push({ kind: "day", label, key: `d-${msg._id}` });
        last = label;
      }
      out.push({ kind: "msg", msg });
    });
    return out;
  }, [chatMessages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const tab = TABS.find((t) => t.id === activeTab)!;

  return (
    <div className="font-sans">
      {/* backdrop */}
      <div
        className={`fixed inset-0 z-[150] bg-[#1a3a32]/40 backdrop-blur-[4px] transition-opacity duration-300 ${
          isOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={handleClose}
      />

      {/* panel */}
      <div
        className={`fixed right-0 top-0 z-[160] flex h-full w-full transform flex-col bg-white shadow-2xl transition-transform duration-300 ease-in-out sm:w-[460px] ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <header className="relative shrink-0 overflow-hidden bg-[#1a3a32] px-5 pb-4 pt-5 text-white">
          <Scale size={110} className="pointer-events-none absolute -right-4 -top-3 text-white/[0.06]" />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-xl font-bold">Messages</h1>
              <p className="mt-0.5 text-xs text-white/70">From the Office of the Registrar, High Court</p>
            </div>
            <button onClick={handleClose} aria-label="Close messages" className="rounded-full p-2 text-white/80 transition hover:bg-white/10 hover:text-white">
              <X size={22} />
            </button>
          </div>

          <div role="tablist" className="relative mt-4 grid grid-cols-2 gap-1 rounded-xl bg-black/20 p-1">
            {TABS.map((t) => {
              const count = unread(t.id);
              const on = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  aria-selected={on}
                  onClick={() => {
                    if (t.id === activeTab) return;
                    dispatch(resetChatMessages());
                    setActiveTab(t.id);
                  }}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                    on ? "bg-white text-[#1a3a32] shadow-sm" : "text-white/80 hover:bg-white/10"
                  }`}
                >
                  {t.id === "broadcast" ? <Megaphone size={15} /> : <Mail size={15} />}
                  {t.label}
                  {count > 0 && (
                    <span className="min-w-[20px] rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[11px] font-bold leading-none text-white">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-[#f7f8f6] px-4 py-5">
          {loading && chatMessages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-slate-400">
              <Loader2 size={20} className="mr-2 animate-spin" /> Loading
            </div>
          ) : chatMessages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center px-8 text-center">
              <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-white text-slate-300 shadow-sm ring-1 ring-slate-200/70">
                {activeTab === "broadcast" ? <Megaphone size={24} /> : <Mail size={24} />}
              </span>
              <p className="text-sm font-semibold text-slate-600">{tab.empty}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{tab.emptyHint}</p>
            </div>
          ) : (
            thread.map((item) =>
              item.kind === "day" ? (
                <div key={item.key} className="my-4 flex justify-center">
                  <span className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-slate-500 shadow-sm ring-1 ring-slate-200/70">
                    {item.label}
                  </span>
                </div>
              ) : (
                <article key={item.msg._id} className="mb-3 max-w-[92%] rounded-2xl rounded-tl-md border border-slate-200/70 bg-white px-4 py-3 shadow-sm">
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-[#8a6b2c]">
                    {item.msg.isBroadcast ? <Megaphone size={12} /> : <Mail size={12} />}
                    {item.msg.isBroadcast ? "Announcement" : "Registry"}
                  </p>
                  <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-800">{item.msg.text}</p>
                  <p className="mt-1.5 text-right text-[11px] text-slate-400">
                    {new Date(item.msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </p>
                </article>
              ),
            )
          )}
          <div ref={endRef} />
        </div>

        <footer className="shrink-0 border-t border-slate-100 bg-white px-5 py-3 text-center text-xs text-slate-500">
          You cannot reply here. For help, please contact the Office of the Registrar.
        </footer>
      </div>
    </div>
  );
};

export default JudgeMessagePage;
