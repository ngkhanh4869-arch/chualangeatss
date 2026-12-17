export type CampusId = 'FTU' | 'DAV' | 'VYA';

export type TimeSlotId = 'break_0910' | 'lunch_1130' | 'evening_1730';

export type BusyLevel = 'Vắng khách' | 'Đông vừa' | 'Quá tải' | 'Đóng cửa';

export interface HourPeriod {
  hour: number;
  rangeLabel: string;
  contextLabel: string;
}

export const HOUR_PERIODS: HourPeriod[] = [
  { hour: 6, rangeLabel: '06:00 – 07:00', contextLabel: 'Ăn sáng sớm' },
  { hour: 7, rangeLabel: '07:00 – 08:00', contextLabel: 'Trước ca học 1' },
  { hour: 8, rangeLabel: '08:00 – 09:00', contextLabel: 'Trong ca 1' },
  { hour: 9, rangeLabel: '09:00 – 10:00', contextLabel: 'Nghỉ giữa tiết (09:10)' },
  { hour: 10, rangeLabel: '10:00 – 11:00', contextLabel: 'Trước giờ trưa' },
  { hour: 11, rangeLabel: '11:00 – 12:00', contextLabel: 'Cao điểm trưa (11:30)' },
  { hour: 12, rangeLabel: '12:00 – 13:00', contextLabel: 'Giờ nghỉ trưa' },
  { hour: 13, rangeLabel: '13:00 – 14:00', contextLabel: 'Đầu giờ chiều' },
  { hour: 14, rangeLabel: '14:00 – 15:00', contextLabel: 'Nghỉ giữa tiết chiều' },
  { hour: 15, rangeLabel: '15:00 – 16:00', contextLabel: 'Xế chiều' },
  { hour: 16, rangeLabel: '16:00 – 17:00', contextLabel: 'Trước giờ tan' },
  { hour: 17, rangeLabel: '17:00 – 18:00', contextLabel: 'Tan học chiều (17:30)' },
  { hour: 18, rangeLabel: '18:00 – 19:00', contextLabel: 'Ăn tối sớm' },
  { hour: 19, rangeLabel: '19:00 – 20:00', contextLabel: 'Giờ ăn tối' },
  { hour: 20, rangeLabel: '20:00 – 21:00', contextLabel: 'Tối muộn' },
  { hour: 21, rangeLabel: '21:00 – 22:00', contextLabel: 'Ăn đêm' },
  { hour: 22, rangeLabel: '22:00 – 23:00', contextLabel: 'Đêm muộn' },
  { hour: 23, rangeLabel: '23:00 – 06:00', contextLabel: 'Ngoài giờ hành chính' },
];

export function getDefaultPeriodHour(date: Date = new Date()): number {
  const h = date.getHours();
  if (h >= 6 && h <= 22) return h;
  return 23;
}

export function formatDeviceClock(date: Date = new Date()): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getPeriodForHour(hour: number): HourPeriod {
  return HOUR_PERIODS.find((p) => p.hour === hour) || HOUR_PERIODS[5];
}

function isHourWithinOpeningSchedule(openingHours: string | undefined, hour: number): boolean {
  if (!openingHours) {
    return hour >= 6 && hour <= 22;
  }
  const ranges = openingHours.split('·').map((s) => s.trim());
  for (const part of ranges) {
    const match = part.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (!match) continue;
    const startMin = Number(match[1]) * 60 + Number(match[2]);
    const endMin = Number(match[3]) * 60 + Number(match[4]);
    const slotStartMin = hour * 60;
    const slotEndMin = hour === 23 ? 23 * 60 + 59 : (hour + 1) * 60;
    if (slotEndMin > startMin && slotStartMin < endMin) {
      return true;
    }
  }
  return ranges.every((r) => !/\d{1,2}:\d{2}/.test(r));
}

