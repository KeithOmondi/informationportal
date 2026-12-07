import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import JudgeHeader from './JudgeHeader';
import JudgeSidebar from './JudgeSidebar';
import JudgeTabBar from './JudgeTabBar';
import TutorialPopup from './TutorialPopup';
import { useViewDocs } from '../viewonly/useViewDocs';
import { useNewTickets } from './useNewTickets';

interface JudgeLayoutProps {
  children?: ReactNode;
}

const JudgeLayout = ({ children }: JudgeLayoutProps) => {
  // Counted once here for both menus
  const { docs: viewDocs } = useViewDocs();
  const newViewDocs = (viewDocs ?? []).filter((d) => d.isNew).length;
  const newTickets = useNewTickets();

  return (
    // dvh, so the bottom tabs are not pushed under a phone browser's own bar
    <div className="flex h-[100dvh] overflow-hidden bg-[#FDFDFD]">
      {/* The welcome tutorial itself shows on the login page; here it opens from the menu ("Tutorial") */}
      <TutorialPopup placement="app" />
      {/* 1. SIDEBAR (desktop only; smaller screens use the tabs at the bottom) */}
      <JudgeSidebar newViewDocs={newViewDocs} newTickets={newTickets} />

      {/* 2. RIGHT SIDE WRAPPER 
          This container holds the Header and Main Content.
          'flex-1' allows it to take the remaining width next to the sidebar.
      */}
      <div className="flex flex-col flex-1 min-w-0 h-full relative">
        
        {/* 3. STICKY HEADER 
            High z-index to stay above main content.
        */}
        <div className="sticky top-0 z-[90] shrink-0">
          <JudgeHeader />
        </div>

        {/* 4. SCROLLABLE MAIN CONTENT 
            'overflow-y-auto' ensures only this section scrolls, 
            keeping the Header and Sidebar visible.
        */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-10 transition-all duration-300 ease-in-out scroll-smooth bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto min-h-full">
            {/* Animate presence or simple entry transitions can be added here 
                to make page changes feel smoother.
            */}
            <section className="animate-in fade-in slide-in-from-bottom-2 duration-500">
              {children || <Outlet />}
            </section>
          </div>
        </main>

        {/* 5. BOTTOM TABS (phones and tablets) */}
        <JudgeTabBar newViewDocs={newViewDocs} newTickets={newTickets} />
      </div>
    </div>
  );
};

export default JudgeLayout;