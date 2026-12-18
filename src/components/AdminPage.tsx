import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Camera,
  CheckCircle2,
  Crown,
  ExternalLink,
  FileText,
  Flag,
  LogOut,
  MapPin,
  MessageSquareText,
  Pencil,
  Search,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Star,
  Store,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AccountStatus,
  CampusId,
  CAMPUSES,
  Eatery,
  EateryVerificationStatus,
  FlagReport,
  formatPriceVnd,
  formatWalkMinutesLabel,
  ManagedUserProfile,
  ReviewItem,
  UserAffiliation,
} from '../data/chuaLangData';
import {
  adminUpdateUserAccount,
  deleteMyEatery,
  deleteMyReview,
  moderateEatery,
  updateFlagStatus,
} from '../services/langFoodService';

interface AdminPageProps {
  user: User;
  isMainAdmin: boolean;
  eateries: Eatery[];
  reviews: ReviewItem[];
  flags: FlagReport[];
  users: ManagedUserProfile[];
  activeCampus: CampusId;
  onBack: () => void;
  onSignOut: () => void;
  onOpenEatery: (eatery: Eatery) => void;
  onEditEatery: (eatery: Eatery) => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'eateries' | 'flags' | 'comments' | 'accounts';
type EateryModFilter = 'pending' | 'flagged' | 'verified' | 'rejected' | 'all';
type CommentModFilter = 'all' | 'flagged' | 'negative' | 'positive';
type AccountModFilter = 'all' | 'admins' | 'restricted';

export const AdminPage: React.FC<AdminPageProps> = ({
  user,
  isMainAdmin,
  eateries,
  reviews,
  flags,
  users,
  activeCampus,
  onBack,
  onSignOut,
  onOpenEatery,
  onEditEatery,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('eateries');
  const [eateryFilter, setEateryFilter] = useState<EateryModFilter>('pending');
  const [commentFilter, setCommentFilter] = useState<CommentModFilter>('all');
  const [flagStatusFilter, setFlagStatusFilter] = useState<'open' | 'all'>('open');
  const [accountFilter, setAccountFilter] = useState<AccountModFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rejectingEateryId, setRejectingEateryId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState<string>('');

  const eateryMap = useMemo(() => {
    const map = new Map<string, Eatery>();
    eateries.forEach((e) => map.set(e.id, e));
    return map;
  }, [eateries]);

  const userMap = useMemo(() => {
    const map = new Map<string, ManagedUserProfile>();
    users.forEach((u) => map.set(u.uid, u));
    return map;
  }, [users]);

  const openFlagsByTarget = useMemo(() => {
    const map = new Map<string, FlagReport[]>();
    flags.forEach((f) => {
      if (f.status !== 'open') return;
      const key = `${f.targetType}:${f.targetId}`;
      const prev = map.get(key) || [];
      prev.push(f);
      map.set(key, prev);
    });
    return map;
  }, [flags]);

  const communityEateries = useMemo(
    () => eateries.filter((e) => e.isCommunityAdded),
    [eateries]
  );

  const liveReviews = useMemo(() => reviews.filter((r) => !r.isSeed), [reviews]);

  const pendingEateryCount = useMemo(
    () => communityEateries.filter((e) => e.verificationStatus === 'pending').length,
    [communityEateries]
  );

  const openFlagCount = useMemo(
    () => flags.filter((f) => f.status === 'open').length,
    [flags]
  );

  const adminUserCount = useMemo(
    () => users.filter((u) => u.role === 'main_admin' || u.role === 'admin').length,
    [users]
  );

  const userActivityCounts = useMemo(() => {
    const revCounts = new Map<string, number>();
    const eatCounts = new Map<string, number>();
    liveReviews.forEach((r) => {
      revCounts.set(r.authorUid, (revCounts.get(r.authorUid) || 0) + 1);
    });
    communityEateries.forEach((e) => {
      if (e.authorUid) {
        eatCounts.set(e.authorUid, (eatCounts.get(e.authorUid) || 0) + 1);
      }
    });
    return { revCounts, eatCounts };
  }, [liveReviews, communityEateries]);

  const normQuery = searchQuery.trim().toLowerCase();

  const filteredCommunityEateries = useMemo(() => {
    return communityEateries.filter((e) => {
      const openFlags = openFlagsByTarget.get(`eatery:${e.id}`)?.length || 0;
      if (eateryFilter === 'pending' && e.verificationStatus !== 'pending') return false;
      if (eateryFilter === 'verified' && e.verificationStatus !== 'verified') return false;
      if (eateryFilter === 'rejected' && e.verificationStatus !== 'rejected') return false;
      if (eateryFilter === 'flagged' && openFlags === 0) return false;

      if (normQuery) {
        const owner = e.authorUid ? userMap.get(e.authorUid) : undefined;
        const hay = `${e.name} ${e.address} ${e.areaZone} ${e.signatureDish} ${owner?.displayName || ''} ${owner?.email || ''}`.toLowerCase();
        if (!hay.includes(normQuery)) return false;
      }
      return true;
    });
  }, [communityEateries, eateryFilter, openFlagsByTarget, normQuery, userMap]);

  const filteredFlags = useMemo(() => {
    return flags
      .filter((f) => {
        if (flagStatusFilter === 'open' && f.status !== 'open') return false;
        if (normQuery) {
          const hay = `${f.targetTitle} ${f.reason} ${f.reporterName} ${f.reporterEmail || ''}`.toLowerCase();
          if (!hay.includes(normQuery)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.status === 'open' && b.status !== 'open') return -1;
        if (a.status !== 'open' && b.status === 'open') return 1;
        return 0;
      });
  }, [flags, flagStatusFilter, normQuery]);

  const filteredComments = useMemo(() => {
    return liveReviews.filter((r) => {
      const openFlags = openFlagsByTarget.get(`review:${r.id}`)?.length || 0;
      const isNegative = r.isWarning || r.overallRating <= 3 || r.hygieneRating <= 3;
      if (commentFilter === 'flagged' && openFlags === 0) return false;
      if (commentFilter === 'negative' && !isNegative) return false;
      if (commentFilter === 'positive' && isNegative) return false;

      if (normQuery) {
        const targetEatery = eateryMap.get(r.eateryId);
        const hay = `${r.authorName} ${r.comment} ${r.recommendedDish || ''} ${targetEatery?.name || ''}`.toLowerCase();
        if (!hay.includes(normQuery)) return false;
      }
      return true;
    });
  }, [liveReviews, commentFilter, openFlagsByTarget, normQuery, eateryMap]);

  const filteredUsers = useMemo(() => {
    const rolePriority = { main_admin: 0, admin: 1, user: 2 } as const;
    return [...users]
      .filter((u) => {
        if (accountFilter === 'admins' && u.role === 'user') return false;
        if (accountFilter === 'restricted' && u.accountStatus === 'active') return false;
        if (!normQuery) return true;
        const hay = `${u.displayName} ${u.email} ${u.affiliation} ${u.accountStatus} ${u.role}`.toLowerCase();
        return hay.includes(normQuery);
      })
      .sort((a, b) => rolePriority[a.role] - rolePriority[b.role]);
  }, [users, accountFilter, normQuery]);

  const handleVerifyEatery = async (
    eatery: Eatery,
    status: EateryVerificationStatus,
    note?: string
  ) => {
    setBusyId(eatery.id);
    try {
      await moderateEatery(eatery.id, status, note ?? '');
      setRejectingEateryId(null);
      setRejectNote('');
      onNotify(
        status === 'verified'
          ? `Đã xác minh quán "${eatery.name}".`
          : `Đã từ chối duyệt quán "${eatery.name}".`
      );
    } catch {
      onNotify('Không thể cập nhật trạng thái duyệt quán.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEateryAdmin = async (eatery: Eatery) => {
    setBusyId(eatery.id);
    try {
      await deleteMyEatery(eatery.id);
      const relatedFlags = openFlagsByTarget.get(`eatery:${eatery.id}`) || [];
      await Promise.all(
        relatedFlags.map((f) => updateFlagStatus(f.id, 'resolved', 'Admin đã xóa quán.'))
      );
      setConfirmDeleteId(null);
      onNotify(`Đã xóa quán "${eatery.name}" khỏi hệ thống.`);
    } catch {
      onNotify('Không thể xóa quán lúc này.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteReviewAdmin = async (reviewId: string) => {
    setBusyId(reviewId);
    try {
      await deleteMyReview(reviewId);
      const relatedFlags = openFlagsByTarget.get(`review:${reviewId}`) || [];
      await Promise.all(
        relatedFlags.map((f) =>
          updateFlagStatus(f.id, 'resolved', 'Admin đã xóa bình luận.')
        )
      );
      setConfirmDeleteId(null);
      onNotify('Đã xóa bình luận khỏi hệ thống.');
    } catch {
      onNotify('Không thể xóa bình luận lúc này.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveFlag = async (flag: FlagReport, nextStatus: 'resolved' | 'dismissed') => {
    setBusyId(flag.id);
    try {
      await updateFlagStatus(flag.id, nextStatus);
      onNotify(
        nextStatus === 'resolved' ? 'Đã đánh dấu xử lý xong báo cáo.' : 'Đã bỏ qua báo cáo.'
      );
    } catch {
      onNotify('Không thể cập nhật trạng thái báo cáo.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFlaggedTarget = async (flag: FlagReport) => {
    setBusyId(flag.id);
    try {
      if (flag.targetType === 'review') {
        await deleteMyReview(flag.targetId);
      } else {
        await deleteMyEatery(flag.targetId);
      }
      await updateFlagStatus(flag.id, 'resolved', 'Admin đã xóa nội dung bị báo cáo.');
      setConfirmDeleteId(null);
      onNotify('Đã xóa nội dung bị gắn cờ và đóng báo cáo.');
    } catch {
      onNotify('Nội dung có thể đã được gỡ trước đó hoặc không thể xóa.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateUserStatus = async (
    targetUser: ManagedUserProfile,
    nextStatus: AccountStatus
  ) => {
    if (targetUser.uid === user.uid || targetUser.role === 'main_admin') {
      onNotify('Không thể thay đổi trạng thái khóa trên tài khoản Main Admin.');
      return;
    }
    if (!isMainAdmin && targetUser.role !== 'user') {
      onNotify('Chỉ Main Admin mới có quyền điều chỉnh tài khoản Admin khác.');
      return;
    }
    setBusyId(targetUser.uid);
    try {
      await adminUpdateUserAccount(targetUser.uid, { accountStatus: nextStatus });
      const label =
        nextStatus === 'active'
          ? 'Hoạt động'
          : nextStatus === 'muted'
          ? 'Hạn chế đăng'
          : 'Đã khóa';
      onNotify(`Đã chuyển tài khoản "${targetUser.displayName}" sang trạng thái ${label}.`);
    } catch {
      onNotify('Không thể cập nhật trạng thái tài khoản.');
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateUserAffiliation = async (
    targetUser: ManagedUserProfile,
    affiliation: UserAffiliation
  ) => {
    if (!isMainAdmin && targetUser.role !== 'user') {
      onNotify('Chỉ Main Admin mới có quyền chỉnh sửa tài khoản Admin khác.');
      return;
    }
    setBusyId(targetUser.uid);
    try {
      await adminUpdateUserAccount(targetUser.uid, { affiliation });
      onNotify(`Đã cập nhật trường ${affiliation} cho "${targetUser.displayName}".`);
    } catch {
      onNotify('Không thể cập nhật trường của tài khoản.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAdminRole = async (
    targetUser: ManagedUserProfile,
    nextRole: 'admin' | 'user'
  ) => {
    if (!isMainAdmin) {
      onNotify('Chỉ Main Admin mới có quyền cấp hoặc thu hồi quyền Admin.');
      return;
    }
    if (targetUser.uid === user.uid || targetUser.role === 'main_admin') {
      onNotify('Không thể thay đổi quyền của Main Admin.');
      return;
    }
    setBusyId(targetUser.uid);
    try {
      await adminUpdateUserAccount(targetUser.uid, { role: nextRole });
      onNotify(
        nextRole === 'admin'
          ? `Đã cấp quyền Admin cho "${targetUser.displayName}".`
          : `Đã thu hồi quyền Admin của "${targetUser.displayName}".`
      );
    } catch {
      onNotify('Không thể cập nhật quyền Admin lúc này.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1917] flex flex-col">
      {/* Full-Screen Admin Header */}
      <header className="sticky top-0 z-40 bg-[#1C1917] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span>Quay lại trang chính</span>
            </button>

            <span className="hidden sm:inline-block w-px h-6 bg-white/15" aria-hidden="true" />

            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-[#EE3E2B] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="font-display text-sm sm:text-base font-extrabold truncate">
                    Trang Admin ChuaLangEats
                  </h1>
                  {isMainAdmin ? (
                    <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FBBF24] text-[#1C1917] text-[10px] font-extrabold uppercase tracking-wide shrink-0">
                      <Crown className="w-3 h-3" />
                      Main Admin
                    </span>
                  ) : (
                    <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2D6A3E] text-white text-[10px] font-bold uppercase tracking-wide shrink-0">
                      <ShieldCheck className="w-3 h-3" />
                      Admin
                    </span>
                  )}
                </div>
                <p className="hidden sm:block text-[11px] text-[#D6CFC4] truncate">
                  Kiểm duyệt quán ăn, báo cáo gắn cờ, bình luận & phân quyền tài khoản
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex flex-col items-end leading-tight text-right">
              <span className="text-xs font-semibold text-white truncate max-w-[180px]">
                {user.displayName || 'Admin'}
              </span>
              <span className="text-[11px] text-[#D6CFC4] truncate max-w-[200px]">
                {user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Full-Width Admin Dashboard Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Top Summary Overview Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('eateries');
              setEateryFilter('pending');
              setConfirmDeleteId(null);
            }}
            className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
              activeTab === 'eateries'
                ? 'border-[#EE3E2B] ring-2 ring-[#EE3E2B]/15'
                : 'border-[#E5DFD7] hover:border-[#D6CFC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
              <span>Quán chờ xác minh</span>
              <Store className="w-4 h-4 text-[#D97706]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-[#1C1917] tabular-nums">
                {pendingEateryCount}
              </span>
              <span className="text-[11px] text-[#78716C] tabular-nums">
                / {communityEateries.length} quán cộng đồng
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('flags');
              setFlagStatusFilter('open');
              setConfirmDeleteId(null);
            }}
            className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
              activeTab === 'flags'
                ? 'border-[#EE3E2B] ring-2 ring-[#EE3E2B]/15'
                : 'border-[#E5DFD7] hover:border-[#D6CFC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
              <span>Báo cáo đang mở</span>
              <Flag className="w-4 h-4 text-[#EE3E2B]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-[#1C1917] tabular-nums">
                {openFlagCount}
              </span>
              <span className="text-[11px] text-[#78716C] tabular-nums">
                / {flags.length} tổng báo cáo
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('comments');
              setConfirmDeleteId(null);
            }}
            className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
              activeTab === 'comments'
                ? 'border-[#EE3E2B] ring-2 ring-[#EE3E2B]/15'
                : 'border-[#E5DFD7] hover:border-[#D6CFC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
              <span>Bình luận cộng đồng</span>
              <MessageSquareText className="w-4 h-4 text-[#2D6A3E]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-[#1C1917] tabular-nums">
                {liveReviews.length}
              </span>
              <span className="text-[11px] text-[#78716C]">Tự động xác minh</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('accounts');
              setConfirmDeleteId(null);
            }}
            className={`text-left p-4 rounded-xl border bg-white transition-colors cursor-pointer ${
              activeTab === 'accounts'
                ? 'border-[#EE3E2B] ring-2 ring-[#EE3E2B]/15'
                : 'border-[#E5DFD7] hover:border-[#D6CFC4]'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[#57534E]">
              <span>Tài khoản & Phân quyền</span>
              <Users className="w-4 h-4 text-[#1C1917]" />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold text-[#1C1917] tabular-nums">
                {users.length}
              </span>
              <span className="text-[11px] text-[#78716C] tabular-nums">
                · {adminUserCount} admin
              </span>
            </div>
          </button>
        </section>

        {/* Full-Page Split Sidebar + Workspace */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Navigation Sidebar on Desktop / Horizontal Tabs on Mobile */}
          <aside className="w-full lg:w-64 shrink-0 bg-white border border-[#E5DFD7] rounded-xl p-2.5 lg:sticky lg:top-20">
            <div className="flex lg:flex-col gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('eateries');
                  setConfirmDeleteId(null);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'eateries'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Store className="w-4 h-4 shrink-0" />
                  <span>Quán ăn cập nhật</span>
                </span>
                <span
                  className={`px-1.5 py-px rounded text-[11px] font-mono tabular-nums ${
                    pendingEateryCount > 0
                      ? 'bg-[#EE3E2B] text-white'
                      : activeTab === 'eateries'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F2EEE9] text-[#57534E]'
                  }`}
                >
                  {pendingEateryCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('flags');
                  setConfirmDeleteId(null);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'flags'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Flag className="w-4 h-4 shrink-0" />
                  <span>Báo cáo gắn cờ</span>
                </span>
                <span
                  className={`px-1.5 py-px rounded text-[11px] font-mono tabular-nums ${
                    openFlagCount > 0
                      ? 'bg-[#EE3E2B] text-white'
                      : activeTab === 'flags'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F2EEE9] text-[#57534E]'
                  }`}
                >
                  {openFlagCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('comments');
                  setConfirmDeleteId(null);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'comments'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <MessageSquareText className="w-4 h-4 shrink-0" />
                  <span>Bình luận</span>
                </span>
                <span
                  className={`px-1.5 py-px rounded text-[11px] font-mono tabular-nums ${
                    activeTab === 'comments'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F2EEE9] text-[#57534E]'
                  }`}
                >
                  {liveReviews.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('accounts');
                  setConfirmDeleteId(null);
                }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === 'accounts'
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Users className="w-4 h-4 shrink-0" />
                  <span>Tài khoản</span>
                </span>
                <span
                  className={`px-1.5 py-px rounded text-[11px] font-mono tabular-nums ${
                    activeTab === 'accounts'
                      ? 'bg-white/15 text-white'
                      : 'bg-[#F2EEE9] text-[#57534E]'
                  }`}
                >
                  {users.length}
                </span>
              </button>
            </div>

            <div className="hidden lg:block mt-3 pt-3 border-t border-[#E5DFD7] px-2 text-[11px] text-[#57534E] leading-relaxed">
              {isMainAdmin ? (
                <span>
                  Bạn là <strong className="text-[#1C1917]">Main Admin</strong> — có toàn quyền kiểm duyệt và cấp/thu hồi quyền Admin cho tài khoản khác.
                </span>
              ) : (
                <span>
                  Bạn đang dùng quyền <strong className="text-[#1C1917]">Admin</strong>. Chỉ Main Admin mới có thể cấp hoặc thu hồi quyền Admin.
                </span>
              )}
            </div>
          </aside>

          {/* Right Main Moderation Panel */}
          <section className="flex-1 min-w-0 w-full space-y-4">
            {/* Panel Header: Sub-filters + Search */}
            <div className="bg-white border border-[#E5DFD7] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {activeTab === 'eateries' &&
                  (
                    [
                      { id: 'pending', label: `Chờ duyệt (${pendingEateryCount})` },
                      { id: 'flagged', label: 'Bị gắn cờ' },
                      { id: 'verified', label: 'Đã xác minh' },
                      { id: 'rejected', label: 'Bị từ chối' },
                      { id: 'all', label: `Tất cả (${communityEateries.length})` },
                    ] as { id: EateryModFilter; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEateryFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer transition-colors ${
                        eateryFilter === opt.id
                          ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                          : 'bg-[#FAF8F5] text-[#57534E] border-[#E5DFD7] hover:text-[#1C1917]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                {activeTab === 'flags' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setFlagStatusFilter('open')}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        flagStatusFilter === 'open'
                          ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                          : 'bg-[#FAF8F5] text-[#57534E] border-[#E5DFD7]'
                      }`}
                    >
                      Đang mở ({openFlagCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFlagStatusFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        flagStatusFilter === 'all'
                          ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                          : 'bg-[#FAF8F5] text-[#57534E] border-[#E5DFD7]'
                      }`}
                    >
                      Tất cả báo cáo ({flags.length})
                    </button>
                  </>
                )}

                {activeTab === 'comments' &&
                  (
                    [
                      { id: 'all', label: `Tất cả (${liveReviews.length})` },
                      { id: 'flagged', label: 'Bị gắn cờ' },
                      { id: 'positive', label: 'Tích cực' },
                      { id: 'negative', label: 'Tiêu cực' },
                    ] as { id: CommentModFilter; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCommentFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        commentFilter === opt.id
                          ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                          : 'bg-[#FAF8F5] text-[#57534E] border-[#E5DFD7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}

                {activeTab === 'accounts' &&
                  (
                    [
                      { id: 'all', label: `Tất cả (${users.length})` },
                      { id: 'admins', label: `Admin (${adminUserCount})` },
                      { id: 'restricted', label: 'Đang hạn chế / khóa' },
                    ] as { id: AccountModFilter; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAccountFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                        accountFilter === opt.id
                          ? 'bg-[#EE3E2B] text-white border-[#EE3E2B]'
                          : 'bg-[#FAF8F5] text-[#57534E] border-[#E5DFD7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
              </div>

              <div className="relative w-full md:w-72">
                <Search className="w-4 h-4 text-[#8C847B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên quán, email, bình luận..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                />
              </div>
            </div>

            {/* TAB 1: EATERIES VERIFICATION */}
            {activeTab === 'eateries' && (
              filteredCommunityEateries.length === 0 ? (
                <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-12 text-center space-y-2">
                  <Store className="w-8 h-8 text-[#A8A095] mx-auto" />
                  <p className="font-display text-sm font-bold text-[#1C1917]">
                    Không có quán ăn nào trong mục này
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Khi sinh viên đăng tải hoặc cập nhật quán, quán sẽ xuất hiện tại đây để Admin xác minh.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredCommunityEateries.map((eatery) => {
                    const owner = eatery.authorUid ? userMap.get(eatery.authorUid) : undefined;
                    const itemFlags = openFlagsByTarget.get(`eatery:${eatery.id}`) || [];
                    const isBusy = busyId === eatery.id;
                    const isConfirmDelete = confirmDeleteId === eatery.id;
                    const isRejecting = rejectingEateryId === eatery.id;
                    const foodCount = eatery.foodImages?.length || 0;
                    const menuCount = eatery.menuImages?.length || 0;

                    return (
                      <div
                        key={eatery.id}
                        className={`bg-white rounded-xl border p-4 sm:p-5 space-y-3 ${
                          itemFlags.length > 0
                            ? 'border-[#EE3E2B]/60'
                            : eatery.verificationStatus === 'pending'
                            ? 'border-[#D97706]/55'
                            : 'border-[#E5DFD7]'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row gap-4">
                          {eatery.imageUrl ? (
                            <img
                              src={eatery.imageUrl}
                              alt={eatery.name}
                              className="w-full sm:w-32 h-32 sm:h-28 rounded-lg object-cover border border-[#E5DFD7] shrink-0"
                            />
                          ) : (
                            <div className="w-full sm:w-32 h-28 rounded-lg bg-[#FAF8F5] border border-[#E5DFD7] flex flex-col items-center justify-center text-[#A8A095] shrink-0">
                              <Store className="w-6 h-6" />
                              <span className="text-[10px] mt-1">Chưa có ảnh</span>
                            </div>
                          )}

                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h3 className="font-display text-base font-bold text-[#1C1917]">
                                    {eatery.name}
                                  </h3>
                                  {eatery.verificationStatus === 'pending' && (
                                    <span className="px-2 py-0.5 rounded bg-[#D97706]/12 text-[#B45309] text-[11px] font-semibold">
                                      Chờ xác minh
                                    </span>
                                  )}
                                  {eatery.verificationStatus === 'verified' && (
                                    <span className="px-2 py-0.5 rounded bg-[#15803D]/12 text-[#15803D] text-[11px] font-semibold">
                                      Đã xác minh
                                    </span>
                                  )}
                                  {eatery.verificationStatus === 'rejected' && (
                                    <span className="px-2 py-0.5 rounded bg-[#B91C1C]/12 text-[#B91C1C] text-[11px] font-semibold">
                                      Đã từ chối
                                    </span>
                                  )}
                                  {itemFlags.length > 0 && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[11px] font-semibold">
                                      <Flag className="w-3 h-3" />
                                      {itemFlags.length} gắn cờ
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#57534E] flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3.5 h-3.5 text-[#EE3E2B] shrink-0" />
                                  <span>{eatery.address}</span>
                                </p>
                              </div>

                              <span className="font-mono text-xs font-bold text-[#1C1917] tabular-nums shrink-0">
                                {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534E]">
                              <span className="font-medium text-[#1C1917]">{eatery.category}</span>
                              <span>· {eatery.areaZone}</span>
                              <span>· Món chính: {eatery.signatureDish}</span>
                              <span className="tabular-nums">
                                · {formatWalkMinutesLabel(eatery.walkMinutes[activeCampus])} từ{' '}
                                {CAMPUSES[activeCampus].shortName}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-3 text-xs text-[#57534E]">
                              <span className="inline-flex items-center gap-1 text-[#EE3E2B] font-medium">
                                <Camera className="w-3.5 h-3.5" />
                                {foodCount} ảnh đồ ăn
                              </span>
                              <span className="inline-flex items-center gap-1 text-[#2D6A3E] font-medium">
                                <FileText className="w-3.5 h-3.5" />
                                {menuCount} ảnh thực đơn
                              </span>
                              <span>
                                · Người đăng:{' '}
                                <strong className="text-[#1C1917]">
                                  {owner
                                    ? `${owner.displayName} (${owner.email || owner.affiliation})`
                                    : eatery.authorUid || 'Ẩn danh'}
                                </strong>
                              </span>
                            </div>

                            {eatery.moderationNote && (
                              <div className="text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md px-3 py-1.5">
                                Ghi chú kiểm duyệt: {eatery.moderationNote}
                              </div>
                            )}
                          </div>
                        </div>

                        {isRejecting && (
                          <div className="bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg p-3 space-y-2">
                            <label className="block text-xs font-semibold text-[#1C1917]">
                              Lý do từ chối duyệt (tùy chọn):
                            </label>
                            <input
                              type="text"
                              value={rejectNote}
                              onChange={(e) => setRejectNote(e.target.value)}
                              placeholder="Ví dụ: Địa chỉ chưa rõ ràng hoặc trùng với quán đã có..."
                              maxLength={300}
                              className="w-full px-3 py-2 text-xs bg-white border border-[#D6CFC4] rounded-md focus:outline-none focus:border-[#EE3E2B]"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingEateryId(null);
                                  setRejectNote('');
                                }}
                                className="px-3 py-1.5 text-xs font-medium text-[#57534E] bg-white border border-[#D6CFC4] rounded-md cursor-pointer"
                              >
                                Hủy
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleVerifyEatery(eatery, 'rejected', rejectNote)}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                              >
                                Xác nhận từ chối
                              </button>
                            </div>
                          </div>
                        )}

                        <div className="pt-2.5 border-t border-[#F2EEE9] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {eatery.verificationStatus !== 'verified' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleVerifyEatery(eatery, 'verified', '')}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold bg-[#2D6A3E] text-white rounded-lg hover:bg-[#235431] disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Xác minh</span>
                              </button>
                            )}
                            {eatery.verificationStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectingEateryId(eatery.id);
                                  setRejectNote(eatery.moderationNote || '');
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA] rounded-lg hover:bg-[#FEE2E2] disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                <span>Từ chối</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onEditEatery(eatery)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#D6CFC4] text-[#1C1917] rounded-lg hover:border-[#EE3E2B] hover:text-[#EE3E2B] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Chỉnh sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onBack();
                                onOpenEatery(eatery);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-[#D6CFC4] text-[#57534E] rounded-lg hover:text-[#1C1917] cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Xem trên bản đồ</span>
                            </button>
                          </div>

                          {isConfirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteEateryAdmin(eatery)}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md cursor-pointer"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#F2EEE9] text-[#57534E] rounded-md cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(eatery.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa quán</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* TAB 2: FLAG REPORTS */}
            {activeTab === 'flags' && (
              filteredFlags.length === 0 ? (
                <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-12 text-center space-y-2">
                  <Flag className="w-8 h-8 text-[#A8A095] mx-auto" />
                  <p className="font-display text-sm font-bold text-[#1C1917]">
                    Chưa có báo cáo gắn cờ nào
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Khi sinh viên gắn cờ quán ăn hoặc bình luận có vấn đề, báo cáo sẽ hiện tại đây để bạn xử lý.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredFlags.map((flag) => {
                    const targetEatery = eateryMap.get(flag.eateryId);
                    const isBusy = busyId === flag.id;
                    const isConfirmDelete = confirmDeleteId === `flag_${flag.id}`;

                    return (
                      <div
                        key={flag.id}
                        className={`bg-white rounded-xl border p-4 sm:p-5 space-y-3 ${
                          flag.status === 'open' ? 'border-[#EE3E2B]/55' : 'border-[#E5DFD7]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  flag.targetType === 'eatery'
                                    ? 'bg-[#EE3E2B]/12 text-[#EE3E2B]'
                                    : 'bg-[#1C1917]/10 text-[#1C1917]'
                                }`}
                              >
                                {flag.targetType === 'eatery' ? 'Quán ăn' : 'Bình luận'}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  flag.status === 'open'
                                    ? 'bg-[#D97706]/12 text-[#B45309]'
                                    : flag.status === 'resolved'
                                    ? 'bg-[#15803D]/12 text-[#15803D]'
                                    : 'bg-[#F2EEE9] text-[#57534E]'
                                }`}
                              >
                                {flag.status === 'open'
                                  ? 'Chờ xử lý'
                                  : flag.status === 'resolved'
                                  ? 'Đã xử lý'
                                  : 'Đã bỏ qua'}
                              </span>
                              <span className="text-[11px] text-[#78716C]">{flag.createdAtText}</span>
                            </div>
                            <h3 className="font-display text-sm sm:text-base font-bold text-[#1C1917]">
                              {flag.targetTitle}
                            </h3>
                          </div>

                          {targetEatery && (
                            <button
                              type="button"
                              onClick={() => {
                                onBack();
                                onOpenEatery(targetEatery);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#EE3E2B] hover:underline shrink-0 cursor-pointer"
                            >
                              <span>Mở quán ({targetEatery.name})</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3.5 py-2.5 text-xs text-[#991B1B]">
                          <span className="font-semibold">Lý do báo cáo:</span> {flag.reason}
                        </div>

                        <div className="text-xs text-[#57534E]">
                          Người báo cáo:{' '}
                          <strong className="text-[#1C1917]">{flag.reporterName}</strong>
                          {flag.reporterEmail ? ` (${flag.reporterEmail})` : ''}
                          {flag.adminNote && (
                            <span className="block mt-1 text-[#2D6A3E] font-medium">
                              Ghi chú xử lý: {flag.adminNote}
                            </span>
                          )}
                        </div>

                        <div className="pt-2.5 border-t border-[#F2EEE9] flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {flag.status === 'open' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleResolveFlag(flag, 'resolved')}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#2D6A3E] text-white rounded-lg hover:bg-[#235431] disabled:opacity-50 cursor-pointer"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Đã xử lý</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleResolveFlag(flag, 'dismissed')}
                                  className="px-3 py-1.5 text-xs font-semibold bg-[#F2EEE9] text-[#57534E] rounded-lg hover:text-[#1C1917] disabled:opacity-50 cursor-pointer"
                                >
                                  Bỏ qua
                                </button>
                              </>
                            )}
                          </div>

                          {isConfirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteFlaggedTarget(flag)}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md cursor-pointer"
                              >
                                Xác nhận xóa nội dung
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#F2EEE9] text-[#57534E] rounded-md cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(`flag_${flag.id}`)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>
                                {flag.targetType === 'review' ? 'Xóa bình luận này' : 'Xóa quán này'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* TAB 3: COMMENTS MODERATION */}
            {activeTab === 'comments' && (
              filteredComments.length === 0 ? (
                <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-12 text-center space-y-2">
                  <MessageSquareText className="w-8 h-8 text-[#A8A095] mx-auto" />
                  <p className="font-display text-sm font-bold text-[#1C1917]">
                    Không tìm thấy bình luận cộng đồng phù hợp
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Các bình luận mới từ sinh viên được đăng trực tiếp và liệt kê tại đây để bạn giám sát hoặc gỡ bỏ nếu vi phạm.
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredComments.map((rev) => {
                    const targetEatery = eateryMap.get(rev.eateryId);
                    const itemFlags = openFlagsByTarget.get(`review:${rev.id}`) || [];
                    const isNegative =
                      rev.isWarning || rev.overallRating <= 3 || rev.hygieneRating <= 3;
                    const isBusy = busyId === rev.id;
                    const isConfirmDelete = confirmDeleteId === rev.id;

                    return (
                      <div
                        key={rev.id}
                        className={`bg-white rounded-xl border p-4 sm:p-5 space-y-3 ${
                          itemFlags.length > 0
                            ? 'border-[#EE3E2B]/60'
                            : isNegative
                            ? 'border-[#FECACA]'
                            : 'border-[#E5DFD7]'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-sm text-[#1C1917]">
                                {rev.authorName}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD7] text-[11px] font-medium text-[#57534E]">
                                {rev.campus}
                              </span>
                              {isNegative ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] text-[#B91C1C] text-[11px] font-semibold">
                                  <AlertTriangle className="w-3 h-3" />
                                  Tiêu cực
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded bg-[#15803D]/12 text-[#15803D] text-[11px] font-semibold">
                                  Tích cực
                                </span>
                              )}
                              {itemFlags.length > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#EE3E2B] text-white text-[11px] font-semibold">
                                  <Flag className="w-3 h-3" />
                                  {itemFlags.length} gắn cờ
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#57534E] mt-1 flex flex-wrap items-center gap-2">
                              <span>Quán: {targetEatery ? targetEatery.name : rev.eateryId}</span>
                              <span>· {rev.createdAtText}</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917] tabular-nums">
                                <Star className="w-3.5 h-3.5 text-[#D97706] fill-[#D97706]" />
                                {rev.overallRating}★ (VS {rev.hygieneRating}★)
                              </span>
                              {rev.photos && rev.photos.length > 0 && (
                                <span className="inline-flex items-center gap-1 text-[#2D6A3E] font-medium">
                                  <Camera className="w-3.5 h-3.5" />
                                  {rev.photos.length} ảnh
                                </span>
                              )}
                            </div>
                          </div>

                          {targetEatery && (
                            <button
                              type="button"
                              onClick={() => {
                                onBack();
                                onOpenEatery(targetEatery);
                              }}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#EE3E2B] hover:underline cursor-pointer"
                            >
                              <span>Xem quán</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm text-[#1C1917] bg-[#FAF8F5] border border-[#F2EEE9] rounded-lg px-3.5 py-2.5">
                          {rev.comment}
                        </p>

                        <div className="flex items-center justify-end">
                          {isConfirmDelete ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteReviewAdmin(rev.id)}
                                className="px-3 py-1.5 text-xs font-semibold bg-[#B91C1C] text-white rounded-md cursor-pointer"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-3 py-1.5 text-xs font-medium bg-[#F2EEE9] text-[#57534E] rounded-md cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(rev.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa bình luận</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}

            {/* TAB 4: ACCOUNTS & ROLE DELEGATION */}
            {activeTab === 'accounts' && (
              <div className="space-y-3.5">
                {!isMainAdmin && (
                  <div className="bg-[#FAF8F5] border border-[#D6CFC4] rounded-xl px-4 py-3 text-xs text-[#57534E] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#2D6A3E] shrink-0" />
                    <span>
                      Chỉ <strong className="text-[#1C1917]">Main Admin</strong> mới có quyền cấp hoặc thu hồi quyền Admin và quản lý tài khoản quản trị khác. Bạn vẫn có thể kiểm soát tài khoản thành viên thường.
                    </span>
                  </div>
                )}

                {filteredUsers.length === 0 ? (
                  <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-12 text-center space-y-2">
                    <Users className="w-8 h-8 text-[#A8A095] mx-auto" />
                    <p className="font-display text-sm font-bold text-[#1C1917]">
                      Chưa có tài khoản nào phù hợp
                    </p>
                  </div>
                ) : (
                  filteredUsers.map((account) => {
                    const isSelf = account.uid === user.uid;
                    const isAccountMainAdmin = account.role === 'main_admin';
                    const isAccountAdmin = account.role === 'admin';
                    const canModerateThisUser =
                      isMainAdmin ? !isAccountMainAdmin : account.role === 'user';
                    const isBusy = busyId === account.uid;
                    const revCount = userActivityCounts.revCounts.get(account.uid) || 0;
                    const eatCount = userActivityCounts.eatCounts.get(account.uid) || 0;
                    const initial = (account.displayName || account.email || 'U')
                      .trim()
                      .charAt(0)
                      .toUpperCase();

                    return (
                      <div
                        key={account.uid}
                        className={`bg-white rounded-xl border p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 ${
                          account.accountStatus === 'banned'
                            ? 'border-[#B91C1C]/60 bg-[#FEF2F2]/35'
                            : account.accountStatus === 'muted'
                            ? 'border-[#D97706]/55'
                            : isAccountMainAdmin
                            ? 'border-[#F59E0B]/70'
                            : isAccountAdmin
                            ? 'border-[#2D6A3E]/50'
                            : 'border-[#E5DFD7]'
                        }`}
                      >
                        <div className="flex items-start gap-3.5 min-w-0">
                          {account.photoURL ? (
                            <img
                              src={account.photoURL}
                              alt={account.displayName}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-full object-cover border border-[#E5DFD7] shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-[#1C1917] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                              {initial}
                            </div>
                          )}

                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-sm sm:text-base font-bold text-[#1C1917] truncate">
                                {account.displayName}
                              </span>
                              {isSelf && (
                                <span className="px-1.5 py-0.5 rounded bg-[#F2EEE9] text-[#57534E] text-[10px] font-semibold">
                                  Bạn
                                </span>
                              )}
                              {isAccountMainAdmin && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#1C1917] text-[#FBBF24] text-[10px] font-extrabold uppercase">
                                  <Crown className="w-3 h-3" />
                                  Main Admin
                                </span>
                              )}
                              {isAccountAdmin && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#2D6A3E] text-white text-[10px] font-bold uppercase">
                                  <ShieldCheck className="w-3 h-3" />
                                  Admin
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  account.accountStatus === 'active'
                                    ? 'bg-[#15803D]/12 text-[#15803D]'
                                    : account.accountStatus === 'muted'
                                    ? 'bg-[#D97706]/15 text-[#B45309]'
                                    : 'bg-[#B91C1C]/15 text-[#B91C1C]'
                                }`}
                              >
                                {account.accountStatus === 'active'
                                  ? 'Hoạt động'
                                  : account.accountStatus === 'muted'
                                  ? 'Hạn chế đăng'
                                  : 'Đã khóa'}
                              </span>
                            </div>
                            <p className="text-xs text-[#57534E] truncate">
                              {account.email || account.uid}
                            </p>
                            <div className="text-[11px] text-[#78716C] flex flex-wrap items-center gap-2.5">
                              <span>Tham gia: {account.createdAtText}</span>
                              <span>· {eatCount} quán đã đăng</span>
                              <span>· {revCount} bình luận</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {/* Role Delegation Button (Main Admin ONLY) */}
                          {isMainAdmin && !isAccountMainAdmin && !isSelf && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleToggleAdminRole(
                                  account,
                                  isAccountAdmin ? 'user' : 'admin'
                                )
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                                isAccountAdmin
                                  ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA] hover:bg-[#FEE2E2]'
                                  : 'bg-[#1C1917] text-white border-[#1C1917] hover:bg-[#332E2A]'
                              }`}
                            >
                              {isAccountAdmin ? (
                                <>
                                  <ShieldOff className="w-3.5 h-3.5" />
                                  <span>Thu hồi Admin</span>
                                </>
                              ) : (
                                <>
                                  <ShieldPlus className="w-3.5 h-3.5 text-[#FBBF24]" />
                                  <span>Cấp Admin</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* School Affiliation */}
                          <select
                            aria-label={`Trường học của ${account.displayName}`}
                            disabled={isBusy || (!isMainAdmin && !canModerateThisUser)}
                            value={account.affiliation}
                            onChange={(e) =>
                              handleUpdateUserAffiliation(
                                account,
                                e.target.value as UserAffiliation
                              )
                            }
                            className="px-2.5 py-1.5 text-xs font-medium bg-[#FAF8F5] border border-[#D6CFC4] rounded-lg disabled:opacity-60"
                          >
                            <option value="FTU">FTU</option>
                            <option value="DAV">DAV</option>
                            <option value="VYA">VYA</option>
                            <option value="Khách tự do">Khách tự do</option>
                          </select>

                          {/* Account Status Controls */}
                          {canModerateThisUser && !isSelf && (
                            <div className="inline-flex items-center p-0.5 bg-[#F2EEE9] rounded-lg border border-[#E5DFD7] text-[11px] font-semibold">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateUserStatus(account, 'active')}
                                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                                  account.accountStatus === 'active'
                                    ? 'bg-white text-[#15803D] shadow-xs'
                                    : 'text-[#57534E] hover:text-[#1C1917]'
                                }`}
                              >
                                Hoạt động
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateUserStatus(account, 'muted')}
                                className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                                  account.accountStatus === 'muted'
                                    ? 'bg-white text-[#B45309] shadow-xs'
                                    : 'text-[#57534E] hover:text-[#1C1917]'
                                }`}
                              >
                                Hạn chế
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleUpdateUserStatus(account, 'banned')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                                  account.accountStatus === 'banned'
                                    ? 'bg-[#B91C1C] text-white shadow-xs'
                                    : 'text-[#57534E] hover:text-[#B91C1C]'
                                }`}
                              >
                                <Ban className="w-3 h-3" />
                                <span>Khóa</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};