export function getEateryBusynessAtHour(eatery: Eatery, hour: number): BusyLevel {
  if (!isHourWithinOpeningSchedule(eatery.openingHours, hour)) {
    return 'Đóng cửa';
  }
  if (hour === 9) return eatery.peakHours.break_0910;
  if (hour === 11 || hour === 12) return eatery.peakHours.lunch_1130;
  if (hour === 17 || hour === 18) return eatery.peakHours.evening_1730;

  if (hour === 7 || hour === 8) {
    if (eatery.category === 'Cơm & Xôi' || eatery.category === 'Bánh mì & Ăn nhanh') {
      return eatery.peakHours.break_0910 === 'Quá tải' ? 'Quá tải' : 'Đông vừa';
    }
    return 'Vắng khách';
  }

  if (hour === 10 || hour === 13) {
    return eatery.peakHours.lunch_1130 === 'Quá tải' ? 'Đông vừa' : 'Vắng khách';
  }

  if (hour >= 14 && hour <= 16) {
    if (eatery.category === 'Chè & Đồ uống') return 'Đông vừa';
    return 'Vắng khách';
  }

  if (hour >= 19 && hour <= 21) {
    if (eatery.category === 'Chè & Đồ uống' || eatery.category === 'Mì & Quán ngồi') {
      return eatery.peakHours.evening_1730;
    }
    return eatery.peakHours.evening_1730 === 'Quá tải' ? 'Đông vừa' : 'Vắng khách';
  }

  return 'Vắng khách';
}

export type EateryCategory =
  | 'Cơm & Xôi'
  | 'Bún & Phở'
  | 'Bánh mì & Ăn nhanh'
  | 'Chè & Đồ uống'
  | 'Mì & Quán ngồi';

export type AreaZone =
  | 'Ngõ 91 - Cạnh FTU'
  | 'Ngõ 59 - Gần KTX VYA'
  | 'Cổng & Cạnh DAV'
  | 'Mặt đường Chùa Láng';

export interface MenuItem {
  name: string;
  price: number;
  note?: string;
}

export interface Eatery {
  id: string;
  name: string;
  category: EateryCategory;
  address: string;
  areaZone: AreaZone;
  openingHours?: string;
  focusNote?: string;
  priceMin: number;
  priceMax: number;
  walkMinutes: Record<CampusId, number>;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
  hasAC: boolean;
  isFastTakeaway: boolean;
  hygieneScore: number;
  speedScore: number;
  overallScore: number;
  reviewCount: number;
  signatureDish: string;
  menuItems: MenuItem[];
  peakHours: Record<TimeSlotId, 'Vắng khách' | 'Đông vừa' | 'Quá tải'>;
  imageUrl?: string;
  isSponsoredCombo?: boolean;
  comboText?: string;
  hasWarningAlert?: boolean;
  warningNote?: string;
  isCommunityAdded?: boolean;
  authorUid?: string;
}

export interface ReviewItem {
  id: string;
  eateryId: string;
  authorUid: string;
  authorName: string;
  campus: 'FTU' | 'DAV' | 'VYA' | 'Khác';
  isStudentVerified: boolean;
  hygieneRating: number;
  speedRating: number;
  overallRating: number;
  confirmedAC: boolean;
  recommendedDish?: string;
  comment: string;
  isWarning: boolean;
  helpfulCount: number;
  createdAtText: string;
  isSeed?: boolean;
}

export interface CampusGate {
  id: CampusId;
  shortName: string;
  fullName: string;
  address: string;
  lat: number;
  lng: number;
  mapX: number;
  mapY: number;
}

