import React, { useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  ExternalLink,
  Navigation,
  Snowflake,
  Utensils,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  getGoogleMapsWalkingUrl,
  TimeSlotId,
} from '../data/chuaLangData';

interface EateryCardProps {
  eatery: Eatery;
  activeCampus: CampusId;
  activeTimeSlot: TimeSlotId;
  isSelected: boolean;
  isBookmarked: boolean;
  onSelect: (eatery: Eatery) => void;
  onOpenDetail: (eatery: Eatery) => void;
  onToggleBookmark: (eatery: Eatery) => void;
}

export const EateryCard: React.FC<EateryCardProps> = ({
  eatery,
  activeCampus,
  activeTimeSlot,
  isSelected,
  isBookmarked,
  onSelect,
  onOpenDetail,
  onToggleBookmark,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const walkMin = eatery.walkMinutes[activeCampus];
  const busyStatus = eatery.peakHours[activeTimeSlot];

  const busyTextClass =
    busyStatus === 'Vắng khách'
      ? 'text-[#15803D]'
      : busyStatus === 'Đông vừa'
      ? 'text-[#B45309]'
      : 'text-[#B91C1C]';

  return (
    <article
      onMouseEnter={() => onSelect(eatery)}
      className={`bg-white border rounded-xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 ${
        isSelected
          ? 'border-[#EE3E2B] ring-1 ring-[#EE3E2B]/20'
          : 'border-[#E5DFD7] hover:border-[#C8BFB4]'
      }`}
    >
      {/* 4:3 Visual Header (Generated Photo or Typographic Street Card) */}
      <button
        type="button"
        onClick={() => onOpenDetail(eatery)}
        className="relative aspect-[4/3] w-full bg-[#F2EEE9] overflow-hidden text-left cursor-pointer group focus-visible:outline-2 focus-visible:outline-[#EE3E2B]"
      >
        {eatery.imageUrl && !imgFailed ? (
          <img
            src={eatery.imageUrl}
            alt={`${eatery.name} - ${eatery.signatureDish}`}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full p-5 flex flex-col justify-between bg-gradient-to-br from-[#F7F3EC] to-[#EAE3D7]">
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <span className="font-medium">{eatery.category}</span>
              <Utensils className="w-4 h-4 text-[#EE3E2B]/75" />
            </div>
            <div>
              <p className="font-display text-lg font-bold text-[#1C1917] leading-snug line-clamp-2">
                {eatery.signatureDish}
              </p>
              <p className="text-xs text-[#57534E] mt-1 truncate">{eatery.address}</p>
            </div>
          </div>
        )}
      </button>

      {/* Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          {/* Quiet 1-line kicker (no pill badges) */}
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs text-[#57534E] truncate">
              <span>{eatery.areaZone}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{eatery.category}</span>
            </div>
            <button
              type="button"
              onClick={() => onToggleBookmark(eatery)}
              aria-label={isBookmarked ? 'Bỏ lưu quán ruột' : 'Lưu quán ruột'}
              className={`p-1.5 -m-1 rounded-lg transition-colors cursor-pointer ${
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

          <button
            type="button"
            onClick={() => onOpenDetail(eatery)}
            className="text-left w-full cursor-pointer"
          >
            <h3 className="font-display text-base font-bold text-[#1C1917] leading-snug hover:text-[#EE3E2B] transition-colors line-clamp-1">
              {eatery.name}
            </h3>
          </button>

          {/* Unboxed key metadata line */}
          <div className="text-[13px] text-[#1C1917] font-medium tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span>{walkMin} phút từ {CAMPUSES[activeCampus].shortName}</span>
            <span aria-hidden="true" className="text-[#A8A095]">·</span>
            <span>
              {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)}
            </span>
            {eatery.hasAC && (
              <>
                <span aria-hidden="true" className="text-[#A8A095]">·</span>
                <span className="inline-flex items-center gap-1 text-[#0369A1]">
                  <Snowflake className="w-3.5 h-3.5" />
                  Điều hòa
                </span>
              </>
            )}
          </div>

          {/* Ratings & Current Busyness */}
          <div className="text-xs text-[#57534E] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
            <span>Vệ sinh {eatery.hygieneScore.toFixed(1)}★</span>
            <span aria-hidden="true">·</span>
            <span>Nhanh {eatery.speedScore.toFixed(1)}★</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${busyTextClass}`}>{busyStatus}</span>
          </div>

          {eatery.isSponsoredCombo && eatery.comboText && (
            <p className="text-xs text-[#B45309] font-medium pt-1 line-clamp-1">
              Ưu đãi SV: {eatery.comboText}
            </p>
          )}

          {eatery.hasWarningAlert && eatery.warningNote && (
            <p className="text-xs text-[#B91C1C] font-medium pt-1 flex items-start gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span className="line-clamp-2">{eatery.warningNote}</span>
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="pt-2 border-t border-[#F2EEE9] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onOpenDetail(eatery)}
            className="text-xs font-semibold text-[#1C1917] hover:text-[#EE3E2B] transition-colors cursor-pointer py-1"
          >
            Thực đơn & Đánh giá ({eatery.reviewCount})
          </button>
          <a
            href={getGoogleMapsWalkingUrl(activeCampus, eatery)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onSelect(eatery)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#EE3E2B] bg-[#EE3E2B]/8 hover:bg-[#EE3E2B] hover:text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Navigation className="w-3 h-3" />
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3 opacity-75" />
          </a>
        </div>
      </div>
    </article>
  );
};
