import { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Loader2, LogOut, MessageSquare, Menu, Scale } from "lucide-react";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { fetchUserGroups } from "../../store/slices/userChatSlice";
import JudgeMessagePage from "../../pages/judge/JudgeMessage";
import toast from "react-hot-toast";
import { logoutUser } from "../../store/slices/adminAuthSlice";
import { honName, initials } from "../../utils/drName";

const DrHeader = ({ toggleSidebar }: { toggleSidebar: () => void }) => {
  const dispatch = useAppDispatch();
  const profileRef = useRef<HTMLDivElement>(null);

  const { user, loading: authLoading } = useAppSelector((state) => state.auth);
  const { groups } = useAppSelector((state) => state.userChat);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMsgPanelOpen, setIsMsgPanelOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchUserGroups());
    const interval = setInterval(() => dispatch(fetchUserGroups()), 20000);
    return () => clearInterval(interval);
  }, [dispatch]);

  // Close the profile menu on a click anywhere else
  useEffect(() => {
    if (!isProfileOpen) return;
    const away = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setIsProfileOpen(false);
    };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [isProfileOpen]);

  const totalUnread = useMemo(() => groups.reduce((acc, g) => acc + (g.unreadCount || 0), 0), [groups]);

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser(false)).unwrap();
      toast.success("Signed out");
    } catch {
      // The session is cleared locally even if the server could not be reached
    }
  };

  return (
    <>
      <header className="sticky top-0 z-[100] flex h-16 w-full items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur lg:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-2 text-[#1a3a32] hover:bg-slate-100 lg:hidden"
            aria-label="Menu"
          >
            <Menu size={22} />
          </button>

          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#355E3B] sm:flex">
              <Scale size={18} className="text-[#C5A059]" />
            </div>
            <div className="min-w-0">
              <p className="truncate font-serif text-sm font-bold leading-tight text-[#1a3a32] sm:text-base">
                <span className="sm:hidden">HC Information Portal</span>
                <span className="hidden sm:inline">High Court Information Portal</span>
              </p>
              <p className="truncate text-[11px] font-medium leading-tight text-[#A8843F]">Republic of Kenya · Deputy Registrars</p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsMsgPanelOpen(true)}
            className="relative rounded-lg p-2 text-[#1a3a32] transition-colors hover:bg-slate-100"
            aria-label={totalUnread > 0 ? `Messages, ${totalUnread} unread` : "Messages"}
          >
            <MessageSquare size={20} />
            {totalUnread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-rose-600 px-1 text-[9px] font-bold text-white">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            )}
          </button>

          <div className="relative" ref={profileRef}>
            <button
              type="button"
              onClick={() => setIsProfileOpen((v) => !v)}
              className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 transition-colors hover:bg-slate-50 sm:pr-3"
              aria-expanded={isProfileOpen}
              aria-haspopup="menu"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#355E3B] text-xs font-bold text-[#F3E7C9]">
                {initials(user?.name)}
              </span>
              <span className="hidden max-w-[180px] text-left md:block">
                <span className="block truncate text-sm font-semibold leading-tight text-[#1a3a32]">{honName(user?.name)}</span>
                <span className="block text-[11px] leading-tight text-slate-500">Deputy Registrar</span>
              </span>
              <ChevronDown size={16} className="text-slate-400" />
            </button>

            {isProfileOpen && (
              <div role="menu" className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-sm font-semibold text-[#1a3a32]">{honName(user?.name)}</p>
                  <p className="text-xs text-slate-500">Deputy Registrar</p>
                  {user?.email && <p className="mt-0.5 truncate text-xs text-slate-400">{user.email}</p>}
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleLogout()}
                  disabled={authLoading}
                  className="flex w-full items-center gap-3 px-4 py-3 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:opacity-60"
                >
                  {authLoading ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>
      <JudgeMessagePage isOpen={isMsgPanelOpen} onClose={() => setIsMsgPanelOpen(false)} />
    </>
  );
};

export default DrHeader;
