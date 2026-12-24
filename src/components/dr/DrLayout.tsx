import { useState } from "react";
import { Outlet, Navigate } from "react-router-dom";
import { useAppSelector } from "../../store/hooks";
import DrHeader from "./DrHeader";
import DrSidebar from "./DrSidebar";
import DrPasswordSetup from "../Login/DrPasswordSetup";

const DrLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const { user, requiresPasswordChange, isInitialized } = useAppSelector((state) => state.auth);

  if (!isInitialized) return null;

  // Signed in as a deputy registrar only
  if (!user || user.role !== "dr") {
    return <Navigate to="/login" replace />;
  }

  // First sign-in: choose a password before anything else
  if (requiresPasswordChange) {
    return <DrPasswordSetup />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F7F5]">
      <DrHeader toggleSidebar={() => setIsSidebarOpen((v) => !v)} />

      <div className="flex flex-1">
        <DrSidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

        <main className="min-w-0 flex-1 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default DrLayout;
