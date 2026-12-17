import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Clock,
  ExternalLink,
  Navigation,
  RotateCcw,
  Snowflake,
  Users,
} from 'lucide-react';
import {
  BusyLevel,
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  getEateryBusynessAtHour,
  getGoogleMapsWalkingUrl,
  getPeriodForHour,
  HOUR_PERIODS,
} from '../data/chuaLangData';

interface ChuaLangMapProps {
  eateries: Eatery[];
  activeCampus: CampusId;
  selectedHour: number;
  deviceDefaultHour: number;
  deviceClockText: string;
  onHourChange: (hour: number) => void;
  selectedEateryId: string | null;
  onSelectEatery: (eatery: Eatery) => void;
  onOpenDetail: (eatery: Eatery) => void;
}

function getBusyColor(level: BusyLevel): { text: string; bg: string } {
  if (level === 'Vắng khách') {
    return { text: 'text-[#15803D]', bg: 'bg-[#15803D]/10' };
  }
  if (level === 'Đông vừa') {
    return { text: 'text-[#B45309]', bg: 'bg-[#B45309]/10' };
  }
  if (level === 'Quá tải') {
    return { text: 'text-[#B91C1C]', bg: 'bg-[#B91C1C]/10' };
  }
  return { text: 'text-[#57534E]', bg: 'bg-[#EAE4DC]' };
}

