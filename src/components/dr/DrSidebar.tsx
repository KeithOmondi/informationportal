import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  BellRing,
  Book,
  Camera,
  LogOut,
  Calendar,
  Lock,
  PackagePlus,
  type LucideIcon,
} from "lucide-react";
import { useViewDocs } from "../viewonly/useViewDocs";
import { useAppDispatch } from "../../store/hooks";
import { logoutUser } from "../../store/slices/adminAuthSlice";

interface DrSidebarProps {
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
}

interface Item { to: string; label: string; icon: LucideIcon; badge?: number }

const DrSidebar: React.FC<DrSidebarProps> = ({ isOpen, setIsOpen }) => {
  const dispatch = useAppDispatch();
  const { docs: viewDocs } = useViewDocs();
  const newViewDocs = (viewDocs ?? []).filter((d) => d.isNew).length;
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await dispatch(logoutUser(false)).unwrap();
    } catch {
      // The session is cleared locally even if the server could not be reached
    }
    setIsOpen(false);
    navigate("/login");
  };

  const sections: { title: string; items: Item[] }[] = [
    {
      title: "My desk",
      items: [
        { to: "/dr/dashboard", label: "Dashboard", icon: LayoutDashboard },
        { to: "/dr/requests", label: "Requests", icon: PackagePlus },
      ],
    },
    {
      title: "Conference",
      items: [
        { to: "/dr/information", label: "Conference information", icon: BookOpen },
        { to: "/dr/programme", label: "Conference documents", icon: Book },
      ],
    },
    {
      title: "Communications",
      items: [
        { to: "/dr/view-documents", label: "Confidential correspondence", icon: Lock, badge: newViewDocs },
        { to: "/dr/notice", label: "Notice board", icon: BellRing },
        { to: "/dr/events", label: "Events", icon: Calendar },
        { to: "/dr/gallery", label: "Gallery", icon: Camera },
      ],
    },
  ];

  return (
    <>
      {/* Phone: dim the page behind the open menu */}
      {isOpen && (
        <div className="fixed inset-x-0 bottom-0 top-16 z-[90] bg-slate-900/40 backdrop-blur-[2px] lg:hidden" onClick={() => setIsOpen(false)} />
      )}

      <aside
        className={`fixed left-0 top-16 z-[95] flex h-[calc(100dvh-4rem)] w-72 flex-col border-r border-slate-200 bg-white transition-transform duration-300 ease-in-out lg:sticky lg:h-[calc(100vh-4rem)] lg:translate-x-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Deputy Registrar menu"
      >
        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {sections.map((s) => (
            <div key={s.title}>
              <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{s.title}</p>
              <ul className="space-y-0.5">
                {s.items.map(({ to, label, icon: Icon, badge }) => (
                  <li key={to}>
                    <NavLink
                      to={to}
                      onClick={() => setIsOpen(false)}
                      className={({ isActive }) =>
                        `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                          isActive
                            ? "bg-[#355E3B]/[0.08] text-[#1a3a32] before:absolute before:inset-y-1.5 before:left-0 before:w-1 before:rounded-r before:bg-[#C5A059]"
                            : "text-slate-600 hover:bg-slate-50 hover:text-[#1a3a32]"
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon size={18} className={isActive ? "text-[#355E3B]" : "text-slate-400 group-hover:text-[#355E3B]"} />
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                          {!!badge && badge > 0 && (
                            <span className="rounded-full bg-[#C5A059] px-2 py-0.5 text-[10px] font-bold text-[#1a3a32]">{badge} new</span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut size={18} className="text-slate-400" /> Sign out
          </button>
        </div>
      </aside>
    </>
  );
};

export default DrSidebar;
