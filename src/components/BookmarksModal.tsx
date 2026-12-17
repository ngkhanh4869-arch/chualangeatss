import React from 'react';
import { User } from 'firebase/auth';
import { Bookmark, ExternalLink, Navigation, Trash2, X } from 'lucide-react';
import {
  CAMPUSES,
  CampusId,
  Eatery,
  formatPriceVnd,
  getGoogleMapsWalkingUrl,
} from '../data/chuaLangData';
import { UserBookmark } from '../services/langFoodService';

interface BookmarksModalProps {
  user: User | null;
  bookmarks: UserBookmark[];
  eateries: Eatery[];
  activeCampus: CampusId;
  onClose: () => void;
  onSignIn: () => void;
  onRemoveBookmark: (eatery: Eatery) => void;
  onOpenDetail: (eatery: Eatery) => void;
}

export const BookmarksModal: React.FC<BookmarksModalProps> = ({
  user,
  bookmarks,
  eateries,
  activeCampus,
  onClose,
  onSignIn,
  onRemoveBookmark,
  onOpenDetail,
}) => {
  const savedEateries = bookmarks
    .map((b) => eateries.find((e) => e.id === b.eateryId))
    .filter((e): e is Eatery => Boolean(e));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bookmarks-title"
    >
      <div className="bg-white w-full max-w-lg rounded-2xl border border-[#E5DFD7] overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-5 py-4 border-b border-[#E5DFD7] bg-[#FAF8F5] flex items-center justify-between">
          <div>
            <h2 id="bookmarks-title" className="font-display text-lg font-bold text-[#1C1917]">
              Quán ruột đã lưu
            </h2>
            <p className="text-xs text-[#57534E]">
              Đồng bộ theo tài khoản để mở nhanh mỗi giờ nghỉ trưa
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng danh sách quán ruột"
            className="p-2 rounded-lg text-[#57534E] hover:bg-[#EAE4DC] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-3 flex-1">
          {!user ? (
            <div className="py-8 text-center space-y-3">
              <div className="w-11 h-11 mx-auto rounded-xl bg-[#EE3E2B]/10 text-[#EE3E2B] flex items-center justify-center">
                <Bookmark className="w-5 h-5" />
              </div>
              <p className="text-sm text-[#57534E] max-w-xs mx-auto">
                Đăng nhập tài khoản Google để lưu danh sách quán ruột và truy cập từ mọi thiết bị.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322] transition-colors cursor-pointer"
              >
                Đăng nhập Sinh viên
              </button>
            </div>
          ) : savedEateries.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#57534E]">
              Bạn chưa lưu quán ruột nào. Bấm biểu tượng lưu trên thẻ quán để thêm vào đây!
            </div>
          ) : (
            savedEateries.map((eatery) => (
              <div
                key={eatery.id}
                className="p-3.5 rounded-xl border border-[#E5DFD7] flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDetail(eatery);
                  }}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="font-display text-sm font-bold text-[#1C1917] truncate hover:text-[#EE3E2B]">
                    {eatery.name}
                  </div>
                  <div className="text-xs text-[#57534E] tabular-nums mt-0.5">
                    {eatery.walkMinutes[activeCampus]} phút từ {CAMPUSES[activeCampus].shortName} ·{' '}
                    {formatPriceVnd(eatery.priceMin)}–{formatPriceVnd(eatery.priceMax)}
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={getGoogleMapsWalkingUrl(activeCampus, eatery)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Chỉ đường Google Maps"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#EE3E2B] text-white text-xs font-semibold rounded-lg hover:bg-[#D63322]"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveBookmark(eatery)}
                    aria-label={`Bỏ lưu ${eatery.name}`}
                    className="p-1.5 text-[#57534E] hover:text-[#B91C1C] rounded-lg hover:bg-[#F2EEE9] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