export const ChuaLangMap: React.FC<ChuaLangMapProps> = ({
  eateries,
  activeCampus,
  selectedHour,
  deviceDefaultHour,
  deviceClockText,
  onHourChange,
  selectedEateryId,
  onSelectEatery,
  onOpenDetail,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeOptionRef = useRef<HTMLButtonElement>(null);

  const campus = CAMPUSES[activeCampus];
  const selectedEatery =
    eateries.find((e) => e.id === selectedEateryId) || eateries[0] || null;
  const activePeriod = getPeriodForHour(selectedHour);
  const isViewingLivePhoneHour = selectedHour === deviceDefaultHour;

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    if (dropdownOpen && activeOptionRef.current) {
      activeOptionRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [dropdownOpen]);

  return (
    <div className="bg-white border border-[#E5DFD7] rounded-xl overflow-hidden flex flex-col">
      {/* Map Toolbar: Real-time Device Clock + Scrollable Period Selector */}
      <div className="px-4 py-3 border-b border-[#E5DFD7] flex flex-wrap items-center justify-between gap-2.5 bg-[#FAF8F5]">
        <div className="flex items-center gap-2 min-w-0">
          <Navigation className="w-4 h-4 text-[#EE3E2B] shrink-0" />
          <span className="text-xs sm:text-sm font-semibold text-[#1C1917] truncate">
            Bản đồ từ {campus.shortName}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Device Real-Time Clock Sync */}
          {!isViewingLivePhoneHour && (
            <button
              type="button"
              onClick={() => onHourChange(deviceDefaultHour)}
              title="Quay về đúng giờ trên máy của bạn"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[#EE3E2B] bg-[#EE3E2B]/10 rounded-lg hover:bg-[#EE3E2B]/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Giờ máy ({deviceClockText})</span>
            </button>
          )}

          {/* Scrollable Time Period Dropdown (06:00 – 23:00+) */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen((o) => !o)}
              aria-haspopup="listbox"
              aria-expanded={dropdownOpen}
              className="inline-flex items-center gap-2 px-3 py-1.5 bg-white border border-[#D6CFC4] rounded-lg text-xs font-medium text-[#1C1917] hover:border-[#EE3E2B] transition-colors cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-[#EE3E2B] shrink-0" />
              <span className="font-mono font-semibold tabular-nums">
                {activePeriod.rangeLabel}
              </span>
              {isViewingLivePhoneHour && (
                <span className="text-[11px] text-[#15803D] font-semibold">
                  · Hiện tại ({deviceClockText})
                </span>
              )}
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#57534E] transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div
                role="listbox"
                aria-label="Chọn khung giờ kiểm tra độ đông"
                className="absolute right-0 mt-1.5 w-68 max-h-64 overflow-y-auto bg-white border border-[#E5DFD7] rounded-xl shadow-lg z-40 py-1 divide-y divide-[#F5F2EC]"
              >
                <div className="px-3 py-1.5 text-[11px] text-[#57534E] bg-[#FAF8F5] sticky top-0 border-b border-[#E5DFD7]">
                  Giờ máy của bạn: <span className="font-mono font-bold text-[#1C1917]">{deviceClockText}</span>
                </div>
                {HOUR_PERIODS.map((period) => {
                  const isCurrentSelected = period.hour === selectedHour;
                  const isLivePhoneSlot = period.hour === deviceDefaultHour;
                  return (
                    <button
                      key={period.hour}
                      ref={isCurrentSelected ? activeOptionRef : undefined}
                      type="button"
                      role="option"
                      aria-selected={isCurrentSelected}
                      onClick={() => {
                        onHourChange(period.hour);
                        setDropdownOpen(false);
                      }}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                        isCurrentSelected
                          ? 'bg-[#EE3E2B]/10 text-[#EE3E2B] font-semibold'
                          : 'text-[#1C1917] hover:bg-[#FAF8F5]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-semibold tabular-nums">
                          {period.rangeLabel}
                        </div>
                        <div className="text-[11px] text-[#57534E] truncate">
                          {period.contextLabel}
                        </div>
                      </div>
                      {isLivePhoneSlot && (
                        <span className="text-[10px] font-semibold text-[#15803D] shrink-0">
                          Hiện tại
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Vector Neighborhood Map */}
      <div className="relative w-full h-[380px] sm:h-[430px] bg-[#F5F2EC] select-none overflow-hidden">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <rect x="0" y="0" width="100" height="100" fill="#F5F2EC" />

          {/* Urban blocks */}
          <rect x="6" y="8" width="22" height="32" rx="2" fill="#EDE8DF" />
          <rect x="33" y="8" width="32" height="32" rx="2" fill="#EDE8DF" />
          <rect x="70" y="8" width="24" height="32" rx="2" fill="#EDE8DF" />
          <rect x="6" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
          <rect x="42" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
          <rect x="76" y="62" width="18" height="30" rx="2" fill="#EDE8DF" />

          <ellipse cx="14" cy="76" rx="6" ry="9" fill="#DCE8EE" />
          <text x="14" y="77" textAnchor="middle" fontSize="2.3" fill="#547386" fontWeight="600">
            Hồ Láng
          </text>

          {/* Main Chua Lang Street */}
          <path
            d="M 2 45 Q 45 48 96 58"
            stroke="#FFFFFF"
            strokeWidth="5.2"
            fill="none"
            strokeLinecap="round"
          />
          <path
            d="M 2 45 Q 45 48 96 58"
            stroke="#D6CFC4"
            strokeWidth="0.6"
            strokeDasharray="1.5 1.5"
            fill="none"
          />

          <path d="M 88 2 L 96 98" stroke="#FFFFFF" strokeWidth="4.5" fill="none" />
          <path d="M 25 46 L 25 14" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />
          <path d="M 52 49 L 52 24" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
          <path d="M 69 52 L 69 18" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />

          <text
            x="47"
            y="49.2"
            fontSize="2.5"
            fill="#6E675F"
            fontWeight="700"
            letterSpacing="0.15"
            transform="rotate(6 47 49)"
          >
            PHỐ CHÙA LÁNG
          </text>
          <text x="22.5" y="19" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(-90 22.5 19)">
            Ngõ 91
          </text>
          <text x="66.8" y="23" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(-90 66.8 23)">
            Ngõ 59
          </text>
          <text x="90" y="24" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(84 90 24)">
            Nguyễn Chí Thanh
          </text>

          <circle
            cx={campus.mapX}
            cy={campus.mapY}
            r="16"
            fill="#EE3E2B"
            fillOpacity="0.04"
            stroke="#EE3E2B"
            strokeOpacity="0.35"
            strokeWidth="0.45"
            strokeDasharray="1.4 1.2"
          />
          <circle
            cx={campus.mapX}
            cy={campus.mapY}
            r="30"
            fill="none"
            stroke="#EE3E2B"
            strokeOpacity="0.2"
            strokeWidth="0.4"
            strokeDasharray="1.4 1.4"
          />
        </svg>

        {/* Campus Gate Markers */}
        {(Object.keys(CAMPUSES) as CampusId[]).map((cid) => {
          const c = CAMPUSES[cid];
          const isCurrent = cid === activeCampus;
          return (
            <div
              key={cid}
              style={{ left: `${c.mapX}%`, top: `${c.mapY}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none"
            >
              <div
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold tracking-tight border whitespace-nowrap ${
                  isCurrent
                    ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-sm'
                    : 'bg-white/90 text-[#57534E] border-[#D6CFC4]'
                }`}
              >
                {c.shortName}
              </div>
            </div>
          );
        })}

        {/* Eatery Pins */}
        {eateries.map((eatery) => {
          const isSelected = selectedEatery?.id === eatery.id;
          const busy = getEateryBusynessAtHour(eatery, selectedHour);
          const isWarning = Boolean(eatery.hasWarningAlert);

          return (
            <button
              key={eatery.id}
              type="button"
              onClick={() => onSelectEatery(eatery)}
              style={{ left: `${eatery.mapX}%`, top: `${eatery.mapY}%` }}
              aria-label={`Chọn quán ${eatery.name}`}
              className={`absolute -translate-x-1/2 -translate-y-full transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EE3E2B] ${
                isSelected ? 'z-30 scale-115' : 'z-20 hover:z-30 hover:scale-105'
              }`}
            >
              <div className="flex flex-col items-center">
                {isSelected && (
                  <span className="mb-1 px-2 py-0.5 rounded-md bg-[#1C1917] text-white text-[10px] font-semibold whitespace-nowrap shadow-sm">
                    {eatery.name} · {formatPriceVnd(eatery.priceMin)}
                  </span>
                )}
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center border-2 shadow-sm ${
                    isWarning
                      ? 'bg-[#B91C1C] border-white text-white'
                      : isSelected
                      ? 'bg-[#EE3E2B] border-white text-white'
                      : busy === 'Đóng cửa'
                      ? 'bg-[#E5DFD7] border-[#A8A095] text-[#57534E]'
                      : busy === 'Quá tải'
                      ? 'bg-white border-[#B91C1C] text-[#B91C1C]'
                      : busy === 'Đông vừa'
                      ? 'bg-white border-[#B45309] text-[#B45309]'
                      : 'bg-white border-[#15803D] text-[#15803D]'
                  }`}
                >
                  <span className="font-mono text-[10px] font-bold tabular-nums">
                    {eatery.walkMinutes[activeCampus]}p
                  </span>
                </div>
              </div>
            </button>
          );
        })}

        {/* Compact Map Legend (top-left) */}
        <div className="absolute top-3 left-3 z-10 bg-white/95 backdrop-blur-xs border border-[#E5DFD7] rounded-lg px-2.5 py-1.5 flex items-center gap-3 text-[11px] text-[#57534E]">
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#15803D]" />
            Vắng
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#B45309]" />
            Đông vừa
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#B91C1C]" />
            Quá tải
          </span>
          <span className="hidden sm:inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#A8A095]" />
            Đóng cửa
          </span>
        </div>
      </div>

      {/* Selected Eatery Quick Card & Direct Google Maps Walking Redirect */}
      {selectedEatery ? (
        <div className="p-4 border-t border-[#E5DFD7] bg-white space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="font-mono text-[11px] text-[#57534E] tabular-nums">
                Đi bộ {selectedEatery.walkMinutes[activeCampus]}p từ {campus.shortName}
              </div>
              <h3 className="font-display text-lg font-extrabold text-[#1C1917] truncate mt-0.5">
                {selectedEatery.name}
              </h3>
            </div>
            <div className="text-right shrink-0">
              <div className="font-mono text-sm font-bold text-[#EE3E2B] tabular-nums">
                {formatPriceVnd(selectedEatery.priceMin)}–{formatPriceVnd(selectedEatery.priceMax)}
              </div>
              <div className="font-mono text-[11px] text-[#57534E] tabular-nums">
                Vệ sinh {selectedEatery.hygieneScore.toFixed(1)}★
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
            {(() => {
              const busy = getEateryBusynessAtHour(selectedEatery, selectedHour);
              const style = getBusyColor(busy);
              return (
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-semibold ${style.bg} ${style.text}`}
                >
                  <Users className="w-3.5 h-3.5" />
                  {busy} lúc {activePeriod.rangeLabel}
                </span>
              );
            })()}
            {selectedEatery.hasAC && (
              <span className="inline-flex items-center gap-1 text-[#0369A1] font-medium">
                <Snowflake className="w-3.5 h-3.5" />
                Điều hòa
              </span>
            )}
            {selectedEatery.hasWarningAlert && (
              <span className="inline-flex items-center gap-1 text-[#B91C1C] font-medium">
                <AlertTriangle className="w-3.5 h-3.5" />
                Có cảnh báo
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 pt-1">
            <a
              href={getGoogleMapsWalkingUrl(activeCampus, selectedEatery)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#EE3E2B] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap"
            >
              <Navigation className="w-4 h-4 shrink-0" />
              <span>Chỉ đường Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
            </a>
            <button
              type="button"
              onClick={() => onOpenDetail(selectedEatery)}
              className="px-4 py-2 bg-[#F2EEE9] text-[#1C1917] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#E5DFD7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Chi tiết & Thực đơn
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 border-t border-[#E5DFD7] text-sm text-[#57534E]">
          Không có quán nào khớp bộ lọc hiện tại để hiển thị trên bản đồ.
        </div>
      )}
    </div>
  );
};
