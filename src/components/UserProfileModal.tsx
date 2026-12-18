import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Camera,
  ExternalLink,
  FileText,
  Footprints,
  GraduationCap,
  LogOut,
  MapPin,
  MessageSquareText,
  Pencil,
  PlusCircle,
  ShieldCheck,
  Star,
  Store,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  formatWalkMinutesLabel,
  isMainAdminEmail,
  ReviewItem,
  UserAffiliation,
  UserRole,
} from '../data/chuaLangData';
import {
  deleteMyEatery,
  deleteMyReview,
  fetchMyEateries,
  fetchMyReviews,
} from '../services/langFoodService';

interface UserProfileModalProps {
  user: User;
  userAffiliation: UserAffiliation | null;
  userRole?: UserRole;
  eateries: Eatery[];
  activeCampus: CampusId;
  onClose: () => void;
  onOpenEatery: (eatery: Eatery) => void;
  onEditEatery: (eatery: Eatery) => void;
  onOpenContribute: () => void;
  onOpenAdmin?: () => void;
  onChangeSchool: () => void;
  onSignOut: () => void;
  onNotify: (message: string) => void;
}

type ProfileTab = 'reviews' | 'eateries';

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  user,
  userAffiliation,
  userRole = 'user',
  eateries,
  activeCampus,
  onClose,
  onOpenEatery,
  onEditEatery,
  onOpenContribute,
  onOpenAdmin,
  onChangeSchool,
  onSignOut,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<ProfileTab>('reviews');
  const [myReviews, setMyReviews] = useState<ReviewItem[]>([]);
  const [myEateries, setMyEateries] = useState<Eatery[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    Promise.all([fetchMyReviews(user.uid), fetchMyEateries(user.uid)])
      .then(([reviewsRes, eateriesRes]) => {
        if (cancelled) return;
        setMyReviews(reviewsRes);
        setMyEateries(eateriesRes);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Không thể tải dữ liệu hoạt động lúc này. Vui lòng thử lại.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user.uid]);

  const eateryMap = useMemo(() => {
    const map = new Map<string, Eatery>();
    eateries.forEach((e) => map.set(e.id, e));
    myEateries.forEach((e) => {
      if (!map.has(e.id)) map.set(e.id, e);
    });
    return map;
  }, [eateries, myEateries]);

  const isMainAdmin = isMainAdminEmail(user.email) || userRole === 'main_admin';
  const isAdmin = isMainAdmin || userRole === 'admin';
  const affiliationLabel =
    userAffiliation === 'Khách tự do'
      ? 'Khách tự do'
      : userAffiliation
      ? `Sinh viên ${userAffiliation}`
      : 'Tài khoản Google';

  const userInitial = (user.displayName || user.email || 'S').trim().charAt(0).toUpperCase();

  const handleDeleteReview = async (reviewId: string) => {
    setDeletingId(reviewId);
    try {
      await deleteMyReview(reviewId);
      setMyReviews((prev) => prev.filter((r) => r.id !== reviewId));
      setConfirmDeleteId(null);
      onNotify('Đã xóa đánh giá của bạn.');
    } catch {
      onNotify('Không thể xóa đánh giá lúc này.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDeleteEatery = async (eateryId: string) => {
    setDeletingId(eateryId);
    try {
      await deleteMyEatery(eateryId);
      setMyEateries((prev) => prev.filter((e) => e.id !== eateryId));
      setConfirmDeleteId(null);
      onNotify('Đã gỡ quán bạn đã đăng khỏi hệ thống.');
    } catch {
      onNotify('Không thể xóa quán lúc này.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-profile-title"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl h-full sm:h-auto sm:max-h-[88vh] sm:rounded-2xl border border-[#E5DFD7] flex flex-col overflow-hidden shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Student Identity Card */}
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Ảnh đại diện'}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover border-2 border-[#EE3E2B]/30 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#EE3E2B] text-white font-display font-bold text-lg flex items-center justify-center shrink-0">
                {userInitial}
              </div>
            )}
            <div className="min-w-0">
              <h2
                id="user-profile-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#1C1917] truncate"
              >
                {user.displayName || 'Sinh viên Chùa Láng'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5 text-xs text-[#57534E]">
                <span className="inline-flex items-center gap-1 font-semibold text-[#1C1917]">
                  <GraduationCap className="w-3.5 h-3.5 text-[#EE3E2B]" />
                  {affiliationLabel}
                </span>
                {isAdmin && (
                  <span className="inline-flex items-center gap-1 text-[#2D6A3E] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {isMainAdmin ? 'Main Admin' : 'Admin'}
                  </span>
                )}
                {user.email && (
                  <span className="truncate max-w-[220px] text-[11px] text-[#78716C]">
                    · {user.email}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                {isAdmin && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdmin();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-[#1C1917] text-white rounded-md hover:bg-[#332E2A] transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3 h-3 text-[#FBBF24]" />
                    Trang Admin
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onChangeSchool();
                  }}
                  className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#D6CFC4] text-[#1C1917] rounded-md hover:border-[#EE3E2B] hover:text-[#EE3E2B] transition-colors cursor-pointer"
                >
                  Đổi trường / cổng xuất phát
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="sm:hidden inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-white border border-[#D6CFC4] text-[#57534E] rounded-md hover:text-[#1C1917] cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  Đăng xuất
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ tài khoản"
            className="p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4DC] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Two Activity Tabs */}
        <div className="px-5 pt-3 bg-white border-b border-[#E5DFD7] flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('reviews');
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'reviews'
                ? 'border-[#EE3E2B] text-[#EE3E2B]'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <MessageSquareText className="w-4 h-4" />
            <span>Đánh giá & Bình luận</span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD7] text-[#1C1917] tabular-nums">
              {myReviews.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('eateries');
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'eateries'
                ? 'border-[#2D6A3E] text-[#2D6A3E]'
                : 'border-transparent text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>Quán đã đăng tải</span>
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[#FAF8F5] border border-[#E5DFD7] text-[#1C1917] tabular-nums">
              {myEateries.length}
            </span>
          </button>
        </div>

        {/* Scrollable Activity List */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#FAF8F5]/55 space-y-3">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-24 rounded-xl bg-[#EAE4DC]/60 animate-pulse border border-[#E5DFD7]"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="p-5 bg-white border border-[#FECACA] rounded-xl text-center space-y-2">
              <p className="text-xs font-medium text-[#B91C1C]">{loadError}</p>
            </div>
          ) : activeTab === 'reviews' ? (
            myReviews.length === 0 ? (
              <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-8 text-center space-y-2">
                <MessageSquareText className="w-7 h-7 text-[#A8A095] mx-auto" />
                <p className="font-display text-sm font-bold text-[#1C1917]">
                  Bạn chưa viết đánh giá hoặc bình luận nào
                </p>
                <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                  Chọn một quán trên bản đồ Chùa Láng và chia sẻ trải nghiệm thực tế về vệ sinh, giá suất hoặc thời gian đi bộ nhé.
                </p>
              </div>
            ) : (
              myReviews.map((rev) => {
                const targetEatery = eateryMap.get(rev.eateryId);
                const isConfirming = confirmDeleteId === rev.id;
                const isDeleting = deletingId === rev.id;

                return (
                  <div
                    key={rev.id}
                    className={`p-4 rounded-xl border bg-white space-y-2.5 ${
                      rev.isWarning ? 'border-[#FECACA]' : 'border-[#E5DFD7]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {targetEatery ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenEatery(targetEatery);
                            }}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1C1917] hover:text-[#EE3E2B] transition-colors text-left cursor-pointer"
                          >
                            <span className="truncate">{targetEatery.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          </button>
                        ) : (
                          <span className="text-sm font-bold text-[#57534E]">
                            Quán đã gỡ ({rev.eateryId})
                          </span>
                        )}
                        <div className="text-[11px] text-[#57534E] mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>Đăng ngày {rev.createdAtText}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rev.campus}</span>
                          {rev.helpfulCount > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#2D6A3E] font-medium">
                                <ThumbsUp className="w-3 h-3" />
                                {rev.helpfulCount} hữu ích
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {rev.isWarning && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-semibold text-[#B91C1C] shrink-0">
                          <AlertTriangle className="w-3 h-3" />
                          Cảnh báo
                        </span>
                      )}
                    </div>

                    {/* Ratings & Walk Time */}
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#57534E] tabular-nums">
                      <span className="inline-flex items-center gap-1 font-medium text-[#1C1917]">
                        <Star className="w-3 h-3 text-[#D97706] fill-[#D97706]" />
                        Tổng thể {rev.overallRating}★
                      </span>
                      <span>Vệ sinh {rev.hygieneRating}★</span>
                      <span>Tốc độ {rev.speedRating}★</span>
                      {rev.walkFromGate && rev.estimatedWalkMinutes && (
                        <span className="inline-flex items-center gap-1 text-[#EE3E2B] font-medium">
                          <Footprints className="w-3 h-3" />
                          {formatWalkMinutesLabel(rev.estimatedWalkMinutes)} từ{' '}
                          {CAMPUSES[rev.walkFromGate].shortName}
                        </span>
                      )}
                      {rev.recommendedDish && (
                        <span className="text-[#1C1917] font-medium">
                          · Món thử: {rev.recommendedDish}
                        </span>
                      )}
                    </div>

                    <p className="text-xs sm:text-sm text-[#1C1917] leading-relaxed bg-[#FAF8F5] px-3 py-2.5 rounded-lg border border-[#F2EEE9]">
                      {rev.comment}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      {targetEatery ? (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenEatery(targetEatery);
                          }}
                          className="text-xs font-semibold text-[#EE3E2B] hover:underline cursor-pointer"
                        >
                          Xem chi tiết quán
                        </button>
                      ) : (
                        <span />
                      )}

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => handleDeleteReview(rev.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                          >
                            {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-[#F2EEE9] text-[#57534E] rounded-md hover:text-[#1C1917] cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rev.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78716C] hover:text-[#B91C1C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Xóa đánh giá</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )
          ) : myEateries.length === 0 ? (
            <div className="bg-white border border-dashed border-[#D6CFC4] rounded-xl p-8 text-center space-y-3">
              <Store className="w-7 h-7 text-[#A8A095] mx-auto" />
              <p className="font-display text-sm font-bold text-[#1C1917]">
                Bạn chưa đăng tải quán ăn nào
              </p>
              <p className="text-xs text-[#57534E] max-w-sm mx-auto">
                Biết quán cơm, xôi, bún phở ngon-bổ-rẻ nào quanh ngõ 91, ngõ 59 hay mặt đường Chùa Láng? Chia sẻ ngay cho cộng đồng sinh viên nhé!
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenContribute();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2D6A3E] text-white text-xs font-bold rounded-lg hover:bg-[#235431] transition-colors cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Đăng tải quán mới</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myEateries.map((eatery) => {
                const liveMatch = eateryMap.get(eatery.id) || eatery;
                const isConfirming = confirmDeleteId === eatery.id;
                const isDeleting = deletingId === eatery.id;
                const foodCount = eatery.foodImages?.length ?? 0;
                const menuCount = eatery.menuImages?.length ?? 0;

                return (
                  <div
                    key={eatery.id}
                    className="p-3.5 rounded-xl border border-[#E5DFD7] bg-white flex flex-col sm:flex-row gap-3.5"
                  >
                    {eatery.imageUrl ? (
                      <img
                        src={eatery.imageUrl}
                        alt={eatery.name}
                        className="w-full sm:w-28 h-28 sm:h-24 rounded-lg object-cover border border-[#E5DFD7] shrink-0"
                      />
                    ) : (
                      <div className="w-full sm:w-28 h-24 rounded-lg bg-[#FAF8F5] border border-[#E5DFD7] flex flex-col items-center justify-center text-[#A8A095] shrink-0">
                        <Store className="w-6 h-6" />
                        <span className="text-[10px] mt-1">Chưa có ảnh</span>
                      </div>
                    )}

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenEatery(liveMatch);
                            }}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#1C1917] hover:text-[#EE3E2B] text-left cursor-pointer"
                          >
                            <span className="truncate">{eatery.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                          </button>
                          <span className="font-mono text-xs font-semibold text-[#1C1917] tabular-nums shrink-0">
                            {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)}
                          </span>
                        </div>

                        <p className="text-[11px] text-[#57534E] mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0 text-[#EE3E2B]" />
                          <span className="truncate">{eatery.address}</span>
                        </p>

                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-[#57534E]">
                          <span className="font-medium text-[#1C1917]">{eatery.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{eatery.areaZone}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatWalkMinutesLabel(liveMatch.walkMinutes[activeCampus])} từ{' '}
                            {CAMPUSES[activeCampus].shortName}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 mt-1.5 text-[11px]">
                          <span className="inline-flex items-center gap-1 text-[#EE3E2B] font-medium">
                            <Camera className="w-3 h-3" />
                            {foodCount} ảnh đồ ăn
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#2D6A3E] font-medium">
                            <FileText className="w-3 h-3" />
                            {menuCount} ảnh thực đơn
                          </span>
                          {liveMatch.reviewCount > 0 && (
                            <span className="text-[#57534E]">
                              · {liveMatch.reviewCount} đánh giá
                            </span>
                          )}
                          {liveMatch.verificationStatus === 'pending' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#D97706]/12 text-[#B45309] font-semibold">
                              Chờ duyệt
                            </span>
                          )}
                          {liveMatch.verificationStatus === 'verified' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#15803D]/12 text-[#15803D] font-semibold">
                              Đã xác minh
                            </span>
                          )}
                          {liveMatch.verificationStatus === 'rejected' && (
                            <span className="px-1.5 py-0.5 rounded bg-[#B91C1C]/12 text-[#B91C1C] font-semibold">
                              Bị từ chối
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#F2EEE9]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenEatery(liveMatch);
                            }}
                            className="text-xs font-semibold text-[#2D6A3E] hover:underline cursor-pointer"
                          >
                            Mở trên bản đồ
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onEditEatery(liveMatch);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#EE3E2B] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Chỉnh sửa</span>
                          </button>
                        </div>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteEatery(eatery.id)}
                              className="px-2.5 py-1 text-[11px] font-semibold bg-[#B91C1C] text-white rounded-md hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
                            >
                              {isDeleting ? 'Đang gỡ...' : 'Xác nhận gỡ quán'}
                            </button>
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-[11px] font-medium bg-[#F2EEE9] text-[#57534E] rounded-md hover:text-[#1C1917] cursor-pointer"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(eatery.id)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#78716C] hover:text-[#B91C1C] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Gỡ quán</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenContribute();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2D6A3E] text-white text-xs font-bold rounded-lg hover:bg-[#235431] transition-colors cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>Đăng tải thêm quán mới</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
