import React from 'react';
import { User } from 'firebase/auth';
import { ChevronDown, LogOut, MapPin, PlusCircle, ShieldCheck } from 'lucide-react';
import { UserAffiliation } from '../data/chuaLangData';

export type NavSection = 'explore' | 'decide' | 'bookmarks' | 'contribute';

interface NavbarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  bookmarkCount: number;
  user: User | null;
  userAffiliation: UserAffiliation | null;
  authLoading: boolean;
  isAdmin?: boolean;
  adminAlertCount?: number;
  onOpenAdmin?: () => void;
  onOpenProfile: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeSection,
  onNavigate,
  bookmarkCount,
  user,
  userAffiliation,
  authLoading,
  isAdmin = false,
  adminAlertCount = 0,
  onOpenAdmin,
  onOpenProfile,
  onSignIn,
  onSignOut,
}) => {
  const userInitial = (user?.displayName || user?.email || 'S').trim().charAt(0).toUpperCase();
  const affiliationLabel =
    userAffiliation === 'Khách tự do'
      ? 'Khách tự do'
      : userAffiliation
      ? `Sinh viên ${userAffiliation}`
      : 'Tài khoản Google';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-sm border-b border-[#E5DFD7]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-6">
        {/* Zone 1: Brand wordmark + icon mark */}
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EE3E2B] rounded-lg"
        >
          <span className="w-10 h-10 rounded-lg bg-[#EE3E2B] flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
            <img
              src="/assets/aistudio/chualang_logo_zoomed.png"
              alt="Logo ChuaLangEats"
              referrerPolicy="no-referrer"
              className="w-9 h-9 object-contain"
            />
          </span>
          <span className="font-display text-lg font-extrabold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0">
            ChuaLangEats
          </span>
        </button>

        {/* Zone 2: Primary Pair First (Bản đồ & Quán + Đăng tải quán) + Secondary Links */}
        <nav className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('explore')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'explore'
                  ? 'bg-[#EE3E2B] text-white border-[#C82817] shadow-xs'
                  : 'bg-white text-[#1C1917] border-[#D6CFC4] hover:border-[#EE3E2B] hover:text-[#EE3E2B]'
              }`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>Bản đồ & Quán</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('contribute')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'contribute'
                  ? 'bg-[#EE3E2B] text-white border-[#C82817] ring-2 ring-[#EE3E2B]/25 shadow-sm'
                  : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431] shadow-xs'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Đăng tải quán</span>
            </button>
          </div>

          <span className="w-px h-5 bg-[#E5DFD7] mx-1" aria-hidden="true" />

          <div className="flex items-center gap-5 text-xs font-medium text-[#57534E]">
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
          </div>
        </nav>

        {/* Zone 3: Primary User & Admin Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {isAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              title="Mở bảng quản trị duyệt quán, báo cáo & tài khoản"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-[#1C1917] text-white hover:bg-[#332E2A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#FBBF24]" />
              <span className="hidden sm:inline">Quản trị</span>
              {adminAlertCount > 0 && (
                <span className="px-1.5 py-px rounded bg-[#EE3E2B] text-white font-mono text-[10px] tabular-nums">
                  {adminAlertCount}
                </span>
              )}
            </button>
          )}
          {authLoading ? (
            <div className="h-9 w-32 rounded-lg bg-[#E5DFD7]/60 animate-pulse" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenProfile}
                title="Xem đánh giá & quán bạn đã đăng tải"
                aria-label="Mở hồ sơ tài khoản và lịch sử hoạt động"
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#E5DFD7] hover:border-[#EE3E2B] hover:bg-[#FAF8F5] transition-colors cursor-pointer text-left"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#E5DFD7] shrink-0"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-[#EE3E2B] text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                    {userInitial}
                  </span>
                )}
                <div className="flex flex-col items-start leading-tight">
                  <span className="text-xs font-semibold text-[#1C1917] max-w-[115px] sm:max-w-[150px] truncate">
                    {user.displayName || 'Sinh viên'}
                  </span>
                  <span className="hidden sm:inline text-[11px] text-[#57534E]">
                    {affiliationLabel}
                  </span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-[#78716C] shrink-0" />
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Đăng xuất"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1C1917] bg-white border border-[#E5DFD7] rounded-lg hover:bg-[#F2EEE9] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
      <div className="md:hidden border-t border-[#E5DFD7]/80 px-4 py-2 flex items-center gap-2.5 overflow-x-auto text-xs">
        <button
          type="button"
          onClick={() => onNavigate('explore')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 ${
            activeSection === 'explore'
              ? 'bg-[#EE3E2B] text-white'
              : 'bg-white border border-[#D6CFC4] text-[#1C1917]'
          }`}
        >
          <MapPin className="w-3 h-3" />
          <span>Bản đồ & Quán</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('contribute')}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold whitespace-nowrap shrink-0 ${
            activeSection === 'contribute'
              ? 'bg-[#EE3E2B] text-white'
              : 'bg-[#2D6A3E] text-white'
          }`}
        >
          <PlusCircle className="w-3 h-3" />
          <span>Đăng tải quán</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('decide')}
          className={`font-medium whitespace-nowrap shrink-0 px-1.5 ${
            activeSection === 'decide' ? 'text-[#EE3E2B] font-semibold' : 'text-[#57534E]'
          }`}
        >
          Hôm nay ăn gì?
        </button>
        <button
          type="button"
          onClick={() => onNavigate('bookmarks')}
          className={`font-medium whitespace-nowrap shrink-0 px-1.5 ${
            activeSection === 'bookmarks' ? 'text-[#EE3E2B] font-semibold' : 'text-[#57534E]'
          }`}
        >
          Quán ruột{user && bookmarkCount > 0 ? ` (${bookmarkCount})` : ''}
        </button>
      </div>
    </header>
  );
};
