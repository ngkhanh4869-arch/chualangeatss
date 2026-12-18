import React, { useState } from 'react';
import { GraduationCap, UserCheck } from 'lucide-react';
import { UserAffiliation } from '../data/chuaLangData';

interface SchoolOnboardingModalProps {
  userName: string | null;
  saving: boolean;
  onConfirm: (affiliation: UserAffiliation) => Promise<void>;
}

const OPTIONS: {
  value: UserAffiliation;
  title: string;
  subtitle: string;
  isFreeUser?: boolean;
}[] = [
  {
    value: 'FTU',
    title: 'ĐH Ngoại thương (FTU)',
    subtitle: '91 Chùa Láng, Đống Đa',
  },
  {
    value: 'DAV',
    title: 'Học viện Ngoại giao (DAV)',
    subtitle: '69 Chùa Láng, Đống Đa',
  },
  {
    value: 'VYA',
    title: 'Học viện Thanh thiếu niên (VYA)',
    subtitle: '3–5 Chùa Láng, Đống Đa',
  },
  {
    value: 'Khách tự do',
    title: 'Khách tự do',
    subtitle: 'Không thuộc 3 trường trên',
    isFreeUser: true,
  },
];

export const SchoolOnboardingModal: React.FC<SchoolOnboardingModalProps> = ({
  userName,
  saving,
  onConfirm,
}) => {
  const [selected, setSelected] = useState<UserAffiliation>('FTU');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await onConfirm(selected);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể lưu lựa chọn lúc này. Vui lòng thử lại.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="school-onboarding-title"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white w-full max-w-md rounded-2xl border border-[#E5DFD7] overflow-hidden shadow-xl"
      >
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5]">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#EE3E2B] font-semibold">
            <GraduationCap className="w-4 h-4" />
            <span>Hoàn tất tài khoản</span>
          </div>
          <h2
            id="school-onboarding-title"
            className="font-display text-lg font-extrabold text-[#1C1917] mt-1"
          >
            {userName ? `Chào ${userName}, bạn thuộc trường nào?` : 'Bạn đang học ở trường nào?'}
          </h2>
          <p className="text-xs text-[#57534E] mt-1 leading-relaxed">
            Chọn trường bạn đang theo học để cá nhân hóa lộ trình đi bộ quanh Chùa Láng.
          </p>
        </div>

        <div className="p-5 space-y-2.5">
          {OPTIONS.map((opt) => {
            const isActive = selected === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setSelected(opt.value)}
                className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${
                  isActive
                    ? 'border-[#EE3E2B] bg-[#EE3E2B]/5 ring-1 ring-[#EE3E2B]/25'
                    : 'border-[#E5DFD7] bg-white hover:bg-[#FAF8F5]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[#1C1917] flex items-center gap-1.5">
                    {opt.isFreeUser && <UserCheck className="w-4 h-4 text-[#57534E]" />}
                    <span>{opt.title}</span>
                  </div>
                  <div className="text-xs text-[#57534E] mt-0.5">{opt.subtitle}</div>
                </div>
                <span
                  className={`w-4 h-4 rounded-full border-2 mt-0.5 shrink-0 flex items-center justify-center ${
                    isActive ? 'border-[#EE3E2B]' : 'border-[#D6CFC4]'
                  }`}
                >
                  {isActive && <span className="w-2 h-2 rounded-full bg-[#EE3E2B]" />}
                </span>
              </button>
            );
          })}

          {error && <p className="text-xs text-[#B91C1C] font-medium pt-1">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="w-full mt-2 py-2.5 bg-[#EE3E2B] text-white text-sm font-semibold rounded-lg hover:bg-[#D63322] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? 'Đang lưu thông tin...' : 'Xác nhận & Bắt đầu dùng'}
          </button>
        </div>
      </form>
    </div>
  );
};
