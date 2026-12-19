import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ExternalLink,
  Navigation,
  Snowflake,
  Utensils,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  CrowdCheckin,
  Eatery,
  formatPriceVnd,
  getEateryBusynessAtHour,
  getEateryOpenStatus,
  getEffectiveEateryBusyness,
  getGoogleMapsWalkingUrl,
} from '../data/chuaLangData';

interface EateryCardProps {
  eatery: Eatery;
  activeCampus: CampusId;
  selectedHour: number;
  deviceDefaultHour?: number;
  deviceNow?: Date;
  liveCheckin?: CrowdCheckin;
  nowMs?: number;
  matchedMenuDish?: string | null;
  isSelected: boolean;
  isBookmarked: boolean;
  onSelect: (eatery: Eatery) => void;
  onOpenDetail: (eatery: Eatery) => void;
  onToggleBookmark: (eatery: Eatery) => void;
}

export const EateryCard: React.FC<EateryCardProps> = ({
  eatery,
  activeCampus,
  selectedHour,
  deviceDefaultHour,
  deviceNow,
  liveCheckin,
  nowMs,
  matchedMenuDish,
  isSelected,
  isBookmarked,
  onSelect,
  onOpenDetail,
  onToggleBookmark,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const [justPulsed, setJustPulsed] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);
  const walkMin = eatery.walkMinutes[activeCampus];

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const triggerPulse = () => {
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
    }
    setJustPulsed(false);
    window.requestAnimationFrame(() => {
      setJustPulsed(true);
      pulseTimerRef.current = window.setTimeout(() => {
        setJustPulsed(false);
      }, 480);
    });
  };

  const handleOpenWithPulse = () => {
    onSelect(eatery);
    triggerPulse();
    onOpenDetail(eatery);
  };

  const openStatus = getEateryOpenStatus(eatery, deviceNow || (nowMs ? new Date(nowMs) : new Date()));
  const effectiveBusy =
    deviceDefaultHour !== undefined
      ? getEffectiveEateryBusyness(eatery, selectedHour, deviceDefaultHour, liveCheckin, nowMs)
      : { level: getEateryBusynessAtHour(eatery, selectedHour), isLive: false };
  const busyStatus = effectiveBusy.level;

  const busyTextClass =
    busyStatus === 'Vắng khách'
      ? 'text-[#15803D]'
      : busyStatus === 'Đông vừa'
      ? 'text-[#B45309]'
      : busyStatus === 'Quá tải'
      ? 'text-[#B91C1C]'
      : 'text-[#78716C]';

  return (
    <article
      onMouseEnter={() => onSelect(eatery)}
      className={`bg-white border rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985] ${
        justPulsed ? 'animate-card-focus' : ''
      } ${
        isSelected
          ? 'border-[#EE3E2B] ring-2 ring-[#EE3E2B]/20 shadow-md'
          : 'border-[#E5DFD7] hover:border-[#C8BFB4]'
      }`}
    >
      {/* Clean 4:3 Food Photograph */}
      <button
        type="button"
        onClick={handleOpenWithPulse}
        className="relative aspect-[4/3] w-full bg-[#F2EEE9] overflow-hidden text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#EE3E2B]"
      >
        {eatery.imageUrl && !imgFailed ? (
          <img
            src={eatery.imageUrl}
            alt={eatery.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full p-5 flex flex-col justify-between bg-gradient-to-br from-[#F7F3EC] to-[#EAE3D7]">
            <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#57534E]">
              <span>{eatery.category}</span>
              <Utensils className="w-4 h-4 text-[#EE3E2B]/75" />
            </div>
            <p className="font-display text-lg font-bold text-[#1C1917] leading-snug line-clamp-2">
              {eatery.name}
            </p>
          </div>
        )}
      </button>

      {/* Essential Card Body — Additional Details Show on Click */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-2">
          {/* Title + Bookmark */}
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={handleOpenWithPulse}
              className="text-left min-w-0 flex-1 cursor-pointer"
            >
              <h3 className="font-display text-[17px] font-extrabold tracking-tight text-[#1C1917] leading-snug hover:text-[#EE3E2B] transition-colors line-clamp-1">
                {eatery.name}
              </h3>
              {eatery.isCommunityAdded && eatery.verificationStatus === 'pending' && (
                <span className="inline-block mt-0.5 text-[10px] font-semibold text-[#B45309]">
                  Quán mới · Chờ admin duyệt
                </span>
              )}
              {eatery.isCommunityAdded && eatery.verificationStatus === 'verified' && (
                <span className="inline-flex items-center gap-0.5 mt-0.5 text-[10px] font-semibold text-[#15803D]">
                  <CheckCircle2 className="w-3 h-3" />
                  Đã xác minh
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => onToggleBookmark(eatery)}
              aria-label={isBookmarked ? 'Bỏ lưu quán ruột' : 'Lưu quán ruột'}
              className={`p-1 -m-0.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
                isBookmarked
                  ? 'text-[#EE3E2B]'
                  : 'text-[#8C847B] hover:text-[#1C1917]'
              }`}
            >
              <Bookmark
                className="w-4 h-4"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
            </button>
          </div>

          {/* Core Price & Walking Distance */}
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono text-sm font-bold text-[#EE3E2B] tabular-nums">
              {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)}
            </span>
            <span className="font-mono text-xs font-semibold text-[#1C1917] tabular-nums">
              {walkMin >= 16 ? '>15p' : `${walkMin}p`} từ {CAMPUSES[activeCampus].shortName}
            </span>
          </div>

          {/* Core Ratings, Open Status & Current Crowdedness */}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#57534E] tabular-nums pt-0.5">
            <span
              title={
                openStatus.isClosingSoon && openStatus.minutesUntilClose
                  ? `Còn ${openStatus.minutesUntilClose} phút trước khi đóng cửa`
                  : openStatus.nextOpenLabel || eatery.openingHours || '06:00 – 22:30'
              }
              className={`font-semibold text-[11px] px-1.5 py-px rounded ${
                openStatus.isClosingSoon
                  ? 'bg-[#B45309]/12 text-[#B45309]'
                  : openStatus.isOpen
                  ? 'bg-[#15803D]/10 text-[#15803D]'
                  : 'bg-[#EAE4DC] text-[#57534E]'
              }`}
            >
              {openStatus.statusLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11.5px] font-semibold text-[#1C1917]">
              Vệ sinh {eatery.hygieneScore.toFixed(1)}★
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11.5px]">
              Nhanh {eatery.speedScore.toFixed(1)}★
            </span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold inline-flex items-center gap-1 ${busyTextClass}`}>
              {busyStatus}
              {effectiveBusy.isLive && (
                <span
                  title={`Phần lớn ${effectiveBusy.level} (${effectiveBusy.dominantPct ?? 100}%) · ${effectiveBusy.totalVotes ?? 1} người bình chọn`}
                  className="font-mono text-[10px] px-1 py-px rounded bg-[#15803D]/10 text-[#15803D]"
                >
                  Live · {effectiveBusy.totalVotes ?? 1} người
                </span>
              )}
            </span>
            {eatery.hasAC && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#0369A1] font-medium">
                  <Snowflake className="w-3 h-3" />
                  Điều hòa
                </span>
              </>
            )}
          </div>

          {matchedMenuDish && (
            <p className="text-[11.5px] text-[#2D6A3E] font-medium bg-[#2D6A3E]/8 px-2 py-1 rounded-md line-clamp-1">
              Có món: <span className="font-semibold">{matchedMenuDish}</span>
            </p>
          )}

          {eatery.hasWarningAlert && eatery.warningNote && (
            <p className="text-xs text-[#B91C1C] font-medium flex items-start gap-1.5 pt-0.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="line-clamp-1">{eatery.warningNote}</span>
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="pt-2.5 border-t border-[#F2EEE9] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleOpenWithPulse}
            className="text-xs font-semibold text-[#1C1917] hover:text-[#EE3E2B] transition-colors cursor-pointer py-1"
          >
            Xem thực đơn & Đánh giá
          </button>
          <a
            href={getGoogleMapsWalkingUrl(activeCampus, eatery)}
            target="_blank"
            rel="noopener noreferrer"
            title="Chỉ đường tới quán"
            onClick={() => {
              onSelect(eatery);
              triggerPulse();
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#EE3E2B] bg-[#EE3E2B]/8 hover:bg-[#EE3E2B] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3 h-3" />
            <span>Đi tới quán</span>
            <ExternalLink className="w-3 h-3 opacity-75" />
          </a>
        </div>
      </div>
    </article>
  );
};
