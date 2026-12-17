import React from 'react';
import { User } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { isStudentEduEmail } from '../services/langFoodService';

export type NavSection = 'explore' | 'decide' | 'bookmarks' | 'contribute';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  bookmarkCount: number;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  bookmarkCount,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}) => {
  const isVerifiedEdu = user ? isStudentEduEmail(user.email) : false;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E5DFD7]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand wordmark + icon mark */}
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EE3E2B] rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-[#EE3E2B] flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src="/assets/aistudio/Untitled207_20261020082225_04b94a7e.PNG"
              alt="Logo ChuaLangEats"
              referrerPolicy="no-referrer"
              className="w-6 h-6 object-contain"
            />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            ChuaLangEats
          </span>
        </button>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]">
          <button
            type="button"
            onClick={() => onNavigate('explore')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeSection === 'explore'
                ? 'text-[#1C1917] font-semibold border-[#EE3E2B]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            Bản đồ & Quán
          </button>
          <button
            type="button"
            onClick={() => onNavigate('decide')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeSection === 'decide'
                ? 'text-[#1C1917] font-semibold border-[#EE3E2B]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            Hôm nay ăn gì?
          </button>
          <button
            type="button"
            onClick={() => onNavigate('bookmarks')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeSection === 'bookmarks'
                ? 'text-[#1C1917] font-semibold border-[#EE3E2B]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            Quán ruột{user && bookmarkCount > 0 ? ` (${bookmarkCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contribute')}
            className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
              activeSection === 'contribute'
                ? 'text-[#1C1917] font-semibold border-[#EE3E2B]'
                : 'border-transparent hover:text-[#1C1917]'
            }`}
          >
            Đóng góp & Combo
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {authLoading ? (
            <div className="h-9 w-32 rounded-lg bg-[#E5DFD7]/60 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <div className="hidden sm:flex flex-col items-end leading-tight">
                <span className="text-xs font-semibold text-[#1C1917] max-w-[140px] truncate">
                  {user.displayName || 'Sinh viên'}
                </span>
                <span className="text-[11px] text-[#57534E]">
                  {isVerifiedEdu ? 'Đã xác thực .edu.vn' : 'Tài khoản Google'}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Đăng xuất"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#E5DFD7] rounded-lg hover:bg-[#F2EEE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Đăng xuất</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#EE3E2B] rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Đăng nhập Sinh viên
            </button>
          )}
        </div>
      </div>

      {/* Compact single-row mobile nav */}
      <div className="md:hidden border-t border-[#E5DFD7]/80 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-[#57534E]">
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className={`whitespace-nowrap shrink-0 ${
            activeSection === 'explore' ? 'text-[#EE3E2B] font-semibold' : ''
          }`}
        >
          Bản đồ & Quán
        </button>
        <button
          type="button"
          onClick={() => onNavigate('decide')}
          className={`whitespace-nowrap shrink-0 ${
            activeSection === 'decide' ? 'text-[#EE3E2B] font-semibold' : ''
          }`}
        >
          Hôm nay ăn gì?
        </button>
        <button
          type="button"
          onClick={() => onNavigate('bookmarks')}
          className={`whitespace-nowrap shrink-0 ${
            activeSection === 'bookmarks' ? 'text-[#EE3E2B] font-semibold' : ''
          }`}
        >
          Quán ruột{user && bookmarkCount > 0 ? ` (${bookmarkCount})` : ''}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('contribute')}
          className={`whitespace-nowrap shrink-0 ${
            activeSection === 'contribute' ? 'text-[#EE3E2B] font-semibold' : ''
          }`}
        >
          Đóng góp & Combo
        </button>
      </div>
    </header>
  );
};
