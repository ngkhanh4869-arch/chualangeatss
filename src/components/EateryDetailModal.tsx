import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Navigation,
  ShieldCheck,
  Snowflake,
  Star,
  ThumbsUp,
  X,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  getEateryBusynessAtHour,
  getGoogleMapsWalkingUrl,
  getPeriodForHour,
  HOUR_PERIODS,
  ReviewItem,
} from '../data/chuaLangData';
import { createReview, isStudentEduEmail, toggleHelpfulVote } from '../services/langFoodService';

interface EateryDetailModalProps {
  eatery: Eatery;
  activeCampus: CampusId;
  selectedHour: number;
  reviews: ReviewItem[];
  votedReviewIds: Set<string>;
  isBookmarked: boolean;
  user: User | null;
  onClose: () => void;
  onToggleBookmark: (eatery: Eatery) => void;
  onSignIn: () => void;
}

export const EateryDetailModal: React.FC<EateryDetailModalProps> = ({
  eatery,
  activeCampus,
  selectedHour,
  reviews,
  votedReviewIds,
  isBookmarked,
  user,
  onClose,
  onToggleBookmark,
  onSignIn,
}) => {
  const [reviewFilter, setReviewFilter] = useState<'all' | 'verified' | 'warning'>('all');
  const [campus, setCampus] = useState<'FTU' | 'DAV' | 'VYA' | 'Khác'>(activeCampus);
  const [hygieneRating, setHygieneRating] = useState<number>(5);
  const [speedRating, setSpeedRating] = useState<number>(5);
  const [overallRating, setOverallRating] = useState<number>(5);
  const [confirmedAC, setConfirmedAC] = useState<boolean>(eatery.hasAC);
  const [isWarning, setIsWarning] = useState<boolean>(false);
  const [recommendedDish, setRecommendedDish] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<boolean>(false);
  const [votingId, setVotingId] = useState<string | null>(null);

  const filteredReviews = useMemo(() => {
    return reviews.filter((rev) => {
      if (reviewFilter === 'verified') return rev.isStudentVerified;
      if (reviewFilter === 'warning') return rev.isWarning;
      return true;
    });
  }, [reviews, reviewFilter]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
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
        campus,
        hygieneRating,
        speedRating,
        overallRating,
        confirmedAC,
        recommendedDish,
        comment: trimmed,
        isWarning,
      });
      setComment('');
      setRecommendedDish('');
      setIsWarning(false);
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
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-6"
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
                {eatery.walkMinutes[activeCampus]} phút từ {CAMPUSES[activeCampus].shortName}
              </span>
            </div>
            <h2
              id="eatery-detail-title"
              className="font-display text-xl sm:text-2xl font-extrabold text-[#1C1917] mt-0.5"
            >
              {eatery.name}
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              {eatery.address}
              {eatery.openingHours ? ` · Mở cửa: ${eatery.openingHours}` : ''}
            </p>
            {eatery.focusNote && (
              <p className="text-xs text-[#1C1917] font-medium mt-1">
                Trọng tâm: {eatery.focusNote}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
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

          {eatery.isSponsoredCombo && eatery.comboText && (
            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-sm">
              <span className="font-semibold">Ưu đãi Combo Sinh Viên: </span>
              <span>{eatery.comboText}</span>
            </div>
          )}

          {/* Menu & Peak Hours Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Menu */}
            <div>
              <h3 className="font-display text-base font-bold text-[#1C1917] mb-3">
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
            </div>

            {/* Peak Hours — Full Scrollable Day Schedule */}
            <div>
              <h3 className="font-display text-base font-bold text-[#1C1917] mb-3">
                Mức độ đông theo khung giờ (06:00 – 23:00)
              </h3>
              <div className="border border-[#E5DFD7] rounded-xl divide-y divide-[#F2EEE9] max-h-60 overflow-y-auto">
                {HOUR_PERIODS.map((period) => {
                  const status = getEateryBusynessAtHour(eatery, period.hour);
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
                      <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                        {status}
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
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    reviewFilter === 'all' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                  }`}
                >
                  Tất cả
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('verified')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    reviewFilter === 'verified' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                  }`}
                >
                  Xác thực .edu.vn
                </button>
                <button
                  type="button"
                  onClick={() => setReviewFilter('warning')}
                  className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                    reviewFilter === 'warning' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                  }`}
                >
                  Cảnh báo
                </button>
              </div>
            </div>

            {/* Write Review Form */}
            <form
              onSubmit={handleReviewSubmit}
              className="bg-[#FAF8F5] border border-[#E5DFD7] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#1C1917]">
                  Chia sẻ trải nghiệm thực tế của bạn
                </div>
                {user && isStudentEduEmail(user.email) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803D]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Tài khoản .edu.vn xác thực
                  </span>
                )}
              </div>

              {!user ? (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-1">
                  <p className="text-xs text-[#57534E]">
                    Đăng nhập tài khoản Google (khuyến khích email trường @ftu.edu.vn, @dav.edu.vn...) để viết review chống seeding ảo.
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
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                        Trường của bạn
                      </label>
                      <select
                        value={campus}
                        onChange={(e) => setCampus(e.target.value as 'FTU' | 'DAV' | 'VYA' | 'Khác')}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-[#E5DFD7] rounded-lg"
                      >
                        <option value="FTU">FTU</option>
                        <option value="DAV">DAV</option>
                        <option value="VYA">VYA</option>
                        <option value="Khác">Trường khác</option>
                      </select>
                    </div>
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
                    <div className="flex items-center justify-between mt-1.5">
                      <span className="text-[11px] text-[#57534E] tabular-nums">
                        {comment.length} / 800 ký tự
                      </span>
                      <button
                        type="submit"
                        disabled={submitting}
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
                            {rev.isStudentVerified && (
                              <>
                                <span aria-hidden="true" className="text-[#A8A095]">·</span>
                                <span className="inline-flex items-center gap-0.5 text-[#15803D] font-medium">
                                  <ShieldCheck className="w-3 h-3" />
                                  Xác thực .edu.vn
                                </span>
                              </>
                            )}
                            <span aria-hidden="true" className="text-[#A8A095]">·</span>
                            <span className="text-[#57534E]">{rev.createdAtText}</span>
                          </div>
                          <div className="text-[11px] text-[#57534E] tabular-nums mt-1 flex flex-wrap items-center gap-x-2">
                            <span>Vệ sinh {rev.hygieneRating}★</span>
                            <span aria-hidden="true">·</span>
                            <span>Tốc độ {rev.speedRating}★</span>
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

                      {!rev.isSeed && (
                        <div className="mt-2.5 flex items-center justify-end">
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
    </div>
  );
};
