import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  List,
  Maximize2,
  Minimize2,
  Navigation,
  Radio,
  RotateCcw,
  Search,
  Snowflake,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BusyLevel,
  CAMPUSES,
  CampusId,
  CrowdCheckin,
  Eatery,
  EateryCategory,
  formatPriceVnd,
  getEateryOpenStatus,
  getEffectiveEateryBusyness,
  getGoogleMapsWalkingUrl,
  getPeriodForHour,
  HOUR_PERIODS,
} from '../data/chuaLangData';

const MAP_FILTER_CATEGORIES: ('Tất cả' | EateryCategory)[] = [
  'Tất cả',
  'Cơm & Xôi',
  'Bún & Phở',
  'Bánh mì & Ăn nhanh',
  'Chè & Đồ uống',
  'Mì & Quán ngồi',
];

interface ChuaLangMapProps {
  eateries: Eatery[];
  activeCampus: CampusId;
  onSelectCampus?: (campus: CampusId) => void;
  selectedHour: number;
  deviceDefaultHour: number;
  deviceClockText: string;
  deviceNow?: Date;
  nowMs?: number;
  liveCheckinsByEatery?: Record<string, CrowdCheckin>;
  onHourChange: (hour: number) => void;
  selectedEateryId: string | null;
  onSelectEatery: (eatery: Eatery) => void;
  onOpenDetail: (eatery: Eatery) => void;
  searchQuery?: string;
  onSearchChange?: (value: string) => void;
  filterOpenNow?: boolean;
  onToggleOpenNow?: () => void;
  filterQuietNow?: boolean;
  onToggleQuietNow?: () => void;
  filterUnder5Min?: boolean;
  onToggleUnder5Min?: () => void;
  filterUnder25k?: boolean;
  onToggleUnder25k?: () => void;
  selectedCategory?: 'Tất cả' | EateryCategory;
  onCategoryChange?: (category: 'Tất cả' | EateryCategory) => void;
  onResetFilters?: () => void;
  mobileMapActive?: boolean;
  onSwitchToList?: () => void;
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

// Natural neighborhood coordinate aspect ratio (width / height) so SVG shapes & pins never stretch
const MAP_STAGE_RATIO = 1.18;

function getChuaLangRoadY(x: number): number {
  return 43.8 + (Math.max(0, Math.min(100, x)) / 100) * 14.5;
}

function buildWalkingPath(
  campusX: number,
  campusY: number,
  eateryX: number,
  eateryY: number
): { d: string; labelX: number; labelY: number } {
  const dist = Math.hypot(eateryX - campusX, eateryY - campusY);
  if (dist < 10) {
    return {
      d: `M ${campusX} ${campusY} L ${eateryX} ${eateryY}`,
      labelX: (campusX + eateryX) / 2,
      labelY: (campusY + eateryY) / 2 - 2.2,
    };
  }
  const startRoadY = getChuaLangRoadY(campusX);
  const endRoadY = getChuaLangRoadY(eateryX);
  const midX = (campusX + eateryX) / 2;
  return {
    d: `M ${campusX} ${campusY} L ${campusX} ${startRoadY.toFixed(1)} L ${eateryX} ${endRoadY.toFixed(1)} L ${eateryX} ${eateryY}`,
    labelX: midX,
    labelY: getChuaLangRoadY(midX) - 2.4,
  };
}

export const ChuaLangMap: React.FC<ChuaLangMapProps> = ({
  eateries,
  activeCampus,
  onSelectCampus,
  selectedHour,
  deviceDefaultHour,
  deviceClockText,
  deviceNow,
  nowMs,
  liveCheckinsByEatery,
  onHourChange,
  selectedEateryId,
  onSelectEatery,
  onOpenDetail,
  searchQuery = '',
  onSearchChange,
  filterOpenNow = false,
  onToggleOpenNow,
  filterQuietNow = false,
  onToggleQuietNow,
  filterUnder5Min = false,
  onToggleUnder5Min,
  filterUnder25k = false,
  onToggleUnder25k,
  selectedCategory = 'Tất cả',
  onCategoryChange,
  onResetFilters,
  mobileMapActive = false,
  onSwitchToList,
}) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(true);
  const [cardPulseKey, setCardPulseKey] = useState<number>(0);
  const didMountPulseRef = useRef<boolean>(false);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 520,
    height: 430,
  });

  const dropdownRef = useRef<HTMLDivElement>(null);
  const activeOptionRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  } | null>(null);

  const campus = CAMPUSES[activeCampus];
  const selectedIndex = eateries.findIndex((e) => e.id === selectedEateryId);
  const resolvedIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const selectedEatery = eateries[resolvedIndex] || null;
  const activePeriod = getPeriodForHour(selectedHour);
  const isViewingLivePhoneHour = selectedHour === deviceDefaultHour;
  const currentTimeDate = deviceNow || (nowMs ? new Date(nowMs) : new Date());

  useEffect(() => {
    if (!didMountPulseRef.current) {
      didMountPulseRef.current = true;
      return;
    }
    if (selectedEatery?.id) {
      setCardPulseKey((k) => k + 1);
    }
  }, [selectedEatery?.id]);

  const handleCycleEatery = (delta: number) => {
    if (eateries.length <= 1) return;
    const nextIdx = (resolvedIndex + delta + eateries.length) % eateries.length;
    onSelectEatery(eateries[nextIdx]);
    setMobileSheetOpen(true);
  };

  const MIN_ZOOM = 1;
  const MAX_ZOOM = 2.75;
  const ZOOM_STEP = 0.35;

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setViewportSize({ width: rect.width, height: rect.height });
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFullscreen, mobileMapActive, mobileSheetOpen]);

  const clampPan = (nextX: number, nextY: number, targetZoom: number) => {
    const { width, height } = viewportSize;
    if (width <= 0 || height <= 0 || targetZoom <= 1) return { x: 0, y: 0 };
    const maxOffsetX = (width * (targetZoom - 1)) / 2 + (isFullscreen ? 120 : 40);
    const maxOffsetY = (height * (targetZoom - 1)) / 2 + (isFullscreen ? 80 : 30);
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nextX)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, nextY)),
    };
  };

  const applyZoom = (nextZoomRaw: number) => {
    const nextZoom = Number(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, nextZoomRaw)).toFixed(2));
    setZoom(nextZoom);
    if (nextZoom <= 1) {
      setPan({ x: 0, y: 0 });
    } else {
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom));
    }
  };

  const resetZoomAndPan = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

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

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  useEffect(() => {
    setPan((prev) => clampPan(prev.x, prev.y, zoom));
  }, [isFullscreen, zoom, viewportSize.width, viewportSize.height]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a')) return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setPan(clampPan(drag.originX + dx, drag.originY + dy, zoom));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;
    setIsDragging(false);
  };

  // Keep proportional map stage centered inside the viewport so shapes, circles, and labels never stretch
  const { width: vw, height: vh } = viewportSize;
  const stageWidth = vw / vh > MAP_STAGE_RATIO ? vh * MAP_STAGE_RATIO : vw;
  const stageHeight = vw / vh > MAP_STAGE_RATIO ? vh : vw / MAP_STAGE_RATIO;
  const stageLeft = (vw - stageWidth) / 2;
  const stageTop = (vh - stageHeight) / 2;

  const pinCompensateScale = zoom > 1 ? Number((1 / Math.pow(zoom, 0.65)).toFixed(3)) : 1;

  const selectedOpenStatus = selectedEatery
    ? getEateryOpenStatus(selectedEatery, currentTimeDate)
    : null;

  const selectedQuickCard = selectedEatery ? (
    <div className="space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[11px] text-[#57534E] tabular-nums flex flex-wrap items-center gap-1.5">
            <span>Đi bộ {selectedEatery.walkMinutes[activeCampus]}p từ {campus.shortName}</span>
            {selectedOpenStatus && (
              <span
                className={`font-sans px-1.5 py-px rounded text-[10px] font-semibold ${
                  selectedOpenStatus.isClosingSoon
                    ? 'bg-[#B45309]/12 text-[#B45309]'
                    : selectedOpenStatus.isOpen
                    ? 'bg-[#15803D]/10 text-[#15803D]'
                    : 'bg-[#EAE4DC] text-[#57534E]'
                }`}
              >
                {selectedOpenStatus.statusLabel}
              </span>
            )}
          </div>
          <h3 className="font-display text-base sm:text-lg font-extrabold text-[#1C1917] truncate mt-0.5">
            {selectedEatery.name}
          </h3>
          {selectedEatery.signatureDish && (
            <p className="text-[11px] text-[#57534E] truncate">
              Món nổi bật: <span className="font-medium text-[#1C1917]">{selectedEatery.signatureDish}</span>
            </p>
          )}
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

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {(() => {
          const eff = getEffectiveEateryBusyness(
            selectedEatery,
            selectedHour,
            deviceDefaultHour,
            liveCheckinsByEatery?.[selectedEatery.id],
            nowMs
          );
          const style = getBusyColor(eff.level);
          return (
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md font-semibold ${style.bg} ${style.text}`}
            >
              {eff.isLive ? <Radio className="w-3.5 h-3.5" /> : <Users className="w-3.5 h-3.5" />}
              {eff.level}{' '}
              {eff.isLive
                ? `· Trực tiếp (${eff.dominantPct ?? 100}% · ${eff.totalVotes ?? 1} người)`
                : `lúc ${activePeriod.rangeLabel}`}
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

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <a
          href={getGoogleMapsWalkingUrl(activeCampus, selectedEatery)}
          target="_blank"
          rel="noopener noreferrer"
          title="Chỉ đường tới quán"
          className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#EE3E2B] text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap"
        >
          <Navigation className="w-3.5 h-3.5 shrink-0" />
          <span>Chỉ đường</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-85" />
        </a>
        <button
          type="button"
          onClick={() => onOpenDetail(selectedEatery)}
          className="flex-1 min-w-[145px] inline-flex items-center justify-center px-3 py-2 bg-[#F2EEE9] text-[#1C1917] text-xs sm:text-sm font-semibold rounded-lg hover:bg-[#E5DFD7] transition-colors whitespace-nowrap cursor-pointer"
        >
          Chi tiết & Thực đơn
        </button>
      </div>
    </div>
  ) : (
    <div className="text-sm text-[#57534E]">
      Không có quán nào khớp bộ lọc hiện tại để hiển thị trên bản đồ.
    </div>
  );

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-[45] bg-[#F5F2EC] flex flex-col w-screen h-screen overflow-hidden'
          : ''
      }
    >
      <div
        className={
          isFullscreen
            ? 'flex-1 min-h-0 flex flex-col bg-[#F5F2EC]'
            : 'bg-white border border-[#E5DFD7] rounded-xl overflow-hidden flex flex-col'
        }
      >
        {/* Map Toolbar: Real-time Device Clock + Scrollable Period Selector + Fullscreen Toggle */}
        <div
          className={`px-4 py-2.5 border-b border-[#E5DFD7] flex flex-wrap items-center justify-between gap-2.5 ${
            isFullscreen ? 'bg-white/95 backdrop-blur-sm z-30' : 'bg-[#FAF8F5]'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={campus.logoUrl}
                alt={campus.fullName}
                className="w-5 h-5 rounded-full object-contain bg-white border border-[#E5DFD7] shrink-0"
              />
              <span className="text-xs sm:text-sm font-semibold text-[#1C1917] truncate">
                Bản đồ từ {campus.shortName}
              </span>
            </div>

            {isFullscreen && onSelectCampus && (
              <div className="hidden md:inline-flex items-center p-0.5 bg-[#F2EEE9] rounded-lg">
                {(['FTU', 'DAV', 'VYA'] as CampusId[]).map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onSelectCampus(cid)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      activeCampus === cid
                        ? 'bg-white text-[#EE3E2B] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    <img
                      src={CAMPUSES[cid].logoUrl}
                      alt=""
                      className="w-3.5 h-3.5 rounded-full object-contain bg-white shrink-0"
                    />
                    <span>{CAMPUSES[cid].shortName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mobileMapActive && onSwitchToList && !isFullscreen && (
              <button
                type="button"
                onClick={onSwitchToList}
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-bold bg-[#1C1917] text-white rounded-lg hover:bg-[#332E2A] transition-colors cursor-pointer"
              >
                <List className="w-3.5 h-3.5" />
                <span>Danh sách ({eateries.length})</span>
              </button>
            )}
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

            <button
              type="button"
              onClick={() => setIsFullscreen((v) => !v)}
              aria-label={isFullscreen ? 'Thu nhỏ bản đồ' : 'Mở rộng bản đồ toàn màn hình'}
              title={isFullscreen ? 'Thu nhỏ bản đồ (Esc)' : 'Mở toàn màn hình'}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isFullscreen
                  ? 'bg-[#1C1917] text-white border-[#1C1917] hover:bg-[#332E2A]'
                  : 'bg-white text-[#1C1917] border-[#D6CFC4] hover:border-[#EE3E2B] hover:text-[#EE3E2B]'
              }`}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span>Thu nhỏ</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Toàn màn hình</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Fullscreen Quick Filter Bar */}
        {isFullscreen &&
          (onSearchChange ||
            onToggleOpenNow ||
            onToggleQuietNow ||
            onToggleUnder5Min ||
            onToggleUnder25k ||
            onCategoryChange) && (
            <div className="px-4 py-2 border-b border-[#E5DFD7] bg-[#FAF8F5] flex flex-wrap items-center justify-between gap-2 z-20">
              <div className="flex flex-wrap items-center gap-1.5">
                {onSearchChange && (
                  <div className="relative w-44 sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[#8C847B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder="Tìm quán, món ăn, ngõ..."
                      className="w-full pl-8 pr-2.5 py-1 text-xs bg-white border border-[#D6CFC4] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                    />
                  </div>
                )}

                {onToggleOpenNow && (
                  <button
                    type="button"
                    aria-pressed={filterOpenNow}
                    onClick={onToggleOpenNow}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      filterOpenNow
                        ? 'bg-[#EE3E2B] text-white border-[#C82817]'
                        : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431]'
                    }`}
                  >
                    {filterOpenNow && <Check className="w-3 h-3 shrink-0" />}
                    <span>Đang mở cửa</span>
                  </button>
                )}

                {onToggleQuietNow && (
                  <button
                    type="button"
                    aria-pressed={filterQuietNow}
                    onClick={onToggleQuietNow}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      filterQuietNow
                        ? 'bg-[#EE3E2B] text-white border-[#C82817]'
                        : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431]'
                    }`}
                  >
                    {filterQuietNow && <Check className="w-3 h-3 shrink-0" />}
                    <span>Né quán quá tải</span>
                  </button>
                )}

                {onToggleUnder5Min && (
                  <button
                    type="button"
                    aria-pressed={filterUnder5Min}
                    onClick={onToggleUnder5Min}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      filterUnder5Min
                        ? 'bg-[#EE3E2B] text-white border-[#C82817]'
                        : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431]'
                    }`}
                  >
                    {filterUnder5Min && <Check className="w-3 h-3 shrink-0" />}
                    <span>Đi bộ ≤ 5 phút</span>
                  </button>
                )}

                {onToggleUnder25k && (
                  <button
                    type="button"
                    aria-pressed={filterUnder25k}
                    onClick={onToggleUnder25k}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      filterUnder25k
                        ? 'bg-[#EE3E2B] text-white border-[#C82817]'
                        : 'bg-[#2D6A3E] text-white border-[#235431] hover:bg-[#235431]'
                    }`}
                  >
                    {filterUnder25k && <Check className="w-3 h-3 shrink-0" />}
                    <span>Suất dưới 25k</span>
                  </button>
                )}

                {onCategoryChange && (
                  <select
                    aria-label="Lọc theo loại món trên bản đồ"
                    value={selectedCategory}
                    onChange={(e) =>
                      onCategoryChange(e.target.value as 'Tất cả' | EateryCategory)
                    }
                    className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#D6CFC4] rounded-lg"
                  >
                    {MAP_FILTER_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat === 'Tất cả' ? 'Tất cả loại món' : cat}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#57534E]">
                <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                  {eateries.length} quán
                </span>
                {onResetFilters &&
                  (searchQuery.trim() ||
                    filterOpenNow ||
                    filterQuietNow ||
                    filterUnder5Min ||
                    filterUnder25k ||
                    selectedCategory !== 'Tất cả') && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="inline-flex items-center gap-1 font-semibold text-[#EE3E2B] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Đặt lại</span>
                    </button>
                  )}
              </div>
            </div>
          )}

        {/* Interactive Neighborhood Map Viewport */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={(e) => {
            if (!isFullscreen) return;
            applyZoom(zoom + (e.deltaY < 0 ? 0.2 : -0.2));
          }}
          className={`relative w-full bg-[#F5F2EC] select-none overflow-hidden ${
            isFullscreen
              ? 'flex-1 min-h-0'
              : mobileMapActive
              ? mobileSheetOpen
                ? 'h-[54vh] min-h-[340px] lg:h-[430px]'
                : 'h-[70vh] min-h-[420px] lg:h-[430px]'
              : 'h-[380px] sm:h-[430px]'
          } ${zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
        >
          {/* Zoom & Pan Transform Layer */}
          <div
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            }}
            className={`absolute inset-0 origin-center ${
              isDragging ? '' : 'transition-transform duration-150 ease-out'
            }`}
          >
            {/* Proportional Coordinate Stage (prevents SVG distortion in wide/tall screens) */}
            <div
              style={{
                left: `${stageLeft}px`,
                top: `${stageTop}px`,
                width: `${stageWidth}px`,
                height: `${stageHeight}px`,
              }}
              className="absolute"
            >
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="xMidYMid meet"
                overflow="visible"
                className="absolute inset-0 w-full h-full overflow-visible"
                aria-hidden="true"
              >
                {/* Seamless extended neighborhood canvas for wide/tall screens */}
                <rect x="-150" y="-120" width="400" height="340" fill="#F5F2EC" />

                {/* Surrounding Neighborhood Urban Blocks (left/right/top/bottom extensions) */}
                <rect x="-60" y="8" width="60" height="32" rx="2.5" fill="#EDE8DF" />
                <rect x="-60" y="54" width="60" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="-60" y="-36" width="84" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="6" y="-36" width="22" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="33" y="-36" width="32" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="70" y="-36" width="14" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="96" y="-36" width="54" height="38" rx="2.5" fill="#EDE8DF" />
                <rect x="98" y="8" width="52" height="44" rx="2.5" fill="#EDE8DF" />
                <rect x="100" y="60" width="50" height="36" rx="2.5" fill="#EDE8DF" />
                <rect x="6" y="98" width="30" height="34" rx="2.5" fill="#EDE8DF" />
                <rect x="42" y="98" width="30" height="34" rx="2.5" fill="#EDE8DF" />
                <rect x="78" y="98" width="20" height="34" rx="2.5" fill="#EDE8DF" />

                {/* Core Chua Lang Urban Blocks */}
                <rect x="6" y="8" width="22" height="32" rx="2" fill="#EDE8DF" />
                <rect x="33" y="8" width="32" height="32" rx="2" fill="#EDE8DF" />
                <rect x="70" y="8" width="14" height="32" rx="2" fill="#EDE8DF" />
                <rect x="6" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
                <rect x="42" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
                <rect x="76" y="62" width="15" height="30" rx="2" fill="#EDE8DF" />

                {/* Ho Lang (Natural Round-ish Lake) */}
                <ellipse cx="14" cy="76" rx="6.5" ry="7.8" fill="#DCE8EE" stroke="#C5D8E2" strokeWidth="0.35" />
                <text x="14" y="76.8" textAnchor="middle" fontSize="2.3" fill="#47667A" fontWeight="700">
                  Hồ Láng
                </text>

                {/* Secondary Surrounding Lanes (extended context in fullscreen) */}
                <path d="M -25 44 L -25 -35" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
                <path d="M -45 43 L -45 95" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
                <path d="M 38 52 L 38 118" stroke="#FFFFFF" strokeWidth="2.3" fill="none" />
                <path d="M -70 95 L 155 104" stroke="#FFFFFF" strokeWidth="3.2" fill="none" />
                <path d="M 94 28 L 155 24" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />

                {/* Main Chua Lang Street (seamlessly extended west toward Đường Láng) */}
                <path
                  d="M -90 38 Q 25 46 93 57.5"
                  stroke="#FFFFFF"
                  strokeWidth="5.2"
                  fill="none"
                  strokeLinecap="round"
                />
                <path
                  d="M -90 38 Q 25 46 93 57.5"
                  stroke="#D6CFC4"
                  strokeWidth="0.55"
                  strokeDasharray="1.6 1.6"
                  fill="none"
                />

                {/* Nguyen Chi Thanh Avenue (continuous north-south arterial) */}
                <path d="M 83 -55 L 101 155" stroke="#FFFFFF" strokeWidth="4.8" fill="none" />
                <path
                  d="M 83 -55 L 101 155"
                  stroke="#D6CFC4"
                  strokeWidth="0.5"
                  strokeDasharray="1.8 1.8"
                  fill="none"
                />

                {/* Core Alleys */}
                <path d="M 25 46 L 25 -25" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />
                <path d="M 52 49 L 52 8" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
                <path d="M 69 52 L 69 -25" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />

                {/* Crisp Proportional Street Labels */}
                <text
                  x="45"
                  y="49.2"
                  fontSize="2.35"
                  fill="#6E675F"
                  fontWeight="700"
                  letterSpacing="0.14"
                  transform="rotate(6.5 45 49.2)"
                >
                  PHỐ CHÙA LÁNG
                </text>
                <text x="-18" y="42.5" fontSize="2" fill="#8C847B" fontWeight="600" transform="rotate(5 0 42)">
                  Hướng Đường Láng →
                </text>
                <text x="22.8" y="21" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(-90 22.8 21)">
                  Ngõ 91
                </text>
                <text x="66.8" y="24" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(-90 66.8 24)">
                  Ngõ 59
                </text>
                <text x="91.5" y="24" fontSize="2.1" fill="#78716C" fontWeight="600" transform="rotate(84.8 91.5 24)">
                  Nguyễn Chí Thanh
                </text>
                <text x="115" y="23.5" fontSize="1.95" fill="#8C847B" fontWeight="600" transform="rotate(-3.5 115 23.5)">
                  Huỳnh Thúc Kháng
                </text>
                <text x="45" y="99.5" fontSize="1.95" fill="#8C847B" fontWeight="600" transform="rotate(2.2 45 99.5)">
                  Khu dân cư Pháo Đài Láng
                </text>

                {/* True Circular Distance Rings Around Selected Campus */}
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

                {/* Walking Route Path from Active Campus Gate to Selected Eatery */}
                {selectedEatery &&
                  (() => {
                    const route = buildWalkingPath(
                      campus.mapX,
                      campus.mapY,
                      selectedEatery.mapX,
                      selectedEatery.mapY
                    );
                    const walkMins = selectedEatery.walkMinutes[activeCampus];
                    return (
                      <g>
                        <path
                          d={route.d}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeOpacity="0.92"
                        />
                        <path
                          d={route.d}
                          fill="none"
                          stroke="#EE3E2B"
                          strokeWidth="0.95"
                          strokeDasharray="1.8 1.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        <circle
                          cx={selectedEatery.mapX}
                          cy={selectedEatery.mapY}
                          r="1.35"
                          fill="#EE3E2B"
                          stroke="#FFFFFF"
                          strokeWidth="0.45"
                        />
                        <text
                          x={route.labelX}
                          y={route.labelY}
                          textAnchor="middle"
                          fontSize="2.2"
                          fontWeight="800"
                          fill="#B91C1C"
                          stroke="#FFFFFF"
                          strokeWidth="0.65"
                          paintOrder="stroke"
                        >
                          ~{walkMins >= 16 ? '>15p' : `${walkMins} phút`} đi bộ
                        </text>
                      </g>
                    );
                  })()}
              </svg>

              {/* Campus Gate Logo Markers */}
              {(Object.keys(CAMPUSES) as CampusId[]).map((cid) => {
                const c = CAMPUSES[cid];
                const isCurrent = cid === activeCampus;
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onSelectCampus?.(cid)}
                    title={`${c.fullName} — Nhấn để đặt làm điểm xuất phát`}
                    aria-label={`Chọn ${c.shortName} làm điểm xuất phát`}
                    style={{
                      left: `${c.mapX}%`,
                      top: `${c.mapY}%`,
                      transform: `translate(-50%, -50%) scale(${pinCompensateScale})`,
                    }}
                    className="absolute z-10 flex flex-col items-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EE3E2B]"
                  >
                    <span
                      className={`rounded-full bg-white flex items-center justify-center overflow-hidden ${
                        isCurrent
                          ? 'w-9 h-9 p-0.5 border-2 border-[#EE3E2B] ring-2 ring-[#EE3E2B]/25 shadow-md'
                          : 'w-7 h-7 p-0.5 border border-[#D6CFC4] shadow-xs hover:border-[#EE3E2B]'
                      }`}
                    >
                      <img
                        src={c.logoUrl}
                        alt={c.fullName}
                        className="w-full h-full object-contain rounded-full"
                      />
                    </span>
                    <span
                      className={`-mt-1.5 px-1.5 py-px rounded text-[9px] font-bold tracking-tight border whitespace-nowrap ${
                        isCurrent
                          ? 'bg-[#1C1917] text-white border-[#1C1917] shadow-xs'
                          : 'bg-white/95 text-[#57534E] border-[#D6CFC4]'
                      }`}
                    >
                      {c.id}
                    </span>
                  </button>
                );
              })}

              {/* Eatery Pins */}
              {eateries.map((eatery) => {
                const isSelected = selectedEatery?.id === eatery.id;
                const eff = getEffectiveEateryBusyness(
                  eatery,
                  selectedHour,
                  deviceDefaultHour,
                  liveCheckinsByEatery?.[eatery.id],
                  nowMs
                );
                const busy = eff.level;
                const isWarning = Boolean(eatery.hasWarningAlert);

                return (
                  <button
                    key={eatery.id}
                    type="button"
                    onClick={() => {
                      onSelectEatery(eatery);
                      setMobileSheetOpen(true);
                    }}
                    style={{
                      left: `${eatery.mapX}%`,
                      top: `${eatery.mapY}%`,
                      transform: `translate(-50%, -100%) scale(${
                        pinCompensateScale * (isSelected ? 1.15 : 1)
                      })`,
                    }}
                    aria-label={`Chọn quán ${eatery.name}`}
                    className={`absolute origin-bottom transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EE3E2B] ${
                      isSelected ? 'z-30' : 'z-20 hover:z-30'
                    }`}
                  >
                    <div className="flex flex-col items-center">
                      {isSelected && (
                        <span className="mb-1 px-2 py-0.5 rounded-md bg-[#1C1917] text-white text-[10px] font-semibold whitespace-nowrap shadow-sm">
                          {eatery.name} · {formatPriceVnd(eatery.priceMin)}
                        </span>
                      )}
                      <div className="relative">
                        {isSelected && (
                          <span
                            className="absolute inset-0 rounded-full bg-[#EE3E2B]/40 animate-ping"
                            aria-hidden="true"
                          />
                        )}
                        <div
                          className={`relative w-7 h-7 rounded-full flex items-center justify-center border-2 shadow-sm ${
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
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Map Legend (top-left) */}
          <div className="absolute top-3 left-3 z-20 bg-white/95 backdrop-blur-xs border border-[#E5DFD7] rounded-lg px-2.5 py-1.5 flex items-center gap-3 text-[11px] text-[#57534E]">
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

          {/* Fullscreen Floating Selected Eatery Card (Desktop sm+ bottom-left) */}
          {isFullscreen && (
            <div
              key={`fs-${cardPulseKey}`}
              className={`hidden sm:block absolute bottom-4 left-4 z-20 w-[380px] max-w-[calc(100%-12.5rem)] overflow-hidden bg-white/95 backdrop-blur-sm border border-[#E5DFD7] rounded-xl p-4 shadow-xl transition-transform duration-200 ${
                cardPulseKey > 0 ? 'animate-card-focus' : ''
              }`}
            >
              {selectedQuickCard}
            </div>
          )}

          {/* Floating Zoom & Pan Controls (bottom-right) */}
          <div className="absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-20 flex flex-col items-end gap-1.5">
            {zoom > 1 && (
              <span className="px-2 py-0.5 rounded-md bg-[#1C1917]/80 text-white text-[10px] font-medium pointer-events-none">
                Kéo bản đồ để di chuyển
              </span>
            )}
            <div className="flex items-center bg-white/95 backdrop-blur-xs border border-[#D6CFC4] rounded-lg shadow-sm overflow-hidden divide-x divide-[#E5DFD7]">
              <button
                type="button"
                onClick={() => applyZoom(zoom - ZOOM_STEP)}
                disabled={zoom <= MIN_ZOOM}
                title="Thu nhỏ bản đồ"
                aria-label="Thu nhỏ bản đồ"
                className="p-2 text-[#1C1917] hover:bg-[#FAF8F5] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={resetZoomAndPan}
                disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                title="Đặt lại mức thu phóng 1x"
                aria-label="Đặt lại mức thu phóng bản đồ"
                className="px-2 py-1.5 font-mono text-[11px] font-bold text-[#1C1917] tabular-nums hover:bg-[#FAF8F5] disabled:opacity-70 cursor-pointer min-w-[44px] text-center"
              >
                {zoom.toFixed(1).replace('.0', '')}x
              </button>
              <button
                type="button"
                onClick={() => applyZoom(zoom + ZOOM_STEP)}
                disabled={zoom >= MAX_ZOOM}
                title="Phóng to bản đồ"
                aria-label="Phóng to bản đồ"
                className="p-2 text-[#1C1917] hover:bg-[#FAF8F5] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                title={isFullscreen ? 'Thu nhỏ bản đồ' : 'Mở toàn màn hình'}
                aria-label={isFullscreen ? 'Thu nhỏ bản đồ' : 'Mở toàn màn hình'}
                className="p-2 text-[#EE3E2B] hover:bg-[#EE3E2B]/10 cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
          {/* Mobile Collapsed Bottom Sheet Restore Pill Bar (when user minimizes sheet) */}
          {(mobileMapActive || isFullscreen) && !mobileSheetOpen && selectedEatery && (
            <div className="lg:hidden absolute bottom-3 left-3 right-16 z-20 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(true)}
                className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/95 backdrop-blur-sm border border-[#D6CFC4] shadow-lg text-left cursor-pointer"
              >
                <span className="text-xs font-bold text-[#1C1917] truncate">
                  {selectedEatery.name} · {selectedEatery.walkMinutes[activeCampus]}p
                </span>
                <ChevronUp className="w-4 h-4 text-[#EE3E2B] shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Mobile Bottom Sheet (for Mobile Map View or Mobile Fullscreen) */}
        {(mobileMapActive || isFullscreen) && (
          <div
            className={`${
              isFullscreen ? 'sm:hidden' : 'lg:hidden'
            } ${
              mobileSheetOpen ? 'block' : 'hidden'
            } border-t border-[#E5DFD7] bg-white rounded-t-2xl -mt-3 relative z-25 shadow-[0_-8px_24px_rgba(28,25,23,0.08)]`}
          >
            <div className="px-4 pt-2 pb-1 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileSheetOpen(false)}
                aria-label="Thu gọn thẻ thông tin quán"
                className="flex items-center gap-2 text-[11px] text-[#57534E] cursor-pointer"
              >
                <span className="w-8 h-1 rounded-full bg-[#D6CFC4] inline-block" />
                {eateries.length > 0 && (
                  <span className="font-mono tabular-nums">
                    Quán {resolvedIndex + 1}/{eateries.length}
                  </span>
                )}
              </button>
              <div className="flex items-center gap-1">
                {eateries.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleCycleEatery(-1)}
                      aria-label="Quán trước trên bản đồ"
                      className="p-1.5 rounded-lg border border-[#E5DFD7] text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCycleEatery(1)}
                      aria-label="Quán tiếp theo trên bản đồ"
                      className="p-1.5 rounded-lg border border-[#E5DFD7] text-[#1C1917] hover:bg-[#FAF8F5] cursor-pointer"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Ẩn bảng chi tiết nhanh"
                  className="p-1.5 rounded-lg text-[#57534E] hover:bg-[#F2EEE9] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div
              key={`sheet-${cardPulseKey}`}
              className={`px-4 pb-4 pt-1 ${cardPulseKey > 0 ? 'animate-card-focus' : ''}`}
            >
              {selectedQuickCard}
            </div>
          </div>
        )}

        {/* Selected Eatery Quick Card (Desktop Sidebar mode only when mobileMapActive, or regular sidebar) */}
        <div
          key={`sidebar-${cardPulseKey}`}
          className={`${
            isFullscreen
              ? 'hidden'
              : mobileMapActive
              ? 'hidden lg:block p-4 border-t border-[#E5DFD7] bg-white'
              : 'p-4 border-t border-[#E5DFD7] bg-white'
          } ${cardPulseKey > 0 ? 'animate-card-focus' : ''}`}
        >
          {selectedQuickCard}
        </div>
      </div>
    </div>
  );
};