export const CAMPUSES: Record<CampusId, CampusGate> = {
  FTU: {
    id: 'FTU',
    shortName: 'Cổng FTU',
    fullName: 'ĐH Ngoại thương (FTU)',
    address: '91 Chùa Láng, Đống Đa, Hà Nội',
    lat: 21.02323,
    lng: 105.80541,
    mapX: 30,
    mapY: 41,
  },
  DAV: {
    id: 'DAV',
    shortName: 'Cổng DAV',
    fullName: 'Học viện Ngoại giao (DAV)',
    address: '69 Chùa Láng, Đống Đa, Hà Nội',
    lat: 21.02267,
    lng: 105.80758,
    mapX: 55,
    mapY: 49,
  },
  VYA: {
    id: 'VYA',
    shortName: 'Cổng VYA',
    fullName: 'Học viện Thanh thiếu niên (VYA)',
    address: '3-5 Chùa Láng, Đống Đa, Hà Nội',
    lat: 21.02175,
    lng: 105.80915,
    mapX: 77,
    mapY: 60,
  },
};

export const TIME_SLOTS: { id: TimeSlotId; label: string; shortLabel: string }[] = [
  { id: 'break_0910', label: '09:10 · Nghỉ giữa tiết', shortLabel: '09:10 Tiết 1' },
  { id: 'lunch_1130', label: '11:30 · Cao điểm trưa', shortLabel: '11:30 Trưa' },
  { id: 'evening_1730', label: '17:30 · Tan học chiều', shortLabel: '17:30 Chiều' },
];

export function getCurrentDefaultTimeSlot(): TimeSlotId {
  const hour = new Date().getHours();
  if (hour < 10) return 'break_0910';
  if (hour < 15) return 'lunch_1130';
  return 'evening_1730';
}

