import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Dices,
  ExternalLink,
  Navigation,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  EateryCategory,
  formatDeviceClock,
  getDefaultPeriodHour,
  getEateryBusynessAtHour,
  getGoogleMapsWalkingUrl,
  ReviewItem,
  SEED_EATERIES,
  SEED_REVIEWS,
} from './data/chuaLangData';
import {
  subscribeCommunityEateries,
  subscribeReviews,
  subscribeUserBookmarks,
  subscribeUserVotes,
  toggleBookmark,
  UserBookmark,
} from './services/langFoodService';
import { Navbar, NavSection } from './components/Navbar';
import { ChuaLangMap } from './components/ChuaLangMap';
import { EateryCard } from './components/EateryCard';
import { EateryDetailModal } from './components/EateryDetailModal';
import { DecideForMeModal } from './components/DecideForMeModal';
import { BookmarksModal } from './components/BookmarksModal';
import { ContributeModal } from './components/ContributeModal';

type SortOption = 'nearest' | 'cheapest' | 'hygiene';

const CATEGORIES: ('Tất cả' | EateryCategory)[] = [
  'Tất cả',
  'Cơm & Xôi',
  'Bún & Phở',
  'Bánh mì & Ăn nhanh',
  'Chè & Đồ uống',
  'Mì & Quán ngồi',
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  // Live Firestore collections
  const [communityEateries, setCommunityEateries] = useState<Eatery[]>([]);
  const [liveReviews, setLiveReviews] = useState<ReviewItem[]>([]);
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [votedReviewIds, setVotedReviewIds] = useState<Set<string>>(new Set());

  // Explorer filters & selection
  const [activeCampus, setActiveCampus] = useState<CampusId>('FTU');
  const [deviceNow, setDeviceNow] = useState<Date>(() => new Date());
  const [selectedHour, setSelectedHour] = useState<number>(() => getDefaultPeriodHour(new Date()));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<'Tất cả' | EateryCategory>('Tất cả');
  const [filterUnder25k, setFilterUnder25k] = useState<boolean>(false);
  const [filterUnder5Min, setFilterUnder5Min] = useState<boolean>(false);
  const [filterAC, setFilterAC] = useState<boolean>(false);
  const [filterHygiene4, setFilterHygiene4] = useState<boolean>(false);
  const [filterFastTakeaway, setFilterFastTakeaway] = useState<boolean>(false);
  const [filterQuietNow, setFilterQuietNow] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('nearest');

  // Keep live phone clock synced (no API key required)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setDeviceNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const deviceDefaultHour = getDefaultPeriodHour(deviceNow);
  const deviceClockText = formatDeviceClock(deviceNow);

  // Active modals & selected eatery
  const [activeSection, setActiveSection] = useState<NavSection>('explore');
  const [selectedMapEateryId, setSelectedMapEateryId] = useState<string | null>('xoi-sung-suc');
  const [detailEateryId, setDetailEateryId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Public eateries & reviews subscriptions
  useEffect(() => {
    const unsubEateries = subscribeCommunityEateries(
      (items) => setCommunityEateries(items),
      () => {}
    );
    const unsubReviews = subscribeReviews(
      (items) => setLiveReviews(items),
      () => {}
    );
    return () => {
      unsubEateries();
      unsubReviews();
    };
  }, []);

  // User-scoped bookmarks & helpful votes subscriptions
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setBookmarks([]);
      setVotedReviewIds(new Set());
      return;
    }
    const unsubBookmarks = subscribeUserBookmarks(user.uid, (items) => setBookmarks(items));
    const unsubVotes = subscribeUserVotes(user.uid, (ids) => setVotedReviewIds(ids));
    return () => {
      unsubBookmarks();
      unsubVotes();
    };
  }, [authReady, user?.uid]);

  // Merge seed + live reviews and recompute eatery scores dynamically
  const allReviews = useMemo(() => {
    return [...liveReviews, ...SEED_REVIEWS];
  }, [liveReviews]);

  const allEateries = useMemo(() => {
    const combined = [...communityEateries, ...SEED_EATERIES];
    return combined.map((eatery) => {
      const eateryReviews = allReviews.filter((r) => r.eateryId === eatery.id);
      if (eateryReviews.length === 0) return eatery;

      const hygieneAvg =
        eateryReviews.reduce((acc, r) => acc + r.hygieneRating, 0) / eateryReviews.length;
      const speedAvg =
        eateryReviews.reduce((acc, r) => acc + r.speedRating, 0) / eateryReviews.length;
      const overallAvg =
        eateryReviews.reduce((acc, r) => acc + r.overallRating, 0) / eateryReviews.length;

      const hasCommunityWarning = eateryReviews.some((r) => r.isWarning);
      return {
        ...eatery,
        hygieneScore: Number(hygieneAvg.toFixed(1)),
        speedScore: Number(speedAvg.toFixed(1)),
        overallScore: Number(overallAvg.toFixed(1)),
        reviewCount: eateryReviews.length,
        hasWarningAlert: eatery.hasWarningAlert || hasCommunityWarning,
      };
    });
  }, [communityEateries, allReviews]);

  const bookmarkedSet = useMemo(
    () => new Set(bookmarks.map((b) => b.eateryId)),
    [bookmarks]
  );

  const filteredEateries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allEateries.filter((e) => {
      if (selectedCategory !== 'Tất cả' && e.category !== selectedCategory) return false;
      if (filterUnder25k && e.priceMin > 25000) return false;
      if (filterUnder5Min && e.walkMinutes[activeCampus] > 5) return false;
      if (filterAC && !e.hasAC) return false;
      if (filterHygiene4 && e.hygieneScore < 4.0) return false;
      if (filterFastTakeaway && !e.isFastTakeaway) return false;
      if (filterQuietNow) {
        const busy = getEateryBusynessAtHour(e, selectedHour);
        if (busy === 'Quá tải' || busy === 'Đóng cửa') return false;
      }

      if (q) {
        const hay = `${e.name} ${e.address} ${e.areaZone} ${e.signatureDish} ${e.category} ${e.menuItems
          .map((m) => m.name)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'nearest') return a.walkMinutes[activeCampus] - b.walkMinutes[activeCampus];
      if (sortBy === 'cheapest') return a.priceMin - b.priceMin;
      return b.hygieneScore - a.hygieneScore;
    });
  }, [
    allEateries,
    searchQuery,
    selectedCategory,
    filterUnder25k,
    filterUnder5Min,
    filterAC,
    filterHygiene4,
    filterFastTakeaway,
    filterQuietNow,
    activeCampus,
    selectedHour,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedCategory !== 'Tất cả' ? 1 : 0) +
    (filterUnder25k ? 1 : 0) +
    (filterUnder5Min ? 1 : 0) +
    (filterAC ? 1 : 0) +
    (filterHygiene4 ? 1 : 0) +
    (filterFastTakeaway ? 1 : 0) +
    (filterQuietNow ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Tất cả');
    setFilterUnder25k(false);
    setFilterUnder5Min(false);
    setFilterAC(false);
    setFilterHygiene4(false);
    setFilterFastTakeaway(false);
    setFilterQuietNow(false);
  };

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Đăng nhập thành công!');
    } catch {
      showToast('Không thể hoàn tất đăng nhập Google. Vui lòng thử lại.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Đã đăng xuất tài khoản.');
  };

  const handleToggleBookmark = async (eatery: Eatery) => {
    if (!user) {
      showToast('Đăng nhập để lưu quán ruột của bạn.');
      await handleSignIn();
      return;
    }
    const isSaved = bookmarkedSet.has(eatery.id);
    await toggleBookmark(eatery.id, eatery.name, isSaved);
    showToast(isSaved ? `Đã bỏ lưu ${eatery.name}` : `Đã lưu ${eatery.name} vào Quán ruột`);
  };

  const sponsoredEatery = useMemo(
    () => allEateries.find((e) => e.isSponsoredCombo) || allEateries[0],
    [allEateries]
  );

  const detailEatery = useMemo(
    () => allEateries.find((e) => e.id === detailEateryId) || null,
    [allEateries, detailEateryId]
  );

  const detailReviews = useMemo(
    () => (detailEatery ? allReviews.filter((r) => r.eateryId === detailEatery.id) : []),
    [allReviews, detailEatery]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <Navbar
        activeSection={activeSection}
        onNavigate={(section) => setActiveSection(section)}
        bookmarkCount={bookmarks.length}
        user={user}
        authLoading={!authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#1C1917] text-white text-xs font-medium shadow-lg"
        >
          {toastMsg}
        </div>
      )}

      {/* Top Explorer Filter Strip */}
      <section className="border-b border-[#E5DFD7] bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-3.5">
          {/* Row 1: Campus Gate Origin Selector + Search + Decide Helper */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-[#57534E] whitespace-nowrap">
                Xuất phát từ:
              </span>
              <div className="inline-flex items-center p-1 bg-[#F2EEE9] rounded-lg">
                {(['FTU', 'DAV', 'VYA'] as CampusId[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setActiveCampus(cid)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCampus === cid
                        ? 'bg-white text-[#EE3E2B] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {CAMPUSES[cid].shortName}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline text-xs text-[#57534E]">
                {CAMPUSES[activeCampus].fullName}
              </span>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1 lg:max-w-xl">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#8C847B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm món ăn, tên quán, Ngõ 91, Ngõ 59..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                />
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('decide')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1917] text-white text-xs font-semibold rounded-lg hover:bg-[#34302D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Dices className="w-4 h-4" />
                <span>Chọn giúp tôi</span>
              </button>
            </div>
          </div>

          {/* Row 2: Hyper-local Student Filter Toggles + Category Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFilterUnder25k((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterUnder25k
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Suất dưới 25k
              </button>
              <button
                type="button"
                onClick={() => setFilterUnder5Min((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterUnder5Min
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Đi bộ ≤ 5 phút
              </button>
              <button
                type="button"
                onClick={() => setFilterAC((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterAC
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Có điều hòa
              </button>
              <button
                type="button"
                onClick={() => setFilterHygiene4((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterHygiene4
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Vệ sinh ≥ 4★
              </button>
              <button
                type="button"
                onClick={() => setFilterFastTakeaway((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterFastTakeaway
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Mang đi nhanh
              </button>
              <button
                type="button"
                onClick={() => setFilterQuietNow((v) => !v)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterQuietNow
                    ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                    : 'bg-[#FAF8F5] text-[#1C1917] border-[#E5DFD7] hover:bg-[#F2EEE9]'
                }`}
              >
                Né quán quá tải
              </button>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Loại món ăn"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value as 'Tất cả' | EateryCategory)}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'Tất cả' ? 'Tất cả loại món' : cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Sắp xếp theo"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg"
              >
                <option value="nearest">Gần {CAMPUSES[activeCampus].shortName} nhất</option>
                <option value="cheapest">Giá rẻ nhất</option>
                <option value="hygiene">Vệ sinh cao nhất</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Main Split Map + List Explorer */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Eatery List + Combo Banner */}
          <div className="lg:col-span-7 space-y-4">
            {/* Slim Student Combo Sponsored Banner (Freemium Model) */}
            {sponsoredEatery && (
              <div className="px-4 py-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#B45309] flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>Tài trợ · Ưu đãi Combo Sinh Viên</span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1C1917] mt-0.5 truncate">
                    {sponsoredEatery.name} — {sponsoredEatery.comboText}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailEateryId(sponsoredEatery.id)}
                    className="text-xs font-semibold text-[#1C1917] hover:text-[#EE3E2B] underline underline-offset-2 cursor-pointer"
                  >
                    Xem suất ăn
                  </button>
                  <a
                    href={getGoogleMapsWalkingUrl(activeCampus, sponsoredEatery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322]"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Đi bộ {sponsoredEatery.walkMinutes[activeCampus]}p</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}

            {/* Result Counter */}
            <div className="flex items-center justify-between gap-3">
              <h1 className="font-display text-lg sm:text-xl font-bold text-[#1C1917] tabular-nums">
                {filteredEateries.length} quán ăn quanh {CAMPUSES[activeCampus].shortName}
              </h1>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#EE3E2B] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Xóa bộ lọc ({activeFilterCount})</span>
                </button>
              )}
            </div>

            {/* Eatery Grid or Empty State */}
            {filteredEateries.length === 0 ? (
              <div className="bg-white border border-[#E5DFD7] rounded-xl p-10 text-center space-y-3">
                <p className="font-display text-base font-bold text-[#1C1917]">
                  Không tìm thấy quán ăn phù hợp
                </p>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Thử tắt bớt bộ lọc điều hòa hoặc nới rộng thời gian đi bộ để xem thêm các quán bình dân quanh Chùa Láng.
                </p>
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="px-4 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] cursor-pointer"
                >
                  Hiển thị toàn bộ quán
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredEateries.map((eatery) => (
                  <EateryCard
                    key={eatery.id}
                    eatery={eatery}
                    activeCampus={activeCampus}
                    selectedHour={selectedHour}
                    isSelected={selectedMapEateryId === eatery.id}
                    isBookmarked={bookmarkedSet.has(eatery.id)}
                    onSelect={(e) => setSelectedMapEateryId(e.id)}
                    onOpenDetail={(e) => setDetailEateryId(e.id)}
                    onToggleBookmark={handleToggleBookmark}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Sticky Interactive Chùa Láng Map */}
          <aside className="lg:col-span-5 lg:sticky lg:top-20">
            <ChuaLangMap
              eateries={filteredEateries}
              activeCampus={activeCampus}
              selectedHour={selectedHour}
              deviceDefaultHour={deviceDefaultHour}
              deviceClockText={deviceClockText}
              onHourChange={setSelectedHour}
              selectedEateryId={selectedMapEateryId}
              onSelectEatery={(e) => setSelectedMapEateryId(e.id)}
              onOpenDetail={(e) => setDetailEateryId(e.id)}
            />
          </aside>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5DFD7] bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#57534E]">
          <div>
            ChuaLangEats · Bản đồ ăn uống sinh viên Chùa Láng (FTU · DAV · VYA)
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveSection('decide')}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Hôm nay ăn gì?
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('contribute')}
              className="hover:text-[#1C1917] cursor-pointer"
            >
              Đề xuất quán & Combo SV
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {detailEatery && (
        <EateryDetailModal
          eatery={detailEatery}
          activeCampus={activeCampus}
          selectedHour={selectedHour}
          reviews={detailReviews}
          votedReviewIds={votedReviewIds}
          isBookmarked={bookmarkedSet.has(detailEatery.id)}
          user={user}
          onClose={() => setDetailEateryId(null)}
          onToggleBookmark={handleToggleBookmark}
          onSignIn={handleSignIn}
        />
      )}

      {activeSection === 'decide' && (
        <DecideForMeModal
          eateries={allEateries}
          activeCampus={activeCampus}
          selectedHour={selectedHour}
          onClose={() => setActiveSection('explore')}
          onOpenDetail={(e) => {
            setSelectedMapEateryId(e.id);
            setDetailEateryId(e.id);
          }}
        />
      )}

      {activeSection === 'bookmarks' && (
        <BookmarksModal
          user={user}
          bookmarks={bookmarks}
          eateries={allEateries}
          activeCampus={activeCampus}
          onClose={() => setActiveSection('explore')}
          onSignIn={handleSignIn}
          onRemoveBookmark={handleToggleBookmark}
          onOpenDetail={(e) => {
            setSelectedMapEateryId(e.id);
            setDetailEateryId(e.id);
          }}
        />
      )}

      {activeSection === 'contribute' && (
        <ContributeModal
          user={user}
          onClose={() => setActiveSection('explore')}
          onSignIn={handleSignIn}
          onEateryCreated={(id) => {
            setSelectedMapEateryId(id);
            setActiveSection('explore');
            showToast('Đã thêm quán mới vào bản đồ Chùa Láng!');
          }}
        />
      )}
    </div>
  );
}
