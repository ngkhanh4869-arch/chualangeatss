import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Camera,
  CheckCircle2,
  Clock,
  FileImage,
  Loader2,
  LocateFixed,
  MapPin,
  Pencil,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';
import {
  AreaZone,
  CAMPUSES,
  CampusId,
  computeCoordsFromMapPoint,
  Eatery,
  EateryCategory,
  inferMapPointFromAddress,
  inferZoneAndAddressFromMapPoint,
  mapPointFromLatLng,
} from '../data/chuaLangData';
import { compressImageFile } from '../lib/imageUtils';
import {
  submitNewEatery,
  updateMyEatery,
  ZONE_DEFAULT_PINS,
} from '../services/langFoodService';

interface ContributeModalProps {
  user: User | null;
  editingEatery?: Eatery | null;
  isAdmin?: boolean;
  onClose: () => void;
  onSignIn: () => void;
  onEateryCreated: (eateryId: string) => void;
  onEateryUpdated?: (eateryId: string) => void;
}

export const ContributeModal: React.FC<ContributeModalProps> = ({
  user,
  editingEatery = null,
  isAdmin = false,
  onClose,
  onSignIn,
  onEateryCreated,
  onEateryUpdated,
}) => {
  const isEditing = Boolean(editingEatery);

  const [name, setName] = useState(editingEatery?.name || '');
  const [category, setCategory] = useState<EateryCategory>(
    editingEatery?.category || 'Cơm & Xôi'
  );
  const [areaZone, setAreaZone] = useState<AreaZone>(
    editingEatery?.areaZone || 'Ngõ 91 - Cạnh FTU'
  );
  const [address, setAddress] = useState(editingEatery?.address || '');
  const [priceMin, setPriceMin] = useState(String(editingEatery?.priceMin ?? 20000));
  const [priceMax, setPriceMax] = useState(String(editingEatery?.priceMax ?? 35000));
  const [signatureDish, setSignatureDish] = useState(editingEatery?.signatureDish || '');
  const parseInitialHours = (raw?: string): { open: string; close: string } => {
    const match = raw?.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (match) {
      return {
        open: `${match[1].padStart(2, '0')}:${match[2]}`,
        close: `${match[3].padStart(2, '0')}:${match[4]}`,
      };
    }
    return { open: '06:30', close: '22:00' };
  };

  const initialHours = parseInitialHours(editingEatery?.openingHours);
  const [openTime, setOpenTime] = useState<string>(initialHours.open);
  const [closeTime, setCloseTime] = useState<string>(initialHours.close);
  const [hasAC, setHasAC] = useState(Boolean(editingEatery?.hasAC));
  const [isFastTakeaway, setIsFastTakeaway] = useState(
    editingEatery ? editingEatery.isFastTakeaway : true
  );
  const [foodImages, setFoodImages] = useState<string[]>(editingEatery?.foodImages || []);
  const [menuImages, setMenuImages] = useState<string[]>(editingEatery?.menuImages || []);

  const [pinPos, setPinPos] = useState<{ mapX: number; mapY: number }>(() =>
    editingEatery
      ? { mapX: editingEatery.mapX, mapY: editingEatery.mapY }
      : ZONE_DEFAULT_PINS['Ngõ 91 - Cạnh FTU']
  );
  const [pinSource, setPinSource] = useState<'address' | 'gps' | 'manual'>(
    editingEatery ? 'manual' : 'address'
  );
  const [pinHint, setPinHint] = useState<string>(() =>
    editingEatery
      ? 'Đang dùng vị trí đã lưu của quán'
      : 'Tự động đặt theo khu vực đã chọn'
  );
  const [locatingGps, setLocatingGps] = useState<boolean>(false);
  const [locationConsentOpen, setLocationConsentOpen] = useState<boolean>(false);
  const [gpsFeedback, setGpsFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [draggingPin, setDraggingPin] = useState<boolean>(false);
  const miniMapRef = useRef<HTMLDivElement>(null);

  const [uploadingImages, setUploadingImages] = useState(false);
  const [eaterySaving, setEaterySaving] = useState(false);
  const [eateryMsg, setEateryMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (editingEatery) {
      setName(editingEatery.name);
      setCategory(editingEatery.category);
      setAreaZone(editingEatery.areaZone);
      setAddress(editingEatery.address);
      setPriceMin(String(editingEatery.priceMin));
      setPriceMax(String(editingEatery.priceMax));
      setSignatureDish(editingEatery.signatureDish);
      const parsedHours = parseInitialHours(editingEatery.openingHours);
      setOpenTime(parsedHours.open);
      setCloseTime(parsedHours.close);
      setHasAC(editingEatery.hasAC);
      setIsFastTakeaway(editingEatery.isFastTakeaway);
      setFoodImages(editingEatery.foodImages || []);
      setMenuImages(editingEatery.menuImages || []);
      setPinPos({ mapX: editingEatery.mapX, mapY: editingEatery.mapY });
      setPinSource('manual');
      setPinHint('Đang dùng vị trí đã lưu của quán');
      setGpsFeedback(null);
    }
  }, [editingEatery]);

  const syncPinFromAddress = (nextAddress: string, nextZone: AreaZone) => {
    const inferred = inferMapPointFromAddress(nextAddress, nextZone);
    setPinPos({ mapX: inferred.mapX, mapY: inferred.mapY });
    setPinHint(`Tự động ghim theo: ${inferred.matchedHint}`);
  };

  const requestGeolocationNow = () => {
    if (!navigator.geolocation) {
      setGpsFeedback({
        type: 'err',
        text: 'Trình duyệt của bạn không hỗ trợ định vị GPS. Hãy nhập địa chỉ để tự động ghim.',
      });
      return;
    }

    setLocationConsentOpen(false);
    setLocatingGps(true);
    setGpsFeedback(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const mapped = mapPointFromLatLng(
          position.coords.latitude,
          position.coords.longitude
        );
        if (!mapped.isWithinChuaLang) {
          setGpsFeedback({
            type: 'err',
            text: 'Vị trí hiện tại của bạn đang ở ngoài khu vực Chùa Láng — hệ thống sẽ tiếp tục ghim theo địa chỉ bạn nhập.',
          });
          setLocatingGps(false);
          return;
        }
        const suggestion = inferZoneAndAddressFromMapPoint(mapped.mapX, mapped.mapY);
        setPinPos({ mapX: mapped.mapX, mapY: mapped.mapY });
        setPinSource('gps');
        setAreaZone(suggestion.areaZone);
        if (!address.trim()) {
          setAddress(suggestion.suggestedAddress);
        }
        setPinHint('Đã tự động ghim theo vị trí hiện tại của bạn');
        setGpsFeedback({
          type: 'ok',
          text: 'Đã lấy vị trí hiện tại, tự động đặt ghim và cập nhật khu vực quán!',
        });
        setLocatingGps(false);
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        setGpsFeedback({
          type: 'err',
          text: denied
            ? 'Trình duyệt hoặc khung xem trước hiện đang từ chối quyền vị trí. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ để cho phép Vị trí (hoặc tải lại trang), hoặc nhập địa chỉ để tự ghim.'
            : 'Không lấy được tín hiệu vị trí hiện tại. Hệ thống sẽ tự động ghim theo địa chỉ bạn nhập.',
        });
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    );
  };

  const handleUseCurrentLocation = async () => {
    if (!navigator.geolocation) {
      setGpsFeedback({
        type: 'err',
        text: 'Trình duyệt của bạn không hỗ trợ định vị GPS. Hãy nhập địa chỉ để tự động ghim.',
      });
      return;
    }

    try {
      if (navigator.permissions?.query) {
        const status = await navigator.permissions.query({
          name: 'geolocation' as PermissionName,
        });
        if (status.state === 'granted') {
          requestGeolocationNow();
          return;
        }
      }
    } catch {
      // Fallback to showing consent pop-up dialog
    }

    setLocationConsentOpen(true);
  };

  const updatePinFromPointer = (clientX: number, clientY: number) => {
    const rect = miniMapRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const mapX = Math.max(6, Math.min(94, Math.round(rawX)));
    const mapY = Math.max(6, Math.min(94, Math.round(rawY)));
    setPinPos({ mapX, mapY });
    setPinSource('manual');
    setPinHint('Đã tinh chỉnh vị trí trên bản đồ');
    setGpsFeedback(null);
  };

  const estimatedGeo = computeCoordsFromMapPoint(pinPos.mapX, pinPos.mapY);

  const handleUploadImages = async (
    files: FileList | null,
    target: 'food' | 'menu'
  ) => {
    if (!files || files.length === 0) return;
    const maxCount = target === 'food' ? 2 : 3;
    const current = target === 'food' ? foodImages : menuImages;
    const remaining = maxCount - current.length;
    if (remaining <= 0) {
      setEateryMsg({
        type: 'err',
        text:
          target === 'food'
            ? 'Chỉ tải tối đa 2 bức ảnh đồ ăn.'
            : 'Chỉ tải tối đa 3 bức ảnh thực đơn.',
      });
      return;
    }

    const pickedFiles = Array.from(files).slice(0, remaining);
    setUploadingImages(true);
    setEateryMsg(null);
    try {
      const encoded = await Promise.all(pickedFiles.map((f) => compressImageFile(f)));
      if (target === 'food') {
        setFoodImages((prev) => [...prev, ...encoded].slice(0, 2));
      } else {
        setMenuImages((prev) => [...prev, ...encoded].slice(0, 3));
      }
      if (files.length > remaining) {
        setEateryMsg({
          type: 'err',
          text:
            target === 'food'
              ? 'Đã giữ tối đa 2 ảnh đồ ăn đầu tiên.'
              : 'Đã giữ tối đa 3 ảnh thực đơn đầu tiên.',
        });
      }
    } catch (err) {
      setEateryMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể xử lý ảnh đã chọn.',
      });
    } finally {
      setUploadingImages(false);
    }
  };

  const handleSubmitEatery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (name.trim().length < 2 || address.trim().length < 3 || signatureDish.trim().length < 2) {
      setEateryMsg({
        type: 'err',
        text: 'Vui lòng điền đầy đủ tên quán, địa chỉ cụ thể và món nổi bật.',
      });
      return;
    }

    setEaterySaving(true);
    setEateryMsg(null);
    try {
      const formattedHours =
        openTime && closeTime ? `${openTime} – ${closeTime}` : undefined;
      const payload = {
        name,
        category,
        address,
        areaZone,
        openingHours: formattedHours,
        priceMin: Number(priceMin) || 20000,
        priceMax: Number(priceMax) || 35000,
        hasAC,
        isFastTakeaway,
        signatureDish,
        mapX: pinPos.mapX,
        mapY: pinPos.mapY,
        foodImages,
        menuImages,
      };

      if (editingEatery) {
        await updateMyEatery(editingEatery.id, payload, isAdmin);
        setEateryMsg({ type: 'ok', text: 'Đã cập nhật thông tin quán!' });
        onEateryUpdated?.(editingEatery.id);
      } else {
        const id = await submitNewEatery(payload, isAdmin);
        setEateryMsg({ type: 'ok', text: 'Đã đăng tải quán mới lên bản đồ Chùa Láng!' });
        setName('');
        setAddress('');
        setSignatureDish('');
        setFoodImages([]);
        setMenuImages([]);
        onEateryCreated(id);
      }
    } catch (err) {
      setEateryMsg({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : isEditing
            ? 'Không thể cập nhật thông tin quán lúc này.'
            : 'Không thể đăng tải quán mới lúc này.',
      });
    } finally {
      setEaterySaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-title"
    >
      <div className="bg-white w-full max-w-2xl rounded-2xl border border-[#E5DFD7] overflow-hidden max-h-[92vh] flex flex-col shadow-xl">
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <h2
              id="contribute-title"
              className="font-display text-lg font-bold text-[#1C1917] flex items-center gap-2"
            >
              {isEditing ? (
                <Pencil className="w-4 h-4 text-[#2D6A3E]" />
              ) : (
                <PlusCircle className="w-4 h-4 text-[#EE3E2B]" />
              )}
              <span>{isEditing ? 'Chỉnh sửa thông tin quán' : 'Đăng tải quán ăn mới'}</span>
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5">
              {isEditing
                ? 'Cập nhật lại vị trí ghim trên bản đồ, giá món ăn hoặc ảnh thực tế của quán'
                : 'Sinh viên chia sẻ quán ngon quanh FTU, DAV, VYA kèm vị trí ghim chính xác & ảnh thực tế'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đăng tải quán"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EAE4DC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {!user ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#57534E]">
                Vui lòng đăng nhập bằng tài khoản Google để đăng tải quán ăn mới cho cộng đồng sinh viên Chùa Láng.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] cursor-pointer"
              >
                Đăng nhập Sinh viên
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitEatery} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Tên quán ăn *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ví dụ: Bún bò Huế Cô Lan"
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">
                    Loại món (Cơm & Xôi, Bún...) *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EateryCategory)}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg bg-white focus:outline-none focus:border-[#EE3E2B]"
                  >
                    <option value="Cơm & Xôi">Cơm & Xôi</option>
                    <option value="Bún & Phở">Bún & Phở</option>
                    <option value="Bánh mì & Ăn nhanh">Bánh mì & Ăn nhanh</option>
                    <option value="Chè & Đồ uống">Chè & Đồ uống</option>
                    <option value="Mì & Quán ngồi">Mì & Quán ngồi</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Khu vực Chùa Láng *</label>
                  <select
                    value={areaZone}
                    onChange={(e) => {
                      const nextZone = e.target.value as AreaZone;
                      setAreaZone(nextZone);
                      if (pinSource === 'address') {
                        syncPinFromAddress(address, nextZone);
                      }
                    }}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg bg-white focus:outline-none focus:border-[#EE3E2B]"
                  >
                    <option value="Ngõ 91 - Cạnh FTU">Ngõ 91 - Cạnh FTU</option>
                    <option value="Cổng & Cạnh DAV">Cổng & Cạnh DAV</option>
                    <option value="Ngõ 59 - Gần KTX VYA">Ngõ 59 - Gần KTX VYA</option>
                    <option value="Mặt đường Chùa Láng">Mặt đường Chùa Láng</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Địa chỉ cụ thể *</label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={address}
                    onChange={(e) => {
                      const nextAddr = e.target.value;
                      setAddress(nextAddr);
                      if (pinSource === 'address') {
                        syncPinFromAddress(nextAddr, areaZone);
                      }
                    }}
                    placeholder="Số nhà, ngõ ngách cụ thể (ví dụ: Số 15 Ngõ 91 Chùa Láng)..."
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Giá từ (VNĐ)</label>
                  <input
                    type="number"
                    min={5000}
                    max={500000}
                    step={1000}
                    value={priceMin}
                    onChange={(e) => setPriceMin(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums focus:outline-none focus:border-[#EE3E2B]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Đến (VNĐ)</label>
                  <input
                    type="number"
                    min={5000}
                    max={500000}
                    step={1000}
                    value={priceMax}
                    onChange={(e) => setPriceMax(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums focus:outline-none focus:border-[#EE3E2B]"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <label className="block font-medium text-[#57534E] mb-1">Món nổi bật *</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={signatureDish}
                    onChange={(e) => setSignatureDish(e.target.value)}
                    placeholder="Bún bò · 25k"
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg focus:outline-none focus:border-[#EE3E2B]"
                  />
                </div>
              </div>

              {/* Opening Hours Input & Quick Presets */}
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#EE3E2B]" />
                    <span>Giờ mở cửa hàng ngày</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: 'Cả ngày', open: '06:30', close: '22:00' },
                      { label: 'Sáng–Trưa', open: '06:30', close: '14:00' },
                      { label: 'Chiều–Tối', open: '16:00', close: '22:30' },
                    ].map((preset) => {
                      const active = openTime === preset.open && closeTime === preset.close;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setOpenTime(preset.open);
                            setCloseTime(preset.close);
                          }}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1C1917] text-white border-[#1C1917]'
                              : 'bg-white text-[#57534E] border-[#D6CFC4] hover:border-[#EE3E2B]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Mở cửa lúc
                    </label>
                    <input
                      type="time"
                      value={openTime}
                      onChange={(e) => setOpenTime(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#E5DFD7] rounded-lg tabular-nums focus:outline-none focus:border-[#EE3E2B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#57534E] mb-1">
                      Đóng cửa lúc
                    </label>
                    <input
                      type="time"
                      value={closeTime}
                      onChange={(e) => setCloseTime(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-[#E5DFD7] rounded-lg tabular-nums focus:outline-none focus:border-[#EE3E2B]"
                    />
                  </div>
                </div>
              </div>

              {/* Auto-Located Map Pin Preview + Current Location Button */}
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#EE3E2B]" />
                      <span>Vị trí quán trên bản đồ Chùa Láng</span>
                    </span>
                    <p className="text-[11px] text-[#57534E] mt-0.5">{pinHint}</p>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {pinSource !== 'address' && (
                      <button
                        type="button"
                        onClick={() => {
                          setPinSource('address');
                          setGpsFeedback(null);
                          syncPinFromAddress(address, areaZone);
                        }}
                        className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white border border-[#D6CFC4] text-[#1C1917] hover:border-[#EE3E2B] transition-colors cursor-pointer"
                      >
                        Ghim theo địa chỉ
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={locatingGps}
                      onClick={handleUseCurrentLocation}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#2D6A3E] text-white hover:bg-[#235431] disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {locatingGps ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <LocateFixed className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {locatingGps ? 'Đang lấy vị trí...' : 'Vị trí hiện tại của bạn'}
                      </span>
                    </button>
                  </div>
                </div>

                {gpsFeedback && (
                  <p
                    className={`text-[11px] font-medium ${
                      gpsFeedback.type === 'ok' ? 'text-[#15803D]' : 'text-[#B45309]'
                    }`}
                  >
                    {gpsFeedback.text}
                  </p>
                )}

                <div
                  ref={miniMapRef}
                  onPointerDown={(ev) => {
                    ev.currentTarget.setPointerCapture(ev.pointerId);
                    setDraggingPin(true);
                    updatePinFromPointer(ev.clientX, ev.clientY);
                  }}
                  onPointerMove={(ev) => {
                    if (!draggingPin) return;
                    updatePinFromPointer(ev.clientX, ev.clientY);
                  }}
                  onPointerUp={(ev) => {
                    if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
                      ev.currentTarget.releasePointerCapture(ev.pointerId);
                    }
                    setDraggingPin(false);
                  }}
                  onPointerCancel={() => setDraggingPin(false)}
                  role="application"
                  aria-label="Xem trước và tinh chỉnh vị trí quán trên bản đồ Chùa Láng"
                  className="relative w-full aspect-[1.25/1] max-h-52 mx-auto rounded-lg border border-[#D6CFC4] bg-[#F5F2EC] overflow-hidden select-none cursor-crosshair touch-none"
                >
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-hidden="true"
                  >
                    <rect x="0" y="0" width="100" height="100" fill="#F5F2EC" />
                    <rect x="6" y="8" width="22" height="32" rx="2" fill="#EDE8DF" />
                    <rect x="33" y="8" width="32" height="32" rx="2" fill="#EDE8DF" />
                    <rect x="70" y="8" width="15" height="32" rx="2" fill="#EDE8DF" />
                    <rect x="6" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
                    <rect x="42" y="57" width="30" height="35" rx="2" fill="#EDE8DF" />
                    <rect x="76" y="62" width="15" height="30" rx="2" fill="#EDE8DF" />
                    <ellipse cx="14" cy="76" rx="6.5" ry="7.8" fill="#DCE8EE" />
                    <text x="14" y="77" textAnchor="middle" fontSize="2.5" fill="#47667A" fontWeight="700">
                      Hồ Láng
                    </text>

                    <path d="M 0 44 Q 40 47 93 57.5" stroke="#FFFFFF" strokeWidth="5" fill="none" />
                    <path d="M 87 0 L 96 100" stroke="#FFFFFF" strokeWidth="4.5" fill="none" />
                    <path d="M 25 46 L 25 8" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />
                    <path d="M 52 49 L 52 14" stroke="#FFFFFF" strokeWidth="2.4" fill="none" />
                    <path d="M 69 52 L 69 8" stroke="#FFFFFF" strokeWidth="2.8" fill="none" />

                    <text x="43" y="49" fontSize="2.6" fill="#6E675F" fontWeight="700" transform="rotate(6.5 43 49)">
                      PHỐ CHÙA LÁNG
                    </text>
                    <text x="22.8" y="21" fontSize="2.3" fill="#78716C" fontWeight="600" transform="rotate(-90 22.8 21)">
                      Ngõ 91
                    </text>
                    <text x="66.8" y="24" fontSize="2.3" fill="#78716C" fontWeight="600" transform="rotate(-90 66.8 24)">
                      Ngõ 59
                    </text>
                  </svg>

                  {/* Campus Anchor Markers */}
                  {(['FTU', 'DAV', 'VYA'] as CampusId[]).map((cid) => {
                    const c = CAMPUSES[cid];
                    return (
                      <div
                        key={cid}
                        style={{ left: `${c.mapX}%`, top: `${c.mapY}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center"
                      >
                        <img
                          src={c.logoUrl}
                          alt={c.shortName}
                          className="w-5 h-5 rounded-full bg-white border border-[#D6CFC4] object-contain p-0.5"
                        />
                        <span className="text-[8px] font-bold text-[#57534E] bg-white/90 px-1 rounded">
                          {cid}
                        </span>
                      </div>
                    );
                  })}

                  {/* Auto-positioned Pin Marker (with optional fine-tune drag) */}
                  <div
                    style={{ left: `${pinPos.mapX}%`, top: `${pinPos.mapY}%` }}
                    className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center transition-all duration-150"
                  >
                    <span className="mb-0.5 px-1.5 py-0.5 rounded bg-[#1C1917] text-white text-[9px] font-semibold whitespace-nowrap shadow-xs">
                      {name.trim() || 'Vị trí quán'}
                    </span>
                    <span className="w-6 h-6 rounded-full bg-[#EE3E2B] border-2 border-white shadow-md flex items-center justify-center text-white">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
                  <span>Ghim tự động theo địa chỉ hoặc GPS (có thể kéo nhẹ nếu cần)</span>
                  <span className="font-mono font-semibold text-[#1C1917] tabular-nums">
                    Đi bộ ước tính: FTU {estimatedGeo.walkMinutes.FTU}p · DAV {estimatedGeo.walkMinutes.DAV}p · VYA {estimatedGeo.walkMinutes.VYA}p
                  </span>
                </div>
              </div>

              {/* Photo Uploads: Food (max 2) + Menu (2-3 max 3) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {/* Food Photos (Max 2) */}
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5 text-[#EE3E2B]" />
                      <span>Hình ảnh đồ ăn</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                      {foodImages.length}/2 ảnh (Tối đa 2)
                    </span>
                  </div>

                  {foodImages.length > 0 && (
                    <div className="grid grid-cols-2 gap-2">
                      {foodImages.map((src, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-[4/3] rounded-lg overflow-hidden border border-[#E5DFD7] bg-white"
                        >
                          <img
                            src={src}
                            alt={`Ảnh đồ ăn ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFoodImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Xóa ảnh đồ ăn ${idx + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-[#1C1917]/75 text-white hover:bg-[#EE3E2B] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {foodImages.length < 2 && (
                    <label className="block w-full py-2 px-3 text-center rounded-lg border border-dashed border-[#C8BFB4] bg-white hover:border-[#EE3E2B] text-[#1C1917] font-medium cursor-pointer transition-colors">
                      <span>+ Chọn ảnh đồ ăn</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingImages}
                        onChange={(e) => {
                          handleUploadImages(e.target.files, 'food');
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>

                {/* Menu Photos (2-3, Max 3) */}
                <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1C1917] flex items-center gap-1.5">
                      <FileImage className="w-3.5 h-3.5 text-[#2D6A3E]" />
                      <span>Hình ảnh thực đơn</span>
                    </span>
                    <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                      {menuImages.length}/3 ảnh (2–3 ảnh)
                    </span>
                  </div>

                  {menuImages.length > 0 && (
                    <div className="grid grid-cols-3 gap-2">
                      {menuImages.map((src, idx) => (
                        <div
                          key={idx}
                          className="relative aspect-[3/4] rounded-lg overflow-hidden border border-[#E5DFD7] bg-white"
                        >
                          <img
                            src={src}
                            alt={`Ảnh thực đơn ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setMenuImages((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label={`Xóa ảnh thực đơn ${idx + 1}`}
                            className="absolute top-1 right-1 p-1 rounded-md bg-[#1C1917]/75 text-white hover:bg-[#EE3E2B] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {menuImages.length < 3 && (
                    <label className="block w-full py-2 px-3 text-center rounded-lg border border-dashed border-[#C8BFB4] bg-white hover:border-[#2D6A3E] text-[#1C1917] font-medium cursor-pointer transition-colors">
                      <span>+ Chọn ảnh thực đơn</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        disabled={uploadingImages}
                        onChange={(e) => {
                          handleUploadImages(e.target.files, 'menu');
                          e.target.value = '';
                        }}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1 text-[#1C1917]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasAC}
                    onChange={(e) => setHasAC(e.target.checked)}
                    className="accent-[#EE3E2B]"
                  />
                  <span>Có điều hòa mát</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFastTakeaway}
                    onChange={(e) => setIsFastTakeaway(e.target.checked)}
                    className="accent-[#EE3E2B]"
                  />
                  <span>Mang đi nhanh kịp tiết</span>
                </label>
              </div>

              {eateryMsg && (
                <p
                  className={`font-medium flex items-center gap-1.5 ${
                    eateryMsg.type === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                  }`}
                >
                  {eateryMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4" />}
                  {eateryMsg.text}
                </p>
              )}

              <button
                type="submit"
                disabled={eaterySaving || uploadingImages}
                className={`w-full py-2.5 text-white font-semibold rounded-lg disabled:opacity-50 transition-colors cursor-pointer ${
                  isEditing
                    ? 'bg-[#2D6A3E] hover:bg-[#235431]'
                    : 'bg-[#EE3E2B] hover:bg-[#D63322]'
                }`}
              >
                {uploadingImages
                  ? 'Đang tối ưu ảnh...'
                  : eaterySaving
                  ? isEditing
                    ? 'Đang lưu thay đổi...'
                    : 'Đang đăng tải...'
                  : isEditing
                  ? 'Lưu thay đổi quán'
                  : 'Đăng tải quán lên bản đồ Chùa Láng'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Location Permission Consent Pop-up */}
      {locationConsentOpen && (
        <div
          className="fixed inset-0 z-[60] bg-[#1C1917]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-consent-title"
          onClick={() => setLocationConsentOpen(false)}
        >
          <div
            className="bg-white w-full max-w-sm rounded-2xl border border-[#E5DFD7] p-5 space-y-4 shadow-xl"
            onClick={(ev) => ev.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#2D6A3E]/12 text-[#2D6A3E] flex items-center justify-center shrink-0">
                <LocateFixed className="w-5 h-5" />
              </div>
              <div>
                <h3
                  id="location-consent-title"
                  className="font-display text-base font-bold text-[#1C1917]"
                >
                  Cho phép truy cập vị trí hiện tại?
                </h3>
                <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
                  ChuaLangEats sẽ hỏi quyền vị trí trên trình duyệt để tự động đặt ghim quán ăn và gợi ý khu vực quanh Chùa Láng.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setLocationConsentOpen(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#57534E] hover:bg-[#F2EEE9] cursor-pointer"
              >
                Để sau
              </button>
              <button
                type="button"
                onClick={requestGeolocationNow}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#2D6A3E] text-white hover:bg-[#235431] cursor-pointer"
              >
                Đồng ý & Lấy vị trí
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
