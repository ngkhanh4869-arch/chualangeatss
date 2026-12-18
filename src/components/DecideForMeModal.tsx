import React, { useMemo, useState } from 'react';
import {
  Dices,
  ExternalLink,
  Navigation,
  RotateCcw,
  Snowflake,
  X,
} from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  getEateryBusynessAtHour,
  getGoogleMapsWalkingUrl,
  isEateryOpenAtTime,
} from '../data/chuaLangData';

interface DecideForMeModalProps {
  eateries: Eatery[];
  activeCampus: CampusId;
  selectedHour: number;
  deviceNow: Date;
  deviceClockText: string;
  onClose: () => void;
  onOpenDetail: (eatery: Eatery) => void;
}

export const DecideForMeModal: React.FC<DecideForMeModalProps> = ({
  eateries,
  activeCampus,
  selectedHour,
  deviceNow,
  deviceClockText,
  onClose,
  onOpenDetail,
}) => {
  const hasOpenAtDeviceTime = useMemo(
    () => eateries.some((e) => !e.hasWarningAlert && isEateryOpenAtTime(e, deviceNow)),
    [eateries, deviceNow]
  );

  const [maxBudget, setMaxBudget] = useState<number>(35000);
  const [maxWalkMin, setMaxWalkMin] = useState<number>(5);
  const [requireAC, setRequireAC] = useState<boolean>(false);
  const [avoidCrowded, setAvoidCrowded] = useState<boolean>(true);
  const [openOnly, setOpenOnly] = useState<boolean>(() => hasOpenAtDeviceTime);
  const [pickedIndex, setPickedIndex] = useState<number>(0);

  const candidates = useMemo(() => {
    return eateries.filter((e) => {
      if (e.hasWarningAlert) return false;
      const busy = getEateryBusynessAtHour(e, selectedHour);
      if (openOnly && !isEateryOpenAtTime(e, deviceNow)) return false;
      if (e.priceMin > maxBudget) return false;
      if (e.walkMinutes[activeCampus] > maxWalkMin) return false;
      if (requireAC && !e.hasAC) return false;
      if (avoidCrowded && busy === 'Quá tải') return false;
      return true;
    });
  }, [
    eateries,
    maxBudget,
    maxWalkMin,
    requireAC,
    avoidCrowded,
    openOnly,
    activeCampus,
    selectedHour,
    deviceNow,
  ]);

  const picked = candidates.length > 0 ? candidates[pickedIndex % candidates.length] : null;

  const handleSpin = () => {
    if (candidates.length <= 1) return;
    let next = Math.floor(Math.random() * candidates.length);
    if (next === pickedIndex % candidates.length) {
      next = (next + 1) % candidates.length;
    }
    setPickedIndex(next);
  };

  const handleResetFilters = () => {
    setMaxBudget(200000);
    setMaxWalkMin(30);
    setRequireAC(false);
    setAvoidCrowded(false);
    setOpenOnly(false);
    setPickedIndex(0);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="decide-title"
    >
      <div className="bg-white w-full max-w-lg rounded-2xl border border-[#E5DFD7] overflow-hidden shadow-xl">
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <h2 id="decide-title" className="font-display text-lg font-bold text-[#1C1917]">
              Hôm nay ăn gì quanh {CAMPUSES[activeCampus].shortName}?
            </h2>
            <p className="text-xs text-[#57534E]">
              Gỡ bí trong 2 giây dựa trên ngân sách và quỹ thời gian nghỉ giữa tiết
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng gợi ý nhanh"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EAE4DC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {hasOpenAtDeviceTime ? (
            <div className="px-3 py-2 rounded-lg bg-[#FAF8F5] border border-[#E5DFD7] text-[11px] text-[#57534E] tabular-nums">
              {openOnly
                ? `Đang lọc quán mở cửa theo thời gian hiện tại của bạn (${deviceClockText}).`
                : `Thời gian hiện tại trên máy của bạn: ${deviceClockText}.`}
            </div>
          ) : (
            <div className="px-3 py-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[11px] text-[#92400E] tabular-nums">
              Hiện tại trên máy của bạn là {deviceClockText} — đa số quán đã đóng cửa, đang gợi ý theo toàn bộ danh sách quanh {CAMPUSES[activeCampus].shortName}.
            </div>
          )}

          {/* Quick constraints */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Ngân sách tối đa
              </label>
              <select
                value={maxBudget}
                onChange={(e) => {
                  setMaxBudget(Number(e.target.value));
                  setPickedIndex(0);
                }}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg font-medium"
              >
                <option value={25000}>Dưới 25.000đ</option>
                <option value={35000}>Dưới 35.000đ</option>
                <option value={50000}>Dưới 50.000đ</option>
                <option value={200000}>Không giới hạn</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#57534E] mb-1">
                Thời gian đi bộ tối đa
              </label>
              <select
                value={maxWalkMin}
                onChange={(e) => {
                  setMaxWalkMin(Number(e.target.value));
                  setPickedIndex(0);
                }}
                className="w-full px-3 py-2 text-xs bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg font-medium"
              >
                <option value={3}>≤ 3 phút (Rất gần)</option>
                <option value={5}>≤ 5 phút</option>
                <option value={10}>≤ 10 phút</option>
                <option value={30}>Không giới hạn</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#1C1917]">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={requireAC}
                onChange={(e) => {
                  setRequireAC(e.target.checked);
                  setPickedIndex(0);
                }}
                className="accent-[#EE3E2B]"
              />
              <span>Chỉ chọn quán có điều hòa</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={avoidCrowded}
                onChange={(e) => {
                  setAvoidCrowded(e.target.checked);
                  setPickedIndex(0);
                }}
                className="accent-[#EE3E2B]"
              />
              <span>Né quán đang quá tải</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => {
                  setOpenOnly(e.target.checked);
                  setPickedIndex(0);
                }}
                className="accent-[#EE3E2B]"
              />
              <span>Chỉ quán đang mở</span>
            </label>
          </div>

          {/* Result Box */}
          {picked ? (
            <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-[#57534E]">
                    {picked.areaZone} · {picked.category}
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1C1917] mt-0.5">
                    {picked.name}
                  </h3>
                  <p className="text-xs text-[#1C1917] font-medium mt-1">
                    Gợi ý: {picked.signatureDish}
                  </p>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="font-mono text-sm font-bold text-[#EE3E2B]">
                    {picked.walkMinutes[activeCampus] >= 16
                      ? '>15 phút'
                      : `${picked.walkMinutes[activeCampus]} phút`}
                  </div>
                  <div className="text-xs text-[#57534E]">
                    {formatPriceVnd(picked.priceMin)}–{formatPriceVnd(picked.priceMax)}
                  </div>
                </div>
              </div>

              <div className="text-xs text-[#57534E] tabular-nums flex flex-wrap items-center gap-2">
                <span>Vệ sinh {picked.hygieneScore.toFixed(1)}★</span>
                <span>·</span>
                <span>Tốc độ {picked.speedScore.toFixed(1)}★</span>
                {picked.hasAC && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 text-[#0284C7]">
                      <Snowflake className="w-3.5 h-3.5" />
                      Có điều hòa
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                  href={getGoogleMapsWalkingUrl(activeCampus, picked)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] transition-colors whitespace-nowrap"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Đi bộ Google Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDetail(picked);
                  }}
                  className="px-3.5 py-2 bg-white border border-[#E5DFD7] text-[#1C1917] text-xs font-semibold rounded-lg hover:bg-[#F2EEE9] transition-colors cursor-pointer"
                >
                  Xem thực đơn
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-[#E5DFD7] text-center space-y-2.5">
              <p className="text-xs text-[#57534E]">
                Chưa có quán nào khớp toàn bộ tiêu chí đang bật. Hãy thử nới lỏng ngân sách, thời gian đi bộ hoặc tắt lọc giờ mở cửa!
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FAF8F5] border border-[#E5DFD7] rounded-lg text-xs font-semibold text-[#1C1917] hover:bg-[#F2EEE9] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Mở rộng tất cả điều kiện</span>
              </button>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[#57534E] tabular-nums">
              {candidates.length} quán phù hợp điều kiện
            </span>
            <button
              type="button"
              disabled={candidates.length <= 1}
              onClick={handleSpin}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1C1917] text-white text-xs font-semibold rounded-lg hover:bg-[#34302D] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Dices className="w-4 h-4" />
              <span>Đổi quán khác</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
