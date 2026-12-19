import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bookmark,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  FileText,
  Flag,
  Footprints,
  ImagePlus,
  Navigation,
  Pencil,
  Radio,
  Snowflake,
  Star,
  ThumbsUp,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  CrowdCheckin,
  Eatery,
  formatPriceVnd,
  formatWalkMinutesLabel,
  getEateryOpenStatus,
  getEffectiveEateryBusyness,
  getGoogleMapsWalkingUrl,
  getPeriodForHour,
  HOUR_PERIODS,
  ReviewItem,
  UserAffiliation,
  WALK_MINUTE_OPTIONS,
} from '../data/chuaLangData';
import { compressImageFile } from '../lib/imageUtils';
import {
  createReview,
  submitCrowdCheckin,
  submitFlagReport,
  toggleHelpfulVote,
} from '../services/langFoodService';

interface EateryDetailModalProps {
  eatery: Eatery;
  activeCampus: CampusId;
  selectedHour: number;
  deviceDefaultHour: number;
  nowMs: number;
  liveCheckin?: CrowdCheckin;
  reviews: ReviewItem[];
  votedReviewIds: Set<string>;
  flaggedKeys?: Set<string>;
  isBookmarked: boolean;
  user: User | null;
  userAffiliation: UserAffiliation | null;
  onClose: () => void;
  onToggleBookmark: (eatery: Eatery) => void;
  onEditEatery?: (eatery: Eatery) => void;
  onSignIn: () => void;
  onRequireSchoolSelection: () => void;
  onNotify?: (msg: string) => void;
}

