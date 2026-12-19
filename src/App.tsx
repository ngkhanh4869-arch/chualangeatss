import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Map as MapIcon,
  RotateCcw,
  Search,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  AccountStatus,
  CAMPUSES,
  CampusId,
  CrowdCheckin,
  Eatery,
  EateryCategory,
  findMatchedMenuDish,
  FlagReport,
  formatDeviceClock,
  getDefaultPeriodHour,
  getEateryOpenStatus,
  getEffectiveEateryBusyness,
  isMainAdminEmail,
  ManagedUserProfile,
  normalizeSearchText,
  ReviewItem,
  SEED_EATERIES,
  SEED_REVIEWS,
  UserAffiliation,
  UserRole,
} from './data/chuaLangData';
import {
  saveUserAffiliation,
  subscribeAdminFlags,
  subscribeAdminUsers,
  subscribeCommunityEateries,
  subscribeCrowdCheckins,
  subscribeMyFlags,
  subscribeMyUserProfileState,
  subscribeReviews,
  subscribeUserBookmarks,
  subscribeUserVotes,
  syncExistingUserIdentity,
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
import { SchoolOnboardingModal } from './components/SchoolOnboardingModal';
import { UserProfileModal } from './components/UserProfileModal';
import { AdminPage } from './components/AdminPage';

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
  const [userAffiliation, setUserAffiliation] = useState<UserAffiliation | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('user');
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [profileChecked, setProfileChecked] = useState<boolean>(false);
  const [savingAffiliation, setSavingAffiliation] = useState<boolean>(false);
  const [forceOnboardingOpen, setForceOnboardingOpen] = useState<boolean>(false);

  // Live Firestore collections
  const [communityEateries, setCommunityEateries] = useState<Eatery[]>([]);
  const [liveReviews, setLiveReviews] = useState<ReviewItem[]>([]);
  const [crowdCheckins, setCrowdCheckins] = useState<Record<string, CrowdCheckin>>({});
  const [bookmarks, setBookmarks] = useState<UserBookmark[]>([]);
  const [votedReviewIds, setVotedReviewIds] = useState<Set<string>>(new Set());
  const [myFlaggedKeys, setMyFlaggedKeys] = useState<Set<string>>(new Set());
  const [adminFlags, setAdminFlags] = useState<FlagReport[]>([]);
  const [adminUsers, setAdminUsers] = useState<ManagedUserProfile[]>([]);

  const isMainAdmin = Boolean(user && isMainAdminEmail(user.email));
  const isAdmin = isMainAdmin || (userRole === 'admin' && accountStatus === 'active');

  // Explorer filters & selection
  const [activeCampus, setActiveCampus] = useState<CampusId>('FTU');
  const [deviceNow, setDeviceNow] = useState<Date>(() => new Date());
  const [selectedHour, setSelectedHour] = useState<number>(() => getDefaultPeriodHour(new Date()));
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<'Tất cả' | EateryCategory>('Tất cả');
  const [filterOpenNow, setFilterOpenNow] = useState<boolean>(false);
  const [filterUnder25k, setFilterUnder25k] = useState<boolean>(false);
  const [filterUnder5Min, setFilterUnder5Min] = useState<boolean>(false);
  const [filterAC, setFilterAC] = useState<boolean>(false);
  const [filterHygiene4, setFilterHygiene4] = useState<boolean>(false);
  const [filterFastTakeaway, setFilterFastTakeaway] = useState<boolean>(false);
  const [filterQuietNow, setFilterQuietNow] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>('nearest');
  const [mobileViewMode, setMobileViewMode] = useState<'list' | 'map'>('list');

  // Keep live phone clock synced (no API key required)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setDeviceNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const deviceDefaultHour = getDefaultPeriodHour(deviceNow);
  const deviceClockText = formatDeviceClock(deviceNow);
  const nowMs = deviceNow.getTime();

  // Active modals & selected eatery
  const [activeSection, setActiveSection] = useState<NavSection>('explore');
  const [selectedMapEateryId, setSelectedMapEateryId] = useState<string | null>('xoi-sung-suc');
  const [detailEateryId, setDetailEateryId] = useState<string | null>(null);
  const [editingEatery, setEditingEatery] = useState<Eatery | null>(null);
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [adminPageOpen, setAdminPageOpen] = useState<boolean>(false);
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

  // Public eateries, reviews & live crowd check-ins subscriptions
  useEffect(() => {
    const unsubEateries = subscribeCommunityEateries(
      (items) => setCommunityEateries(items),
      () => {}
    );
    const unsubReviews = subscribeReviews(
      (items) => setLiveReviews(items),
      () => {}
    );
    const unsubCheckins = subscribeCrowdCheckins(
      (map) => setCrowdCheckins(map),
      () => {}
    );
    return () => {
      unsubEateries();
      unsubReviews();
      unsubCheckins();
    };
  }, []);

  // User-scoped profile affiliation, role, status, bookmarks, votes & flags
  useEffect(() => {
    if (!authReady || !user?.uid) {
      setBookmarks([]);
      setVotedReviewIds(new Set());
      setMyFlaggedKeys(new Set());
      setUserAffiliation(null);
      setUserRole('user');
      setAccountStatus('active');
      setProfileChecked(false);
      setForceOnboardingOpen(false);
      setProfileModalOpen(false);
      setAdminPageOpen(false);
      return;
    }

    setProfileChecked(false);
    let initializedCampus = false;
    const unsubProfile = subscribeMyUserProfileState(
      user.uid,
      (profile) => {
        if (profile) {
          setUserAffiliation(profile.affiliation);
          setUserRole(profile.role);
          setAccountStatus(profile.accountStatus);
          if (
            !initializedCampus &&
            (profile.affiliation === 'FTU' ||
              profile.affiliation === 'DAV' ||
              profile.affiliation === 'VYA')
          ) {
            setActiveCampus(profile.affiliation);
            initializedCampus = true;
          }
        } else {
          setUserAffiliation(null);
          setUserRole(isMainAdminEmail(user.email) ? 'main_admin' : 'user');
          setAccountStatus('active');
        }
        setProfileChecked(true);
      },
      () => {
        setProfileChecked(true);
      }
    );

    syncExistingUserIdentity();

    const unsubBookmarks = subscribeUserBookmarks(user.uid, (items) => setBookmarks(items));
    const unsubVotes = subscribeUserVotes(user.uid, (ids) => setVotedReviewIds(ids));
    const unsubMyFlags = subscribeMyFlags(user.uid, (keys) => setMyFlaggedKeys(keys));
    return () => {
      unsubProfile();
      unsubBookmarks();
      unsubVotes();
      unsubMyFlags();
    };
  }, [authReady, user?.uid, user?.email]);

  // Admin-scoped moderation feeds (flags & user accounts)
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setAdminFlags([]);
      setAdminUsers([]);
      return;
    }
    const unsubFlags = subscribeAdminFlags(
      (items) => setAdminFlags(items),
      () => {}
    );
    const unsubUsers = subscribeAdminUsers(
      (items) => setAdminUsers(items),
      () => {}
    );
    return () => {
      unsubFlags();
      unsubUsers();
    };
  }, [authReady, isAdmin]);

  const handleSaveAffiliation = async (affiliation: UserAffiliation) => {
    setSavingAffiliation(true);
    try {
      await saveUserAffiliation(affiliation);
      setUserAffiliation(affiliation);
      setForceOnboardingOpen(false);
      if (affiliation === 'FTU' || affiliation === 'DAV' || affiliation === 'VYA') {
        setActiveCampus(affiliation);
      }
      showToast(
        affiliation === 'Khách tự do'
          ? 'Đã thiết lập tài khoản Khách tự do!'
          : `Đã lưu trường ${affiliation} tự động cho tài khoản!`
      );
    } finally {
      setSavingAffiliation(false);
    }
  };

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

      const updatedWalkMinutes = { ...eatery.walkMinutes };
      (['FTU', 'DAV', 'VYA'] as CampusId[]).forEach((gate) => {
        const reports = eateryReviews.filter(
          (r) => r.walkFromGate === gate && typeof r.estimatedWalkMinutes === 'number'
        );
        if (reports.length > 0) {
          const sum = reports.reduce((acc, r) => acc + (r.estimatedWalkMinutes || 0), 0);
          updatedWalkMinutes[gate] = Math.round(
            (eatery.walkMinutes[gate] + sum) / (1 + reports.length)
          );
        }
      });

      return {
        ...eatery,
        walkMinutes: updatedWalkMinutes,
        hygieneScore: Number(hygieneAvg.toFixed(1)),
        speedScore: Number(speedAvg.toFixed(1)),
        overallScore: Number(overallAvg.toFixed(1)),
        reviewCount: eateryReviews.length,
        hasWarningAlert: eatery.hasWarningAlert || hasCommunityWarning,
      };
    });
  }, [communityEateries, allReviews]);

  const visibleEateries = useMemo(() => {
    return allEateries.filter((e) => {
      if (!e.isCommunityAdded) return true;
      const status = e.verificationStatus || 'verified';
      if (status === 'verified') return true;
      if (isAdmin) return true;
      if (status === 'pending' && user && e.authorUid === user.uid) return true;
      return false;
    });
  }, [allEateries, isAdmin, user]);

  const adminAlertCount = useMemo(() => {
    if (!isAdmin) return 0;
    const pendingEateries = communityEateries.filter(
      (e) => e.verificationStatus === 'pending'
    ).length;
    const openFlags = adminFlags.filter((f) => f.status === 'open').length;
    return pendingEateries + openFlags;
  }, [isAdmin, communityEateries, adminFlags]);

  const bookmarkedSet = useMemo(
    () => new Set(bookmarks.map((b) => b.eateryId)),
    [bookmarks]
  );

  const filteredEateries = useMemo(() => {
    const qNorm = normalizeSearchText(searchQuery);
    const list = visibleEateries.filter((e) => {
      if (selectedCategory !== 'Tất cả' && e.category !== selectedCategory) return false;
      if (filterOpenNow && !getEateryOpenStatus(e, deviceNow).isOpen) return false;
      if (filterUnder25k && e.priceMin > 25000) return false;
      if (filterUnder5Min && e.walkMinutes[activeCampus] > 5) return false;
      if (filterAC && !e.hasAC) return false;
      if (filterHygiene4 && e.hygieneScore < 4.0) return false;
      if (filterFastTakeaway && !e.isFastTakeaway) return false;
      if (filterQuietNow) {
        const eff = getEffectiveEateryBusyness(
          e,
          selectedHour,
          deviceDefaultHour,
          crowdCheckins[e.id],
          nowMs
        );
        if (eff.level === 'Quá tải') return false;
      }

      if (qNorm) {
        const hay = normalizeSearchText(
          `${e.name} ${e.address} ${e.areaZone} ${e.signatureDish} ${e.category} ${e.menuItems
            .map((m) => `${m.name} ${m.note || ''}`)
            .join(' ')}`
        );
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'nearest') return a.walkMinutes[activeCampus] - b.walkMinutes[activeCampus];
      if (sortBy === 'cheapest') return a.priceMin - b.priceMin;
      return b.hygieneScore - a.hygieneScore;
    });
  }, [
    visibleEateries,
    crowdCheckins,
    searchQuery,
    selectedCategory,
    filterOpenNow,
    filterUnder25k,
    filterUnder5Min,
    filterAC,
    filterHygiene4,
    filterFastTakeaway,
    filterQuietNow,
    activeCampus,
    selectedHour,
    deviceDefaultHour,
    deviceNow,
    nowMs,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedCategory !== 'Tất cả' ? 1 : 0) +
    (filterOpenNow ? 1 : 0) +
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
    setFilterOpenNow(false);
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
    } catch (error: unknown) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/unauthorized-domain') {
        showToast(
          `Tên miền ${window.location.hostname} chưa được thêm vào Authorized domains trong Firebase Authentication.`
        );
      } else if (code === 'auth/popup-blocked') {
        showToast('Trình duyệt đang chặn cửa sổ đăng nhập Google. Vui lòng cho phép pop-up.');
      } else {
        showToast('Không thể hoàn tất đăng nhập Google. Vui lòng thử lại.');
      }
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

  const detailEatery = useMemo(
    () => allEateries.find((e) => e.id === detailEateryId) || null,
    [allEateries, detailEateryId]
  );

  const detailReviews = useMemo(
    () => (detailEatery ? allReviews.filter((r) => r.eateryId === detailEatery.id) : []),
    [allReviews, detailEatery]
  );

  if (user && isAdmin && adminPageOpen) {
    return (
      <>
        <AdminPage
          user={user}
          isMainAdmin={isMainAdmin}
          eateries={allEateries}
          reviews={allReviews}
          flags={adminFlags}
          users={adminUsers}
          activeCampus={activeCampus}
          onBack={() => setAdminPageOpen(false)}
          onSignOut={handleSignOut}
          onOpenEatery={(eatery) => {
            setAdminPageOpen(false);
            setSelectedMapEateryId(eatery.id);
            setDetailEateryId(eatery.id);
          }}
          onEditEatery={(eatery) => {
            setEditingEatery(eatery);
            setActiveSection('contribute');
          }}
          onNotify={showToast}
        />

        {toastMsg && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-[#1C1917] text-white text-xs font-medium shadow-lg"
          >
            {toastMsg}
          </div>
        )}

        {activeSection === 'contribute' && (
          <ContributeModal
            user={user}
            editingEatery={editingEatery}
            isAdmin={isAdmin}
            onClose={() => {
              setEditingEatery(null);
              setActiveSection('explore');
            }}
            onSignIn={handleSignIn}
            onEateryCreated={(id) => {
              setEditingEatery(null);
              setSelectedMapEateryId(id);
              setActiveSection('explore');
              showToast('Đã đăng tải và xác minh quán mới lên bản đồ Chùa Láng!');
            }}
            onEateryUpdated={(id) => {
              setEditingEatery(null);
              setSelectedMapEateryId(id);
              setActiveSection('explore');
              showToast('Đã cập nhật thông tin & vị trí ghim quán!');
            }}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <Navbar
        activeSection={activeSection}
        onNavigate={(section) => {
          if (section === 'contribute') setEditingEatery(null);
          setActiveSection(section);
        }}
        bookmarkCount={bookmarks.length}
        user={user}
        userAffiliation={userAffiliation}
        authLoading={!authReady}
        isAdmin={isAdmin}
        adminAlertCount={adminAlertCount}
        onOpenAdmin={() => setAdminPageOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {user && accountStatus !== 'active' && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 sm:px-6 py-2.5 text-xs text-[#991B1B]">
          <div className="max-w-[1440px] mx-auto flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0 text-[#B91C1C]" />
            <span>
              {accountStatus === 'banned'
                ? 'Tài khoản của bạn đang bị khóa bởi Admin nên không thể đăng bài, bình chọn hoặc gắn cờ.'
                : 'Tài khoản của bạn đang bị hạn chế đăng quán, viết bình luận và check-in đông đúc bởi Admin.'}
            </span>
          </div>
        </div>
      )}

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
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeCampus === cid
                        ? 'bg-white text-[#EE3E2B] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <img
                      src={CAMPUSES[cid].logoUrl}
                      alt=""
                      className="w-4 h-4 rounded-full object-contain bg-white shrink-0"
                    />
                    <span>{CAMPUSES[cid].shortName}</span>
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline text-xs text-[#57534E]">
                {CAMPUSES[activeCampus].fullName}
              </span>
            </div>

            <div className="flex items-center flex-1 lg:max-w-md">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#8C847B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm món ăn (bún chả, xôi...), tên quán, ngõ..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                />
              </div>
            </div>
          </div>

          {/* Row 2: Hyper-local Student Filter Toggles + Category Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Primary Highlighted Filters (Warm Basil Green -> Warm Tomato Red when active) */}
              <button
                type="button"
                aria-pressed={filterOpenNow}
                onClick={() => setFilterOpenNow((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterOpenNow
                    ? 'bg-[#EE3E2B] text-white border-[#C82817] ring-2 ring-[#EE3E2B]/25 shadow-sm'
                    : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431] shadow-xs'
                }`}
              >
                {filterOpenNow && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>Đang mở cửa</span>
              </button>
              <button
                type="button"
                aria-pressed={filterQuietNow}
                onClick={() => setFilterQuietNow((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterQuietNow
                    ? 'bg-[#EE3E2B] text-white border-[#C82817] ring-2 ring-[#EE3E2B]/25 shadow-sm'
                    : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431] shadow-xs'
                }`}
              >
                {filterQuietNow && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>Né quán quá tải</span>
              </button>
              <button
                type="button"
                aria-pressed={filterUnder5Min}
                onClick={() => setFilterUnder5Min((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterUnder5Min
                    ? 'bg-[#EE3E2B] text-white border-[#C82817] ring-2 ring-[#EE3E2B]/25 shadow-sm'
                    : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431] shadow-xs'
                }`}
              >
                {filterUnder5Min && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>Đi bộ ≤ 5 phút</span>
              </button>
              <button
                type="button"
                aria-pressed={filterUnder25k}
                onClick={() => setFilterUnder25k((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  filterUnder25k
                    ? 'bg-[#EE3E2B] text-white border-[#C82817] ring-2 ring-[#EE3E2B]/25 shadow-sm'
                    : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431] shadow-xs'
                }`}
              >
                {filterUnder25k && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span>Suất dưới 25k</span>
              </button>

              <span className="hidden sm:inline-block w-px h-6 bg-[#E5DFD7] mx-1" aria-hidden="true" />

              {/* Secondary Warm Cream Filters */}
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
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Eatery List (below map on mobile, left column on desktop) */}
          <div
            className={`${
              mobileViewMode === 'list' ? 'block' : 'hidden'
            } order-2 lg:order-1 lg:block lg:col-span-7 space-y-4`}
          >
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
                    deviceDefaultHour={deviceDefaultHour}
                    deviceNow={deviceNow}
                    liveCheckin={crowdCheckins[eatery.id]}
                    nowMs={nowMs}
                    matchedMenuDish={
                      searchQuery.trim() ? findMatchedMenuDish(eatery, searchQuery) : null
                    }
                    isSelected={selectedMapEateryId === eatery.id}
                    isBookmarked={bookmarkedSet.has(eatery.id)}
                    onSelect={(e) => setSelectedMapEateryId(e.id)}
                    onOpenDetail={(e) => {
                      setSelectedMapEateryId(e.id);
                      setDetailEateryId(e.id);
                    }}
                    onToggleBookmark={handleToggleBookmark}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Interactive Chùa Láng Map (top on mobile, sticky right column on desktop) */}
          <aside className="block order-1 lg:order-2 lg:col-span-5 lg:sticky lg:top-20">
            <ChuaLangMap
              eateries={filteredEateries}
              activeCampus={activeCampus}
              onSelectCampus={setActiveCampus}
              selectedHour={selectedHour}
              deviceDefaultHour={deviceDefaultHour}
              deviceClockText={deviceClockText}
              deviceNow={deviceNow}
              nowMs={nowMs}
              liveCheckinsByEatery={crowdCheckins}
              onHourChange={setSelectedHour}
              selectedEateryId={selectedMapEateryId}
              onSelectEatery={(e) => setSelectedMapEateryId(e.id)}
              onOpenDetail={(e) => setDetailEateryId(e.id)}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              filterOpenNow={filterOpenNow}
              onToggleOpenNow={() => setFilterOpenNow((v) => !v)}
              filterQuietNow={filterQuietNow}
              onToggleQuietNow={() => setFilterQuietNow((v) => !v)}
              filterUnder5Min={filterUnder5Min}
              onToggleUnder5Min={() => setFilterUnder5Min((v) => !v)}
              filterUnder25k={filterUnder25k}
              onToggleUnder25k={() => setFilterUnder25k((v) => !v)}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              onResetFilters={resetAllFilters}
              mobileMapActive={mobileViewMode === 'map'}
              onSwitchToList={() => setMobileViewMode('list')}
            />
          </aside>
        </div>
      </main>

      {/* Sticky Mobile Button to Toggle Map View */}
      {mobileViewMode === 'list' && activeSection === 'explore' && !detailEatery && !adminPageOpen && (
        <button
          type="button"
          onClick={() => {
            setMobileViewMode('map');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="lg:hidden fixed bottom-5 left-1/2 -translate-x-1/2 z-30 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#1C1917] text-white text-xs font-bold shadow-xl border border-white/15 hover:bg-[#332E2A] active:scale-[0.98] transition-all cursor-pointer"
        >
          <MapIcon className="w-4 h-4 text-[#EE3E2B]" />
          <span>Xem bản đồ ({filteredEateries.length})</span>
        </button>
      )}

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5DFD7] bg-white mt-8 pb-20 lg:pb-0">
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
              Đăng tải quán
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      {user && profileChecked && (!userAffiliation || forceOnboardingOpen) && (
        <SchoolOnboardingModal
          userName={user.displayName}
          saving={savingAffiliation}
          onConfirm={handleSaveAffiliation}
        />
      )}

      {detailEatery && (
        <EateryDetailModal
          eatery={detailEatery}
          activeCampus={activeCampus}
          selectedHour={selectedHour}
          deviceDefaultHour={deviceDefaultHour}
          nowMs={nowMs}
          liveCheckin={crowdCheckins[detailEatery.id]}
          reviews={detailReviews}
          votedReviewIds={votedReviewIds}
          flaggedKeys={myFlaggedKeys}
          isBookmarked={bookmarkedSet.has(detailEatery.id)}
          user={user}
          userAffiliation={userAffiliation}
          onClose={() => setDetailEateryId(null)}
          onToggleBookmark={handleToggleBookmark}
          onEditEatery={(eateryToEdit) => {
            setEditingEatery(eateryToEdit);
            setActiveSection('contribute');
          }}
          onSignIn={handleSignIn}
          onRequireSchoolSelection={() => setForceOnboardingOpen(true)}
          onNotify={showToast}
        />
      )}

      {activeSection === 'decide' && (
        <DecideForMeModal
          eateries={visibleEateries}
          activeCampus={activeCampus}
          selectedHour={selectedHour}
          deviceDefaultHour={deviceDefaultHour}
          deviceNow={deviceNow}
          deviceClockText={deviceClockText}
          nowMs={nowMs}
          liveCheckinsByEatery={crowdCheckins}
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
          editingEatery={editingEatery}
          isAdmin={isAdmin}
          onClose={() => {
            setEditingEatery(null);
            setActiveSection('explore');
          }}
          onSignIn={handleSignIn}
          onEateryCreated={(id) => {
            setEditingEatery(null);
            setSelectedMapEateryId(id);
            setActiveSection('explore');
            showToast(
              isAdmin
                ? 'Đã đăng tải và xác minh quán mới lên bản đồ Chùa Láng!'
                : 'Đã gửi quán mới! Quán đang chờ Admin xác minh.'
            );
          }}
          onEateryUpdated={(id) => {
            setEditingEatery(null);
            setSelectedMapEateryId(id);
            setActiveSection('explore');
            showToast(
              isAdmin
                ? 'Đã cập nhật thông tin & vị trí ghim quán!'
                : 'Đã cập nhật quán và gửi lại cho Admin xác minh.'
            );
          }}
        />
      )}

      {user && profileModalOpen && (
        <UserProfileModal
          user={user}
          userAffiliation={userAffiliation}
          userRole={isMainAdmin ? 'main_admin' : userRole}
          eateries={allEateries}
          activeCampus={activeCampus}
          onClose={() => setProfileModalOpen(false)}
          onOpenEatery={(eatery) => {
            setSelectedMapEateryId(eatery.id);
            setDetailEateryId(eatery.id);
          }}
          onEditEatery={(eatery) => {
            setProfileModalOpen(false);
            setEditingEatery(eatery);
            setActiveSection('contribute');
          }}
          onOpenContribute={() => {
            setEditingEatery(null);
            setActiveSection('contribute');
          }}
          onOpenAdmin={isAdmin ? () => setAdminPageOpen(true) : undefined}
          onChangeSchool={() => setForceOnboardingOpen(true)}
          onSignOut={handleSignOut}
          onNotify={showToast}
        />
      )}
    </div>
  );
}