export function getGoogleMapsWalkingUrl(campusId: CampusId, eatery: Eatery): string {
  const origin = CAMPUSES[campusId];
  const destination =
    eatery.isCommunityAdded || eatery.hasWarningAlert
      ? `${eatery.lat},${eatery.lng}`
      : encodeURIComponent(`${eatery.name}, ${eatery.address}, Đống Đa, Hà Nội`);
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${destination}&travelmode=walking`;
}

export function formatPriceVnd(value: number): string {
  return `${Math.round(value / 1000)}k`;
}

export const SEED_EATERIES: Eatery[] = [
  {
    id: 'xoi-sung-suc',
    name: 'Xôi Sùng Sục',
    category: 'Cơm & Xôi',
    address: 'Số 1 Ngõ 59 Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '08:00 – 23:00',
    focusNote: 'Chuyên xôi xéo dẻo nóng & gà xé bơ tỏi bán xuyên tối',
    priceMin: 20000,
    priceMax: 35000,
    walkMinutes: { FTU: 5, DAV: 3, VYA: 1 },
    lat: 21.02198,
    lng: 105.80872,
    mapX: 70,
    mapY: 42,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.5,
    speedScore: 4.7,
    overallScore: 4.6,
    reviewCount: 2,
    signatureDish: 'Xôi Ruốc Hành · 30k / Gà Xé Bơ Tỏi · 35k',
    menuItems: [
      { name: 'Xôi Ruốc Hành', price: 30000, note: 'Suất bán chạy nhất' },
      { name: 'Xôi Gà Xé Bơ Tỏi', price: 35000 },
      { name: 'Xôi Ruốc Hành Rong Biển', price: 35000 },
      { name: 'Trà chanh trân châu trắng', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/xoi_xeo.jpg',
    isSponsoredCombo: true,
    comboText: 'Combo Sinh Viên: Xôi Ruốc Hành + Trà chanh chỉ 38.000đ',
  },
  {
    id: 'bep-nha-dua',
    name: 'Bếp Nhà Dứa',
    category: 'Bún & Phở',
    address: 'Số 4 Ngõ 91 Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '08:30 – 19:30',
    focusNote: 'Bánh canh ghẹ & bún thái hải sản có phòng điều hòa mát',
    priceMin: 30000,
    priceMax: 45000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02338,
    lng: 105.80495,
    mapX: 23,
    mapY: 31,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.4,
    speedScore: 4.3,
    overallScore: 4.5,
    reviewCount: 1,
    signatureDish: 'Bánh Canh Ghẹ Chả Cá · 35k',
    menuItems: [
      { name: 'Bánh canh ghẹ suất thường', price: 30000 },
      { name: 'Bánh canh ghẹ đầy đủ tôm & chả cá', price: 38000, note: 'Có điều hòa ngồi mát' },
      { name: 'Bún thái hải sản chua cay', price: 42000 },
      { name: 'Quẩy giòn thêm', price: 5000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/banh_canh_cua.jpg',
  },
  {
    id: 'bun-cha-ba-dung',
    name: 'Bún Chả Bà Dung',
    category: 'Bún & Phở',
    address: '112B Phố Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '10:00 – 14:30',
    focusNote: 'Bún chả nướng than hoa truyền thống, suất nhiều bún thịt',
    priceMin: 25000,
    priceMax: 45000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 5 },
    lat: 21.02302,
    lng: 105.80638,
    mapX: 43,
    mapY: 46,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 4.3,
    speedScore: 4.2,
    overallScore: 4.5,
    reviewCount: 1,
    signatureDish: 'Bún Chả Nướng Than Hoa · 35k',
    menuItems: [
      { name: 'Bún chả suất sinh viên', price: 25000, note: 'Đầy đặn, nhiều bún' },
      { name: 'Bún chả suất thường + nem rán', price: 35000 },
      { name: 'Bún chả đặc biệt', price: 45000 },
      { name: 'Trà đá miễn phí', price: 0 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/bun_cha.jpg',
  },
  {
    id: 'bun-rieu-bong',
    name: 'Bún Riêu Bông',
    category: 'Bún & Phở',
    address: 'Số 61 Phố Chùa Láng',
    areaZone: 'Cổng & Cạnh DAV',
    openingHours: '07:00 – 21:30',
    focusNote: 'Bún riêu trộn & riêu nước cua đồng sát cổng DAV',
    priceMin: 30000,
    priceMax: 50000,
    walkMinutes: { FTU: 4, DAV: 1, VYA: 3 },
    lat: 21.02262,
    lng: 105.80785,
    mapX: 60,
    mapY: 53,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.6,
    speedScore: 4.6,
    overallScore: 4.6,
    reviewCount: 1,
    signatureDish: 'Tô Bông Trộn Bò Đậu · 40k',
    menuItems: [
      { name: 'Tô truyền thống (riêu cua, đậu, giò)', price: 38000 },
      { name: 'Tô Bông Trộn đặc biệt', price: 45000, note: 'Món bán chạy nhất' },
      { name: 'Tô Bông Mọc đầy đủ', price: 50000 },
      { name: 'Trà tắc tươi', price: 18000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_rieu.jpg',
  },
  {
    id: 'che-xoan',
    name: 'Chè Xoan',
    category: 'Chè & Đồ uống',
    address: 'Số 111 Phố Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:30 – 22:30',
    focusNote: 'Chè khúc bạch, chè thập cẩm & tàu hũ cốt dừa tránh nóng',
    priceMin: 20000,
    priceMax: 32000,
    walkMinutes: { FTU: 2, DAV: 2, VYA: 5 },
    lat: 21.02295,
    lng: 105.80652,
    mapX: 45,
    mapY: 57,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.6,
    speedScore: 4.5,
    overallScore: 4.6,
    reviewCount: 1,
    signatureDish: 'Chè Khúc Bạch / Thập Cẩm · 25k',
    menuItems: [
      { name: 'Chè thập cẩm cốt dừa', price: 22000, note: 'Bát siêu đầy' },
      { name: 'Chè khúc bạch hạnh nhân', price: 28000 },
      { name: 'Tào phớ trân châu đường đen', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/che_khuc_bach.jpg',
  },
  {
    id: 'banh-mi-one-one',
    name: 'Bánh Mì One One',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Sát Cổng 2 FTU, Phố Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '06:30 – 21:00',
    focusNote: 'Doner Kebab tam giác nướng giòn kẹp thịt mang đi trong 2 phút',
    priceMin: 18000,
    priceMax: 28000,
    walkMinutes: { FTU: 1, DAV: 4, VYA: 7 },
    lat: 21.02315,
    lng: 105.80568,
    mapX: 34,
    mapY: 50,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.2,
    speedScore: 4.9,
    overallScore: 4.4,
    reviewCount: 1,
    signatureDish: 'Bánh Mì Doner Kebab Thịt Nướng · 20k',
    menuItems: [
      { name: 'Bánh mì Doner Kebab truyền thống', price: 20000, note: 'Lấy ngay trong 2 phút' },
      { name: 'Bánh mì Kebab thêm thịt + phô mai', price: 28000 },
      { name: 'Trà chanh tươi', price: 10000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/doner_kebab.jpg',
  },
  {
    id: 'com-tam-sai-thanh-1989',
    name: 'Cơm Tấm Sài Thành 1989',
    category: 'Cơm & Xôi',
    address: 'Số 18 Ngõ 59 Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '10:00 – 21:30',
    focusNote: 'Cơm tấm sườn nướng bì chả chuẩn vị Sài Gòn, chỗ ngồi rộng',
    priceMin: 25000,
    priceMax: 45000,
    walkMinutes: { FTU: 6, DAV: 4, VYA: 2 },
    lat: 21.02182,
    lng: 105.80852,
    mapX: 67,
    mapY: 32,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.4,
    speedScore: 4.5,
    overallScore: 4.5,
    reviewCount: 1,
    signatureDish: 'Cơm Tấm Sườn Bì Chả Trứng · 35k',
    menuItems: [
      { name: 'Cơm tấm sườn cốt lết nướng', price: 32000 },
      { name: 'Cơm tấm sườn bì chả trứng ốp', price: 40000, note: 'Suất đầy đủ kèm canh' },
      { name: 'Cơm đùi gà chiên nước mắm', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/com_tam.jpg',
    isSponsoredCombo: true,
    comboText: 'Combo KTX VYA: Cơm tấm sườn + trà đá chỉ 32.000đ',
  },
  {
    id: 'noren-ramen',
    name: 'Noren Ramen',
    category: 'Mì & Quán ngồi',
    address: 'Số 22 Ngõ 59 Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '10:00 – 14:00 · 17:00 – 22:00',
    focusNote: 'Mì Ramen Nhật hầm xương giá sinh viên, điều hòa ngồi nhóm',
    priceMin: 39000,
    priceMax: 65000,
    walkMinutes: { FTU: 6, DAV: 4, VYA: 2 },
    lat: 21.02218,
    lng: 105.80892,
    mapX: 72,
    mapY: 22,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.8,
    speedScore: 4.1,
    overallScore: 4.7,
    reviewCount: 1,
    signatureDish: 'Tonkotsu Ramen Trứng Lòng Đào · 49k',
    menuItems: [
      { name: 'Shoyu Ramen cơ bản', price: 39000 },
      { name: 'Tonkotsu Ramen trứng lòng đào', price: 49000, note: 'Điều hòa mát, sạch sẽ' },
      { name: 'Cơm cà ri gà chiên xù', price: 55000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/tonkotsu_ramen.jpg',
  },
  {
    id: 'hong-tra-ngo-gia',
    name: 'Hồng Trà Ngô Gia',
    category: 'Chè & Đồ uống',
    address: 'Số 195 Phố Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '08:30 – 22:30',
    focusNote: 'Trà sữa & hồng trà bí đao Đài Loan size lớn giá dưới 28k',
    priceMin: 18000,
    priceMax: 28000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02355,
    lng: 105.80385,
    mapX: 14,
    mapY: 44,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.7,
    speedScore: 4.6,
    overallScore: 4.6,
    reviewCount: 1,
    signatureDish: 'Hồng Trà Bí Đao / Trà Sữa Trân Châu · 20k',
    menuItems: [
      { name: 'Hồng trà bí đao / Đài Loan size L', price: 18000 },
      { name: 'Trà sữa trân châu đường đen', price: 25000 },
      { name: 'Trà ô long kem cheese', price: 28000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/pearl_milk_tea.jpg',
  },
  {
    id: 'banh-bot-loc-co-thuong',
    name: 'Bánh Bột Lọc & Bánh Bèo Cô Thương',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Ngõ 185 Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '14:00 – 20:30',
    focusNote: 'Đĩa bánh bột lọc nhân tôm thịt & bánh bèo Huế ăn xế chiều',
    priceMin: 20000,
    priceMax: 35000,
    walkMinutes: { FTU: 3, DAV: 6, VYA: 9 },
    lat: 21.02375,
    lng: 105.80425,
    mapX: 17,
    mapY: 32,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.3,
    speedScore: 4.7,
    overallScore: 4.4,
    reviewCount: 1,
    signatureDish: 'Đĩa Thập Cẩm Bột Lọc & Bánh Bèo · 25k',
    menuItems: [
      { name: 'Bánh bột lọc lá nhân tôm thịt (10 cái)', price: 25000, note: 'Nước mắm ớt vừa miệng' },
      { name: 'Bánh bèo chén nhân tôm cháy', price: 25000 },
      { name: 'Đĩa trộn bột lọc + nậm + chả', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/banh_bot_loc.jpg',
  },
  {
    id: 'tacos-mam',
    name: 'Tacos Măm',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Số 27 Phố Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '07:30 – 21:45',
    focusNote: 'Tacos vỏ giòn nhân bò gà phô mai nướng nhanh ăn giữa tiết',
    priceMin: 22000,
    priceMax: 35000,
    walkMinutes: { FTU: 6, DAV: 3, VYA: 1 },
    lat: 21.02192,
    lng: 105.80915,
    mapX: 78,
    mapY: 51,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.4,
    speedScore: 4.8,
    overallScore: 4.5,
    reviewCount: 1,
    signatureDish: 'Tacos Bò Phô Mai Sốt Cay · 25k',
    menuItems: [
      { name: 'Tacos gà nướng phô mai', price: 22000 },
      { name: 'Tacos bò bằm sốt Mexico', price: 25000, note: 'Làm nóng trong 3 phút' },
      { name: 'Burrito gà giòn cỡ lớn', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/tacos_real.jpg',
  },
  {
    id: 'banh-ngot-canh-phai-ftu',
    name: 'Quán Bánh Mì Kẹp Tay Phải FTU',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Sát cổng trường bên tay phải FTU',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '06:30 – 19:00',
    focusNote: 'Cảnh báo khảo sát sinh viên về vệ sinh an toàn thực phẩm',
    priceMin: 15000,
    priceMax: 25000,
    walkMinutes: { FTU: 1, DAV: 5, VYA: 8 },
    lat: 21.02332,
    lng: 105.80558,
    mapX: 28,
    mapY: 64,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 2.1,
    speedScore: 4.3,
    overallScore: 2.4,
    reviewCount: 1,
    signatureDish: 'Bánh Mì Kẹp / Bánh Ngọt · 18k',
    menuItems: [
      { name: 'Bánh mì kẹp thập cẩm', price: 18000 },
      { name: 'Bánh ngọt kem bơ', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/banh_mi.jpg',
    hasWarningAlert: true,
    warningNote: 'Nhiều sinh viên khảo sát phản ánh bị đau bụng sau khi ăn bánh mì & bánh ngọt tại đây.',
  },
];

export const SEED_REVIEWS: ReviewItem[] = [
  {
    id: 'seed-rev-1',
    eateryId: 'xoi-sung-suc',
    authorUid: 'seed-user-1',
    authorName: 'Lý Kim Chi',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 5,
    speedRating: 5,
    overallRating: 5,
    confirmedAC: false,
    recommendedDish: 'Xôi Ruốc Hành + Xôi Gà Xé Bơ Tỏi',
    comment: 'Quán ruột của mình ở ngõ 59. Xôi nóng dẻo, mở muộn tới tối, lấy mang về KTX hay ăn trước ca học rất nhanh.',
    isWarning: false,
    helpfulCount: 18,
    createdAtText: '2 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-2',
    eateryId: 'bep-nha-dua',
    authorUid: 'seed-user-2',
    authorName: 'Nguyễn Minh Anh',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Bánh canh ghẹ đầy đủ',
    comment: 'Ngay đầu ngõ 91 cạnh FTU, có điều hòa ngồi trưa rất dễ chịu. Bát bánh canh sợi dai, nước dùng đậm vị cua.',
    isWarning: false,
    helpfulCount: 11,
    createdAtText: '3 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-3',
    eateryId: 'bun-cha-ba-dung',
    authorUid: 'seed-user-3',
    authorName: 'Nguyễn Quỳnh Phương',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: false,
    recommendedDish: 'Bún chả suất thường + nem',
    comment: 'Chả nướng than thơm, nước chấm pha vừa miệng. Trưa 11h30 rất đông sinh viên nên tranh thủ đi sớm một chút.',
    isWarning: false,
    helpfulCount: 24,
    createdAtText: '4 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-4',
    eateryId: 'bun-rieu-bong',
    authorUid: 'seed-user-4',
    authorName: 'Trần Khánh Linh',
    campus: 'DAV',
    isStudentVerified: true,
    hygieneRating: 5,
    speedRating: 5,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Tô Bông Trộn đặc biệt',
    comment: 'Đi bộ từ cổng DAV chưa tới 2 phút, có điều hòa mát, bún riêu trộn topping rất đầy đặn và sạch sẽ.',
    isWarning: false,
    helpfulCount: 15,
    createdAtText: '1 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-5',
    eateryId: 'che-xoan',
    authorUid: 'seed-user-5',
    authorName: 'Đỗ Thị Phương Lam',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 5,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Chè khúc bạch & Chè thập cẩm',
    comment: 'Chè Xoan 111 Chùa Láng bát siêu đầy, khúc bạch dẻo thơm, ngồi điều hòa tránh nóng trưa cực thích.',
    isWarning: false,
    helpfulCount: 13,
    createdAtText: '5 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-6',
    eateryId: 'com-tam-sai-thanh-1989',
    authorUid: 'seed-user-6',
    authorName: 'Nguyễn Thảo Anh',
    campus: 'VYA',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 5,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Cơm tấm sườn bì chả',
    comment: 'Trong ngõ 59 ngay gần KTX VYA, sườn nướng mềm thơm, cơm tấm tơi kèm nước mắm pha rất hợp khẩu vị.',
    isWarning: false,
    helpfulCount: 9,
    createdAtText: '3 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-7',
    eateryId: 'noren-ramen',
    authorUid: 'seed-user-7',
    authorName: 'Đoàn Gia Hưng',
    campus: 'FTU',
    isStudentVerified: false,
    hygieneRating: 5,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Tonkotsu Ramen trứng lòng đào',
    comment: 'Đi theo nhóm muốn ngồi điều hòa mát trong ngõ 59 thì Noren Ramen cực ổn, nước dùng béo vừa và giá mềm.',
    isWarning: false,
    helpfulCount: 7,
    createdAtText: '6 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-8',
    eateryId: 'banh-ngot-canh-phai-ftu',
    authorUid: 'seed-user-8',
    authorName: 'Nguyễn Quỳnh P.',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 2,
    speedRating: 4,
    overallRating: 2,
    confirmedAC: false,
    recommendedDish: 'Bánh mì / Bánh ngọt',
    comment: 'Cảnh báo thật lòng: mình ăn bánh mì ở đây bị đau bụng, bạn mình ăn bánh ngọt cũng gặp tình trạng tương tự. Mọi người cân nhắc kỹ.',
    isWarning: true,
    helpfulCount: 31,
    createdAtText: '2 ngày trước',
    isSeed: true,
  },
];
