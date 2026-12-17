import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { CheckCircle2, PlusCircle, Store, X } from 'lucide-react';
import { AreaZone, EateryCategory } from '../data/chuaLangData';
import {
  ComboSubmissionItem,
  fetchMyComboSubmissions,
  submitNewEatery,
  submitVendorCombo,
} from '../services/langFoodService';

interface ContributeModalProps {
  user: User | null;
  onClose: () => void;
  onSignIn: () => void;
  onEateryCreated: (eateryId: string) => void;
}

export const ContributeModal: React.FC<ContributeModalProps> = ({
  user,
  onClose,
  onSignIn,
  onEateryCreated,
}) => {
  const [tab, setTab] = useState<'eatery' | 'combo'>('eatery');

  // New Eatery State
  const [name, setName] = useState('');
  const [category, setCategory] = useState<EateryCategory>('Cơm & Xôi');
  const [areaZone, setAreaZone] = useState<AreaZone>('Ngõ 91 - Cạnh FTU');
  const [address, setAddress] = useState('');
  const [priceMin, setPriceMin] = useState('20000');
  const [priceMax, setPriceMax] = useState('30000');
  const [signatureDish, setSignatureDish] = useState('');
  const [hasAC, setHasAC] = useState(false);
  const [isFastTakeaway, setIsFastTakeaway] = useState(true);
  const [eaterySaving, setEaterySaving] = useState(false);
  const [eateryMsg, setEateryMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Vendor Combo State
  const [vendorName, setVendorName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [comboTitle, setComboTitle] = useState('');
  const [comboPrice, setComboPrice] = useState('25000');
  const [vendorAddress, setVendorAddress] = useState('');
  const [comboSaving, setComboSaving] = useState(false);
  const [comboMsg, setComboMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [mySubmissions, setMySubmissions] = useState<ComboSubmissionItem[]>([]);

  useEffect(() => {
    if (!user || tab !== 'combo') return;
    let cancelled = false;
    fetchMyComboSubmissions(user.uid)
      .then((list) => {
        if (!cancelled) setMySubmissions(list);
      })
      .catch(() => {
        // handled by service
      });
    return () => {
      cancelled = true;
    };
  }, [user, tab]);

  const handleSubmitEatery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (name.trim().length < 2 || address.trim().length < 3 || signatureDish.trim().length < 2) {
      setEateryMsg({ type: 'err', text: 'Vui lòng điền đầy đủ tên quán, địa chỉ và món đặc trưng.' });
      return;
    }

    setEaterySaving(true);
    setEateryMsg(null);
    try {
      const id = await submitNewEatery({
        name,
        category,
        address,
        areaZone,
        priceMin: Number(priceMin) || 20000,
        priceMax: Number(priceMax) || 35000,
        hasAC,
        isFastTakeaway,
        signatureDish,
      });
      setEateryMsg({ type: 'ok', text: 'Đã thêm quán mới lên bản đồ Chùa Láng!' });
      setName('');
      setAddress('');
      setSignatureDish('');
      onEateryCreated(id);
    } catch (err) {
      setEateryMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu quán mới.',
      });
    } finally {
      setEaterySaving(false);
    }
  };

  const handleSubmitCombo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (
      vendorName.trim().length < 2 ||
      contactName.trim().length < 2 ||
      phone.trim().length < 8 ||
      comboTitle.trim().length < 4
    ) {
      setComboMsg({
        type: 'err',
        text: 'Vui lòng điền đầy đủ tên quán, người liên hệ, số điện thoại (≥ 8 số) và tên Combo.',
      });
      return;
    }

    setComboSaving(true);
    setComboMsg(null);
    try {
      await submitVendorCombo({
        eateryName: vendorName,
        contactName,
        phone,
        comboTitle,
        comboPrice: Number(comboPrice) || 25000,
        address: vendorAddress || 'Chùa Láng, Đống Đa',
      });
      setComboMsg({ type: 'ok', text: 'Đã gửi đăng ký Combo Sinh Viên thành công!' });
      setVendorName('');
      setComboTitle('');
      const refreshed = await fetchMyComboSubmissions(user.uid);
      setMySubmissions(refreshed);
    } catch (err) {
      setComboMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể gửi đăng ký Combo.',
      });
    } finally {
      setComboSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-title"
    >
      <div className="bg-white w-full max-w-xl rounded-2xl border border-[#E5DFD7] overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <h2 id="contribute-title" className="font-display text-lg font-bold text-[#1C1917]">
              Đóng góp Quán & Hợp tác Combo Sinh Viên
            </h2>
            <p className="text-xs text-[#57534E]">
              Giúp cộng đồng phát hiện quán ngon trong ngõ hoặc đăng ký gói ưu đãi sinh viên
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ đóng góp"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EAE4DC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tab */}
        <div className="px-5 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F2EEE9] rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('eatery')}
              className={`py-2 px-3 rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'eatery' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Đề xuất quán trong ngõ</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('combo')}
              className={`py-2 px-3 rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'combo' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              <Store className="w-3.5 h-3.5" />
              <span>Chủ quán đăng ký Combo SV</span>
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {!user ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-[#57534E]">
                Vui lòng đăng nhập bằng tài khoản Google để gửi quán ăn mới hoặc đăng ký gói hiển thị Combo Sinh Viên.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] cursor-pointer"
              >
                Đăng nhập Sinh viên / Chủ quán
              </button>
            </div>
          ) : tab === 'eatery' ? (
            <form onSubmit={handleSubmitEatery} className="space-y-3.5 text-xs">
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
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#57534E] mb-1">Phân loại món *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as EateryCategory)}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg bg-white"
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
                    onChange={(e) => setAreaZone(e.target.value as AreaZone)}
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg bg-white"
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
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Số nhà, ngách cụ thể..."
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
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
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums"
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
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums"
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
                    className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                  />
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
                disabled={eaterySaving}
                className="w-full py-2.5 bg-[#EE3E2B] text-white font-semibold rounded-lg hover:bg-[#D63322] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {eaterySaving ? 'Đang lưu quán...' : 'Thêm quán lên bản đồ Chùa Láng'}
              </button>
            </form>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5DFD7] space-y-1">
                <div className="font-semibold text-[#1C1917]">
                  Chính sách Hợp tác Chủ quán (Freemium)
                </div>
                <p className="text-[#57534E] leading-relaxed">
                  Niêm yết quán nhỏ/xe đẩy trong ngõ hoàn toàn <strong>Miễn phí</strong>. Gói hiển thị ưu đãi <strong>Banner Combo Sinh Viên (150.000đ/tháng)</strong> giúp đẩy top thực đơn suất ăn dưới 25k–35k tới sinh viên FTU, DAV, VYA.
                </p>
              </div>

              <form onSubmit={handleSubmitCombo} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#57534E] mb-1">Tên quán *</label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={vendorName}
                      onChange={(e) => setVendorName(e.target.value)}
                      placeholder="Quán ăn của bạn"
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#57534E] mb-1">Địa chỉ *</label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={vendorAddress}
                      onChange={(e) => setVendorAddress(e.target.value)}
                      placeholder="Ngõ / số nhà Chùa Láng"
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#57534E] mb-1">Người liên hệ *</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Chủ quán / Quản lý"
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#57534E] mb-1">Số điện thoại / Zalo *</label>
                    <input
                      type="tel"
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="09xxxxxxxx"
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-medium text-[#57534E] mb-1">
                      Tên Combo Sinh Viên ưu đãi *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={comboTitle}
                      onChange={(e) => setComboTitle(e.target.value)}
                      placeholder="Ví dụ: Cơm sườn + trà đá miễn phí"
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-[#57534E] mb-1">Giá Combo (VNĐ)</label>
                    <input
                      type="number"
                      min={5000}
                      max={200000}
                      step={1000}
                      value={comboPrice}
                      onChange={(e) => setComboPrice(e.target.value)}
                      className="w-full px-3 py-2 border border-[#E5DFD7] rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                {comboMsg && (
                  <p
                    className={`font-medium flex items-center gap-1.5 ${
                      comboMsg.type === 'ok' ? 'text-[#15803D]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {comboMsg.type === 'ok' && <CheckCircle2 className="w-4 h-4" />}
                    {comboMsg.text}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={comboSaving}
                  className="w-full py-2.5 bg-[#1C1917] text-white font-semibold rounded-lg hover:bg-[#34302D] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {comboSaving ? 'Đang gửi...' : 'Gửi đăng ký hiển thị Combo Sinh Viên'}
                </button>
              </form>

              {mySubmissions.length > 0 && (
                <div className="pt-3 border-t border-[#E5DFD7] space-y-2">
                  <div className="font-semibold text-[#1C1917]">Đăng ký của bạn đã gửi</div>
                  {mySubmissions.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-2.5 rounded-lg border border-[#E5DFD7] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#1C1917] truncate">
                          {sub.eateryName} · {sub.comboTitle}
                        </div>
                        <div className="text-[11px] text-[#57534E] tabular-nums">
                          {sub.comboPrice.toLocaleString('vi-VN')}đ · Gửi ngày {sub.createdAtText}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#B45309] shrink-0">
                        {sub.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