export const EateryDetailModal: React.FC<EateryDetailModalProps> = ({
  eatery,
  activeCampus,
  selectedHour,
  deviceDefaultHour,
  nowMs,
  liveCheckin,
  reviews,
  votedReviewIds,
  flaggedKeys,
  isBookmarked,
  user,
  userAffiliation,
  onClose,
  onToggleBookmark,
  onEditEatery,
  onSignIn,
  onRequireSchoolSelection,
  onNotify,
}) => {
  const [reviewFilter, setReviewFilter] = useState<'all' | 'positive' | 'negative'>('all');
  const [hygieneRating, setHygieneRating] = useState<number>(5);
  const [speedRating, setSpeedRating] = useState<number>(5);
  const [overallRating, setOverallRating] = useState<number>(5);
  const [confirmedAC, setConfirmedAC] = useState<boolean>(eatery.hasAC);
  const [isWarning, setIsWarning] = useState<boolean>(false);
  const [recommendedDish, setRecommendedDish] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState<boolean>(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);
  const [checkinSubmitting, setCheckinSubmitting] = useState<string | null>(null);
  const [checkinFeedback, setCheckinFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const [votingId, setVotingId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ src: string; caption: string } | null>(null);
  const [flagTarget, setFlagTarget] = useState<{
    targetType: 'eatery' | 'review';
    targetId: string;
    targetTitle: string;
  } | null>(null);
  const [flagReason, setFlagReason] = useState<string>('');
  const [flagSubmitting, setFlagSubmitting] = useState<boolean>(false);
  const [flagError, setFlagError] = useState<string | null>(null);

  const isFreeUser = userAffiliation === 'Khách tự do';
  const lockedCampusGate: CampusId | null =
    userAffiliation === 'FTU' || userAffiliation === 'DAV' || userAffiliation === 'VYA'
      ? userAffiliation
      : null;

  const [freeUserGate, setFreeUserGate] = useState<CampusId>(activeCampus);
  const effectiveWalkGate: CampusId = lockedCampusGate ?? freeUserGate;

  const [estimatedWalkMinutes, setEstimatedWalkMinutes] = useState<number>(() =>
    Math.min(16, Math.max(1, eatery.walkMinutes[lockedCampusGate ?? activeCampus]))
  );
  const [walkPickerOpen, setWalkPickerOpen] = useState<boolean>(false);
  const walkPickerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setEstimatedWalkMinutes(Math.min(16, Math.max(1, eatery.walkMinutes[effectiveWalkGate])));
  }, [eatery.id, effectiveWalkGate]);

  useEffect(() => {
    setReviewPhotos([]);
    setPhotoError(null);
    setCheckinFeedback(null);
  }, [eatery.id]);

  useEffect(() => {
    if (!walkPickerOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (walkPickerRef.current && !walkPickerRef.current.contains(ev.target as Node)) {
        setWalkPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [walkPickerOpen]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((rev) => {
      if (reviewFilter === 'positive') return !rev.isWarning && rev.overallRating >= 4;
      if (reviewFilter === 'negative') return rev.isWarning || rev.overallRating <= 3;
      return true;
    });
  }, [reviews, reviewFilter]);

  const positiveCount = useMemo(
    () => reviews.filter((r) => !r.isWarning && r.overallRating >= 4).length,
    [reviews]
  );
  const negativeCount = useMemo(
    () => reviews.filter((r) => r.isWarning || r.overallRating <= 3).length,
    [reviews]
  );

  const openFlagModal = (
    targetType: 'eatery' | 'review',
    targetId: string,
    targetTitle: string
  ) => {
    if (!user) {
      onSignIn();
      return;
    }
    setFlagTarget({ targetType, targetId, targetTitle });
    setFlagReason(
      targetType === 'eatery'
        ? 'Thông tin quán sai / Quán đã đóng cửa'
        : 'Bình luận spam hoặc ngôn từ không phù hợp'
    );
    setFlagError(null);
  };

  const handleFlagSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!flagTarget) return;
    setFlagSubmitting(true);
    setFlagError(null);
    try {
      await submitFlagReport({
        targetType: flagTarget.targetType,
        targetId: flagTarget.targetId,
        eateryId: eatery.id,
        targetTitle: flagTarget.targetTitle,
        reason: flagReason,
      });
      setFlagTarget(null);
      setFlagReason('');
      onNotify?.('Đã gắn cờ báo cáo gửi tới Admin kiểm tra.');
    } catch (err) {
      setFlagError(
        err instanceof Error ? err.message : 'Không thể gửi báo cáo lúc này. Vui lòng thử lại.'
      );
    } finally {
      setFlagSubmitting(false);
    }
  };

  const liveNowBusy = getEffectiveEateryBusyness(
    eatery,
    deviceDefaultHour,
    deviceDefaultHour,
    liveCheckin,
    nowMs
  );
  const canAuthorEdit = Boolean(
    user && eatery.isCommunityAdded && eatery.authorUid && eatery.authorUid === user.uid && onEditEatery
  );

  const handleCrowdCheckin = async (level: 'Vắng khách' | 'Đông vừa' | 'Quá tải') => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!userAffiliation) {
      onRequireSchoolSelection();
      return;
    }
    setCheckinSubmitting(level);
    setCheckinFeedback(null);
    try {
      await submitCrowdCheckin({
        eateryId: eatery.id,
        campus: userAffiliation,
        busyLevel: level,
      });
      setCheckinFeedback({
        type: 'ok',
        msg: `Đã báo trạng thái "${level}" (hiệu lực trong 45 phút).`,
      });
    } catch (err) {
      setCheckinFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Không thể gửi báo cáo lúc này.',
      });
    } finally {
      setCheckinSubmitting(null);
    }
  };

  const handleReviewPhotosSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setPhotoError(null);

    const remaining = 2 - reviewPhotos.length;
    if (remaining <= 0) {
      setPhotoError('Mỗi đánh giá chỉ đính kèm tối đa 2 ảnh.');
      e.target.value = '';
      return;
    }

    setUploadingPhoto(true);
    try {
      const selectedFiles = Array.from(files).slice(0, remaining);
      const compressed = await Promise.all(selectedFiles.map((f) => compressImageFile(f)));
      setReviewPhotos((prev) => [...prev, ...compressed].slice(0, 2));
    } catch {
      setPhotoError('Không thể đọc ảnh đã chọn. Vui lòng thử lại với ảnh JPEG/PNG.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!userAffiliation) {
      onRequireSchoolSelection();
      return;
    }
    const trimmed = comment.trim();
    if (trimmed.length < 5) {
      setSubmitError('Nhận xét cần tối thiểu 5 ký tự để giúp các bạn khác tham khảo.');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(false);
    try {
      await createReview({
        eateryId: eatery.id,
        campus: userAffiliation,
        hygieneRating,
        speedRating,
        overallRating,
        confirmedAC,
        recommendedDish,
        comment: trimmed,
        isWarning,
        walkFromGate: effectiveWalkGate,
        estimatedWalkMinutes,
        photos: reviewPhotos,
      });
      setComment('');
      setRecommendedDish('');
      setIsWarning(false);
      setReviewPhotos([]);
      setPhotoError(null);
      setSubmitSuccess(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Không thể gửi đánh giá lúc này. Vui lòng thử lại.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleHelpful = async (review: ReviewItem) => {
    if (review.isSeed) return;
    if (!user) {
      onSignIn();
      return;
    }
    setVotingId(review.id);
    try {
      await toggleHelpfulVote(review.id, votedReviewIds.has(review.id));
    } finally {
      setVotingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-0 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="eatery-detail-title"
    >
      <div className="bg-white w-full max-w-3xl h-full sm:h-auto sm:max-h-[90vh] sm:rounded-2xl border border-[#E5DFD7] flex flex-col overflow-hidden">
        {/* Sticky Modal Header */}
        <div className="px-5 py-4 border-b border-[#E5DFD7] flex items-start justify-between gap-4 bg-[#FAF8F5]">
          <div className="min-w-0">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#57534E] flex flex-wrap items-center gap-1.5">
              <span>{eatery.areaZone}</span>
              <span aria-hidden="true">·</span>
              <span>{eatery.category}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold text-[#1C1917]">
                {formatWalkMinutesLabel(eatery.walkMinutes[activeCampus])} từ {CAMPUSES[activeCampus].shortName}
              </span>
              {eatery.isCommunityAdded && eatery.verificationStatus === 'pending' && (
                <span className="px-1.5 py-0.5 rounded bg-[#D97706]/15 text-[#B45309] font-sans font-bold normal-case">
                  Chờ admin duyệt
                </span>
              )}
              {eatery.isCommunityAdded && eatery.verificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#15803D]/12 text-[#15803D] font-sans font-bold normal-case">
                  <CheckCircle2 className="w-3 h-3" />
                  Đã xác minh
                </span>
              )}
              {eatery.isCommunityAdded && eatery.verificationStatus === 'rejected' && (
                <span className="px-1.5 py-0.5 rounded bg-[#B91C1C]/12 text-[#B91C1C] font-sans font-bold normal-case">
                  Chưa được duyệt
                </span>
              )}
            </div>
            <h2
              id="eatery-detail-title"
              className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] mt-0.5"
            >
              {eatery.name}
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5 flex flex-wrap items-center gap-1.5">
              <span>{eatery.address}</span>
              {eatery.openingHours && <span>· Mở cửa: {eatery.openingHours}</span>}
              {(() => {
                const openSt = getEateryOpenStatus(eatery, new Date(nowMs));
                return (
                  <span
                    className={`inline-flex items-center px-1.5 py-px rounded text-[11px] font-semibold ${
                      openSt.isClosingSoon
                        ? 'bg-[#B45309]/12 text-[#B45309]'
                        : openSt.isOpen
                        ? 'bg-[#15803D]/10 text-[#15803D]'
                        : 'bg-[#EAE4DC] text-[#57534E]'
                    }`}
                  >
                    {openSt.isClosingSoon && openSt.minutesUntilClose
                      ? `Sắp đóng (còn ${openSt.minutesUntilClose}p)`
                      : openSt.isOpen
                      ? 'Đang mở cửa'
                      : openSt.nextOpenLabel
                      ? `Đã đóng · ${openSt.nextOpenLabel}`
                      : 'Đã đóng cửa'}
                  </span>
                );
              })()}
            </p>
            {eatery.focusNote && (
              <p className="text-xs text-[#1C1917] font-medium mt-1">
                Trọng tâm: {eatery.focusNote}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {canAuthorEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditEatery?.(eatery);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#E5DFD7] bg-white text-[#1C1917] hover:border-[#EE3E2B] hover:text-[#EE3E2B] transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Chỉnh sửa</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                openFlagModal('eatery', eatery.id, `${eatery.name} (${eatery.address})`)
              }
              title="Gắn cờ báo cáo quán ăn sai thông tin"
              className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                flaggedKeys?.has(`eatery:${eatery.id}`)
                  ? 'bg-[#B91C1C]/10 border-[#FECACA] text-[#B91C1C]'
                  : 'bg-white border-[#E5DFD7] text-[#57534E] hover:border-[#B91C1C] hover:text-[#B91C1C]'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {flaggedKeys?.has(`eatery:${eatery.id}`) ? 'Đã báo cáo' : 'Báo cáo'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(eatery)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isBookmarked
                  ? 'bg-[#EE3E2B]/10 border-[#EE3E2B]/30 text-[#EE3E2B]'
                  : 'bg-white border-[#E5DFD7] text-[#1C1917] hover:bg-[#F2EEE9]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" fill={isBookmarked ? 'currentColor' : 'none'} />
              <span className="hidden sm:inline">{isBookmarked ? 'Đã lưu' : 'Lưu quán'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết quán"
              className="p-2 rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EAE4DC] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* Primary Action & Environmental Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#E5DFD7]">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 flex-1">
              <div>
                <div className="text-[11px] text-[#57534E]">Độ sạch / Vệ sinh</div>
                <div className="font-mono text-base font-bold text-[#1C1917] tabular-nums mt-0.5">
                  {eatery.hygieneScore.toFixed(1)} / 5.0
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#57534E]">Tốc độ ra món</div>
                <div className="font-mono text-base font-bold text-[#1C1917] tabular-nums mt-0.5">
                  {eatery.speedScore.toFixed(1)} / 5.0
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#57534E]">Không gian</div>
                <div className="text-sm font-semibold text-[#1C1917] mt-0.5 flex items-center gap-1">
                  {eatery.hasAC ? (
                    <>
                      <Snowflake className="w-4 h-4 text-[#0284C7]" />
                      <span>Có điều hòa</span>
                    </>
                  ) : (
                    <span>Quạt / Vỉa hè</span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#57534E]">Hình thức</div>
                <div className="text-sm font-semibold text-[#1C1917] mt-0.5 flex items-center gap-1">
                  <Clock className="w-4 h-4 text-[#15803D]" />
                  <span>{eatery.isFastTakeaway ? 'Mang đi nhanh' : 'Ngồi ăn tại quán'}</span>
                </div>
              </div>
            </div>

            <a
              href={getGoogleMapsWalkingUrl(activeCampus, eatery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#EE3E2B] text-white text-sm font-semibold rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap shrink-0"
            >
              <Navigation className="w-4 h-4" />
              <span>Chỉ đường từ {CAMPUSES[activeCampus].shortName}</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-85" />
            </a>
          </div>

          {eatery.hasWarningAlert && eatery.warningNote && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Cảnh báo từ cộng đồng sinh viên</div>
                <p className="text-xs mt-0.5 leading-relaxed">{eatery.warningNote}</p>
              </div>
            </div>
          )}

          {/* Live 45-Minute Student Crowd Check-in & Distribution */}
          {(() => {
            const totalVotes = liveNowBusy.totalVotes ?? 0;
            const counts = liveNowBusy.counts ?? {
              'Vắng khách': 0,
              'Đông vừa': 0,
              'Quá tải': 0,
            };
            const quietCount = counts['Vắng khách'];
            const modCount = counts['Đông vừa'];
            const busyCount = counts['Quá tải'];
            const quietPct = totalVotes > 0 ? Math.round((quietCount / totalVotes) * 100) : 0;
            const modPct = totalVotes > 0 ? Math.round((modCount / totalVotes) * 100) : 0;
            const busyPct = totalVotes > 0 ? Math.round((busyCount / totalVotes) * 100) : 0;
            const myVote = user ? liveNowBusy.votesByUid?.[user.uid] : undefined;

            return (
              <div className="p-3.5 sm:p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-3">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold ${
                          liveNowBusy.level === 'Vắng khách'
                            ? 'bg-[#15803D]/12 text-[#15803D]'
                            : liveNowBusy.level === 'Đông vừa'
                            ? 'bg-[#B45309]/12 text-[#B45309]'
                            : liveNowBusy.level === 'Quá tải'
                            ? 'bg-[#B91C1C]/12 text-[#B91C1C]'
                            : 'bg-[#EAE4DC] text-[#57534E]'
                        }`}
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>{liveNowBusy.level}</span>
                      </span>
                      {liveNowBusy.isLive ? (
                        <span className="text-[11px] font-semibold text-[#15803D]">
                          Trực tiếp · {liveNowBusy.minutesAgo === 0 ? 'vừa xong' : `${liveNowBusy.minutesAgo} phút trước`} (còn {liveNowBusy.remainingMinutes}p)
                        </span>
                      ) : (
                        <span className="text-[11px] text-[#57534E]">
                          Theo lịch khung giờ {getPeriodForHour(deviceDefaultHour).rangeLabel}
                        </span>
                      )}
                    </div>
                    {liveNowBusy.isLive && totalVotes > 0 ? (
                      <p className="text-[11px] text-[#57534E] mt-1">
                        Phần lớn:{' '}
                        <span className="font-semibold text-[#1C1917]">
                          {liveNowBusy.level} ({liveNowBusy.dominantPct ?? 100}%)
                        </span>{' '}
                        · Bình chọn bởi{' '}
                        <span className="font-semibold text-[#1C1917]">{totalVotes} người</span>{' '}
                        trong 45 phút gần nhất.
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#57534E] mt-1">
                        Chưa có người bình chọn trong 45 phút gần nhất. Chọn mức độ đông hiện tại để cập nhật cho mọi người.
                      </p>
                    )}
                    {checkinFeedback && (
                      <p
                        className={`text-[11px] font-medium mt-1 ${
                          checkinFeedback.type === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                        }`}
                      >
                        {checkinFeedback.msg}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                    {(['Vắng khách', 'Đông vừa', 'Quá tải'] as const).map((lvl) => {
                      const isMyVote = Boolean(myVote && myVote === lvl);
                      return (
                        <button
                          key={lvl}
                          type="button"
                          disabled={checkinSubmitting !== null}
                          onClick={() => handleCrowdCheckin(lvl)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                            isMyVote
                              ? lvl === 'Vắng khách'
                                ? 'bg-[#15803D] text-white border-[#15803D]'
                                : lvl === 'Đông vừa'
                                ? 'bg-[#B45309] text-white border-[#B45309]'
                                : 'bg-[#B91C1C] text-white border-[#B91C1C]'
                              : 'bg-white border-[#D6CFC4] text-[#1C1917] hover:border-[#EE3E2B]'
                          }`}
                        >
                          {checkinSubmitting === lvl ? 'Đang gửi...' : lvl}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {liveNowBusy.isLive && totalVotes > 0 && (
                  <div className="pt-2.5 border-t border-[#E5DFD7]/80 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#1C1917]">
                        Phân bố bình chọn ({totalVotes} người)
                      </span>
                      <span className="text-[#57534E]">
                        Phần lớn:{' '}
                        <strong className="text-[#1C1917]">
                          {liveNowBusy.level} ({liveNowBusy.dominantPct ?? 100}%)
                        </strong>
                      </span>
                    </div>
                    <div
                      className="h-2.5 w-full rounded-full overflow-hidden bg-[#EAE4DC] flex"
                      role="img"
                      aria-label={`Phân bố bình chọn: Vắng khách ${quietPct}%, Đông vừa ${modPct}%, Quá tải ${busyPct}%`}
                    >
                      {quietCount > 0 && (
                        <div
                          style={{ width: `${(quietCount / totalVotes) * 100}%` }}
                          className="h-full bg-[#15803D] transition-all duration-300"
                          title={`Vắng khách: ${quietPct}% (${quietCount} người)`}
                        />
                      )}
                      {modCount > 0 && (
                        <div
                          style={{ width: `${(modCount / totalVotes) * 100}%` }}
                          className="h-full bg-[#D97706] transition-all duration-300"
                          title={`Đông vừa: ${modPct}% (${modCount} người)`}
                        />
                      )}
                      {busyCount > 0 && (
                        <div
                          style={{ width: `${(busyCount / totalVotes) * 100}%` }}
                          className="h-full bg-[#EE3E2B] transition-all duration-300"
                          title={`Quá tải: ${busyPct}% (${busyCount} người)`}
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
                      <div className="flex items-center gap-1.5 text-[#57534E]">
                        <span className="w-2 h-2 rounded-full bg-[#15803D] shrink-0" />
                        <span>
                          Vắng: <strong className="text-[#1C1917]">{quietPct}%</strong> ({quietCount})
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-1.5 text-[#57534E]">
                        <span className="w-2 h-2 rounded-full bg-[#D97706] shrink-0" />
                        <span>
                          Vừa: <strong className="text-[#1C1917]">{modPct}%</strong> ({modCount})
                        </span>
                      </div>
                      <div className="flex items-center justify-end gap-1.5 text-[#57534E]">
                        <span className="w-2 h-2 rounded-full bg-[#EE3E2B] shrink-0" />
                        <span>
                          Quá tải: <strong className="text-[#1C1917]">{busyPct}%</strong> ({busyCount})
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {eatery.foodImages && eatery.foodImages.length > 0 && (
            <div>
              <h3 className="font-display text-sm font-bold text-[#1C1917] mb-2.5 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#EE3E2B]" />
                <span>Hình ảnh đồ ăn thực tế ({eatery.foodImages.length})</span>
              </h3>
              <div
                className={`grid gap-3 ${
                  eatery.foodImages.length === 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2'
                }`}
              >
                {eatery.foodImages.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setPreviewImage({
                        src,
                        caption: `${eatery.name} — Ảnh đồ ăn ${idx + 1}`,
                      })
                    }
                    className="group relative aspect-[4/3] rounded-xl overflow-hidden border border-[#E5DFD7] bg-[#F2EEE9] cursor-pointer text-left"
                  >
                    <img
                      src={src}
                      alt={`${eatery.name} - đồ ăn ${idx + 1}`}
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                    <span className="absolute bottom-2 right-2 px-2 py-1 rounded-md bg-[#1C1917]/75 text-white text-[11px] font-medium inline-flex items-center gap-1">
                      <ZoomIn className="w-3 h-3" />
                      Phóng to
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Menu & Peak Hours Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Menu */}
            <div className="space-y-3">
              <h3 className="font-display text-base font-bold text-[#1C1917]">
                Thực đơn & Giá niêm yết
              </h3>
              <div className="border border-[#E5DFD7] rounded-xl divide-y divide-[#F2EEE9]">
                {eatery.menuItems.map((item, idx) => (
                  <div key={idx} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#1C1917]">{item.name}</div>
                      {item.note && (
                        <div className="text-[11px] text-[#57534E]">{item.note}</div>
                      )}
                    </div>
                    <span className="font-mono text-sm font-semibold text-[#1C1917] tabular-nums shrink-0">
                      {item.price === 0 ? 'Miễn phí' : `${item.price.toLocaleString('vi-VN')}đ`}
                    </span>
                  </div>
                ))}
              </div>

              {eatery.menuImages && eatery.menuImages.length > 0 && (
                <div className="pt-1">
                  <div className="text-xs font-semibold text-[#1C1917] mb-2 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#2D6A3E]" />
                    <span>Ảnh thực đơn chụp tại quán ({eatery.menuImages.length})</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {eatery.menuImages.map((src, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setPreviewImage({
                            src,
                            caption: `${eatery.name} — Ảnh thực đơn ${idx + 1}`,
                          })
                        }
                        className="group relative aspect-[3/4] rounded-lg overflow-hidden border border-[#E5DFD7] bg-[#F2EEE9] cursor-pointer"
                      >
                        <img
                          src={src}
                          alt={`${eatery.name} - thực đơn ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-200"
                        />
                        <span className="absolute inset-x-0 bottom-0 py-1 bg-[#1C1917]/70 text-white text-[10px] font-medium text-center">
                          Xem rõ
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Peak Hours — Full Scrollable Day Schedule */}
            <div>
              <h3 className="font-display text-base font-bold text-[#1C1917] mb-3">
                Mức độ đông theo khung giờ (06:00 – 23:00)
              </h3>
              <div className="border border-[#E5DFD7] rounded-xl divide-y divide-[#F2EEE9] max-h-60 overflow-y-auto">
                {HOUR_PERIODS.map((period) => {
                  const periodEff = getEffectiveEateryBusyness(
                    eatery,
                    period.hour,
                    deviceDefaultHour,
                    liveCheckin,
                    nowMs
                  );
                  const status = periodEff.level;
                  const isActiveHour = period.hour === selectedHour;
                  const statusColor =
                    status === 'Vắng khách'
                      ? 'text-[#15803D]'
                      : status === 'Đông vừa'
                      ? 'text-[#B45309]'
                      : status === 'Quá tải'
                      ? 'text-[#B91C1C]'
                      : 'text-[#78716C]';
                  return (
                    <div
                      key={period.hour}
                      className={`px-3.5 py-2 flex items-center justify-between gap-3 ${
                        isActiveHour ? 'bg-[#EE3E2B]/8' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-[#1C1917] tabular-nums">
                          {period.rangeLabel}
                        </span>
                        <span className="text-[11px] text-[#57534E] ml-2">
                          {period.contextLabel}
                        </span>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 flex items-center gap-1.5 ${statusColor}`}>
                        {periodEff.isLive && (
                          <span className="text-[10px] font-mono px-1.5 py-px rounded bg-[#15803D]/10 text-[#15803D]">
                            Live · {periodEff.totalVotes ?? 1} người
                          </span>
                        )}
                        <span>{status}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-[#57534E] mt-2">
                Khoảng giá tham khảo: {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)} / suất · Món đặc trưng: <span className="font-semibold text-[#1C1917]">{eatery.signatureDish}</span>
              </p>
            </div>
          </div>

          {/* Reviews Section */}
          <div className="pt-4 border-t border-[#E5DFD7] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base font-bold text-[#1C1917]">
                Đánh giá thực tế từ sinh viên ({reviews.length})
              </h3>
              <div className="flex items-center gap-1 bg-[#F2EEE9] p-1 rounded-lg text-xs">
                <button
                  type="button"
                  onClick={() => setReviewFilter('all')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                    reviewFilter === 'all' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                  }`}
                >
                  Tất cả ({reviews.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('positive')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                    reviewFilter === 'positive'
                      ? 'bg-white text-[#15803D] shadow-xs font-semibold'
                      : 'text-[#57534E]'
                  }`}
                >
                  Tích cực ({positiveCount})
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('negative')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors ${
                    reviewFilter === 'negative'
                      ? 'bg-white text-[#B91C1C] shadow-xs font-semibold'
                      : 'text-[#57534E]'
                  }`}
                >
                  Tiêu cực ({negativeCount})
                </button>
              </div>
            </div>

            {/* Write Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="bg-[#FAF8F5] border border-[#E5DFD7] rounded-xl p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#1C1917]">
                  Chia sẻ trải nghiệm thực tế của bạn
                </div>
                <div className="flex items-center gap-2">
                  {user && userAffiliation && (
                    <span className="text-[11px] font-mono font-semibold text-[#57534E]">
                      {userAffiliation === 'Khách tự do'
                        ? 'Khách tự do'
                        : `Sinh viên ${userAffiliation}`}
                    </span>
                  )}
                </div>
              </div>

              {!user ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                  <p className="text-xs text-[#57534E]">
                    Đăng nhập bằng tài khoản Google để chia sẻ nhận xét, hình ảnh món ăn và giúp bạn học tham khảo.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3.5 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Đăng nhập để đánh giá
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Độ sạch / Vệ sinh ({hygieneRating}★)
                      </label>
                      <div className="flex items-center gap-1 py-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setHygieneRating(n)}
                            aria-label={`Chấm vệ sinh ${n} sao`}
                            className="cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                n <= hygieneRating ? 'text-[#EE3E2B] fill-[#EE3E2B]' : 'text-[#D6CFC4]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Tốc độ ra món ({speedRating}★)
                      </label>
                      <div className="flex items-center gap-1 py-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setSpeedRating(n)}
                            aria-label={`Chấm tốc độ ${n} sao`}
                            className="cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                n <= speedRating ? 'text-[#15803D] fill-[#15803D]' : 'text-[#D6CFC4]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Hài lòng chung ({overallRating}★)
                      </label>
                      <div className="flex items-center gap-1 py-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setOverallRating(n)}
                            aria-label={`Chấm tổng thể ${n} sao`}
                            className="cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                n <= overallRating ? 'text-[#D97706] fill-[#D97706]' : 'text-[#D6CFC4]'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Walking Time Estimation Picker + Gate Selection */}
                  <div className="p-3 bg-white border border-[#E5DFD7] rounded-xl space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-[#1C1917] flex items-center gap-1.5">
                        <Footprints className="w-3.5 h-3.5 text-[#EE3E2B]" />
                        <span>Thời gian đi bộ thực tế tới quán</span>
                      </label>
                      {!isFreeUser && lockedCampusGate && (
                        <span className="text-[11px] font-mono font-semibold text-[#57534E]">
                          Từ {CAMPUSES[lockedCampusGate].shortName}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {isFreeUser && (
                        <div>
                          <span className="block text-[11px] text-[#57534E] mb-1">
                            Chọn cổng xuất phát
                          </span>
                          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F2EEE9] rounded-lg">
                            {(['DAV', 'FTU', 'VYA'] as CampusId[]).map((cid) => (
                              <button
                                key={cid}
                                type="button"
                                onClick={() => setFreeUserGate(cid)}
                                className={`px-2 py-1.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                                  freeUserGate === cid
                                    ? 'bg-white text-[#EE3E2B] shadow-xs'
                                    : 'text-[#57534E] hover:text-[#1C1917]'
                                }`}
                              >
                                {CAMPUSES[cid].shortName}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      <div
                        ref={walkPickerRef}
                        className={`relative ${isFreeUser ? '' : 'sm:col-span-2'}`}
                      >
                        <span className="block text-[11px] text-[#57534E] mb-1">
                          Ước lượng từ {CAMPUSES[effectiveWalkGate].shortName}
                        </span>
                        <button
                          type="button"
                          onClick={() => setWalkPickerOpen((v) => !v)}
                          aria-expanded={walkPickerOpen}
                          aria-label="Chọn thời gian đi bộ ước lượng"
                          className="w-full px-3 py-2 text-xs font-semibold text-[#1C1917] bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg hover:border-[#C8BFB4] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="tabular-nums">
                            {formatWalkMinutesLabel(estimatedWalkMinutes)}
                          </span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#57534E] transition-transform ${
                              walkPickerOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {walkPickerOpen && (
                          <div
                            role="listbox"
                            aria-label="Danh sách thời gian đi bộ"
                            className="absolute left-0 right-0 mt-1.5 z-30 bg-white border border-[#E5DFD7] rounded-xl shadow-lg max-h-52 overflow-y-auto divide-y divide-[#F2EEE9]"
                          >
                            {WALK_MINUTE_OPTIONS.map((opt) => {
                              const isSelected = estimatedWalkMinutes === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  role="option"
                                  aria-selected={isSelected}
                                  onClick={() => {
                                    setEstimatedWalkMinutes(opt.value);
                                    setWalkPickerOpen(false);
                                  }}
                                  className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                    isSelected
                                      ? 'bg-[#EE3E2B]/10 text-[#EE3E2B] font-bold'
                                      : 'text-[#1C1917] hover:bg-[#FAF8F5]'
                                  }`}
                                >
                                  <span className="tabular-nums">{opt.label}</span>
                                  {isSelected && (
                                    <span className="text-[10px] font-mono uppercase">Đã chọn</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      maxLength={100}
                      value={recommendedDish}
                      onChange={(e) => setRecommendedDish(e.target.value)}
                      placeholder="Món đã ăn (ví dụ: Bún chả 25k)"
                      className="px-3 py-2 text-xs bg-white border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                    />
                    <div className="flex flex-wrap items-center gap-4 text-xs text-[#1C1917]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={confirmedAC}
                          onChange={(e) => setConfirmedAC(e.target.checked)}
                          className="accent-[#EE3E2B]"
                        />
                        <span>Có điều hòa mát</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer text-[#B91C1C]">
                        <input
                          type="checkbox"
                          checked={isWarning}
                          onChange={(e) => setIsWarning(e.target.checked)}
                          className="accent-[#B91C1C]"
                        />
                        <span>Gắn cảnh báo vệ sinh/giá</span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <textarea
                      rows={2}
                      maxLength={800}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Chia sẻ trải nghiệm thật về vệ sinh, giá tiền thực tế, tốc độ phục vụ..."
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                    />

                    {/* Review Photo Attachments (Max 2) */}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                      {reviewPhotos.map((src, idx) => (
                        <div
                          key={idx}
                          className="relative w-20 h-16 rounded-lg overflow-hidden border border-[#E5DFD7] bg-white shrink-0"
                        >
                          <img
                            src={src}
                            alt={`Ảnh đánh giá ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setReviewPhotos((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Xóa ảnh đính kèm"
                            className="absolute top-1 right-1 p-0.5 rounded-full bg-[#1C1917]/80 text-white hover:bg-[#EE3E2B] cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}

                      {reviewPhotos.length < 2 && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-[#C8BFB4] bg-white text-[11px] font-semibold text-[#57534E] hover:border-[#EE3E2B] hover:text-[#EE3E2B] transition-colors cursor-pointer">
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>
                            {uploadingPhoto
                              ? 'Đang nén ảnh...'
                              : `Thêm ảnh thực tế (${reviewPhotos.length}/2)`}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploadingPhoto}
                            onChange={handleReviewPhotosSelected}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>
                    {photoError && (
                      <p className="text-[11px] text-[#B91C1C] font-medium mt-1">{photoError}</p>
                    )}

                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[11px] text-[#57534E] tabular-nums">
                        {comment.length} / 800 ký tự
                      </span>
                      <button
                        type="submit"
                        disabled={submitting || uploadingPhoto}
                        className="px-4 py-1.5 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
                      </button>
                    </div>
                  </div>

                  {submitError && (
                    <p className="text-xs text-[#B91C1C] font-medium">{submitError}</p>
                  )}
                  {submitSuccess && (
                    <p className="text-xs text-[#15803D] font-medium inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Đã đăng đánh giá thực tế lên hệ thống!
                    </p>
                  )}
                </>
              )}
            </form>

            {/* Reviews List */}
            {filteredReviews.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#57534E] border border-dashed border-[#E5DFD7] rounded-xl">
                Chưa có đánh giá nào khớp bộ lọc này. Hãy là sinh viên đầu tiên chia sẻ trải nghiệm!
              </div>
            ) : (
              <div className="space-y-3">
                {filteredReviews.map((rev) => {
                  const hasVoted = votedReviewIds.has(rev.id);
                  return (
                    <div
                      key={rev.id}
                      className={`p-4 rounded-xl border ${
                        rev.isWarning
                          ? 'bg-[#FEF2F2]/60 border-[#FECACA]'
                          : 'bg-white border-[#E5DFD7]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-semibold text-[#1C1917]">{rev.authorName}</span>
                            <span aria-hidden="true" className="text-[#A8A095]">·</span>
                            <span className="text-[#57534E]">{rev.campus}</span>
                            <span aria-hidden="true" className="text-[#A8A095]">·</span>
                            <span className="text-[#57534E]">{rev.createdAtText}</span>
                          </div>
                          <div className="text-[11px] text-[#57534E] tabular-nums mt-1 flex flex-wrap items-center gap-x-2">
                            <span>Vệ sinh {rev.hygieneRating}★</span>
                            <span aria-hidden="true">·</span>
                            <span>Tốc độ {rev.speedRating}★</span>
                            {rev.walkFromGate && rev.estimatedWalkMinutes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#EE3E2B] font-medium">
                                  Đi bộ {formatWalkMinutesLabel(rev.estimatedWalkMinutes)} từ{' '}
                                  {CAMPUSES[rev.walkFromGate].shortName}
                                </span>
                              </>
                            )}
                            {rev.recommendedDish && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#1C1917] font-medium">
                                  Món thử: {rev.recommendedDish}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                        {rev.isWarning && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B91C1C] shrink-0">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Cảnh báo
                          </span>
                        )}
                      </div>

                      <p className="text-sm text-[#1C1917] mt-2 leading-relaxed">{rev.comment}</p>

                      {rev.photos && rev.photos.length > 0 && (
                        <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {rev.photos.map((photoSrc, pIdx) => (
                            <button
                              key={pIdx}
                              type="button"
                              onClick={() =>
                                setPreviewImage({
                                  src: photoSrc,
                                  caption: `${eatery.name} — Ảnh từ ${rev.authorName}`,
                                })
                              }
                              className="group relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DFD7] bg-[#F2EEE9] cursor-pointer"
                            >
                              <img
                                src={photoSrc}
                                alt={`Ảnh đánh giá của ${rev.authorName} ${pIdx + 1}`}
                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                              />
                              <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#1C1917]/75 text-white text-[10px] font-medium inline-flex items-center gap-0.5">
                                <ZoomIn className="w-2.5 h-2.5" />
                                Phóng to
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {!rev.isSeed && (
                        <div className="mt-2.5 flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              openFlagModal(
                                'review',
                                rev.id,
                                `${rev.authorName}: "${rev.comment.slice(0, 70)}"`
                              )
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              flaggedKeys?.has(`review:${rev.id}`)
                                ? 'bg-[#B91C1C]/10 text-[#B91C1C]'
                                : 'text-[#78716C] hover:text-[#B91C1C] hover:bg-[#FEF2F2]'
                            }`}
                          >
                            <Flag className="w-3 h-3" />
                            <span>
                              {flaggedKeys?.has(`review:${rev.id}`) ? 'Đã gắn cờ' : 'Báo cáo'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={votingId === rev.id}
                            onClick={() => handleHelpful(rev)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              hasVoted
                                ? 'bg-[#EE3E2B]/10 text-[#EE3E2B]'
                                : 'bg-[#F2EEE9] text-[#57534E] hover:text-[#1C1917]'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span className="tabular-nums">Hữu ích ({rev.helpfulCount})</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {flagTarget && (
        <div
          className="fixed inset-0 z-[60] bg-[#1C1917]/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flag-modal-title"
          onClick={() => setFlagTarget(null)}
        >
          <form
            onSubmit={handleFlagSubmit}
            onClick={(ev) => ev.stopPropagation()}
            className="bg-white w-full max-w-md rounded-2xl border border-[#E5DFD7] p-5 space-y-3.5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  id="flag-modal-title"
                  className="font-display text-base font-bold text-[#1C1917] flex items-center gap-1.5"
                >
                  <Flag className="w-4 h-4 text-[#B91C1C]" />
                  <span>
                    {flagTarget.targetType === 'eatery'
                      ? 'Gắn cờ báo cáo quán ăn'
                      : 'Gắn cờ báo cáo bình luận'}
                  </span>
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5 line-clamp-1">
                  {flagTarget.targetTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFlagTarget(null)}
                aria-label="Đóng hộp thoại báo cáo"
                className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#EAE4DC] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(flagTarget.targetType === 'eatery'
                ? [
                    'Thông tin quán sai / Quán đã đóng cửa',
                    'Vị trí ghim hoặc địa chỉ không đúng',
                    'Ảnh / thực đơn sai lệch hoặc spam',
                  ]
                : [
                    'Bình luận spam hoặc quảng cáo',
                    'Ngôn từ công kích / không phù hợp',
                    'Thông tin sai sự thật',
                  ]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setFlagReason(preset)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                    flagReason === preset
                      ? 'bg-[#B91C1C]/10 border-[#B91C1C] text-[#B91C1C]'
                      : 'bg-[#FAF8F5] border-[#E5DFD7] text-[#57534E] hover:border-[#C8BFB4]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <textarea
              rows={2}
              required
              maxLength={300}
              value={flagReason}
              onChange={(ev) => setFlagReason(ev.target.value)}
              placeholder="Mô tả ngắn gọn lý do để Admin kiểm tra..."
              className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#B91C1C]"
            />

            {flagError && <p className="text-xs text-[#B91C1C] font-medium">{flagError}</p>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setFlagTarget(null)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#57534E] hover:bg-[#F2EEE9] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={flagSubmitting}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#B91C1C] text-white hover:bg-[#991B1B] disabled:opacity-50 cursor-pointer"
              >
                {flagSubmitting ? 'Đang gửi...' : 'Gửi báo cáo cho Admin'}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewImage && (
        <div
          className="fixed inset-0 z-[60] bg-[#1C1917]/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Xem ảnh phóng to"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <span className="text-sm font-semibold truncate">{previewImage.caption}</span>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Đóng xem ảnh"
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewImage.src}
              alt={previewImage.caption}
              className="max-h-[80vh] w-auto max-w-full rounded-xl border border-white/15 object-contain bg-[#1C1917]"
            />
          </div>
        </div>
      )}
    </div>
  );
};
