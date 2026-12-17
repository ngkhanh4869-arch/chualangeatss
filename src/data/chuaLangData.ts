export type CampusId = 'FTU' | 'DAV' | 'VYA';

export type TimeSlotId = 'break_0910' | 'lunch_1130' | 'evening_1730';

export type BusyLevel = 'Vắng khách' | 'Đông vừa' | 'Quá tải';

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
  peakHours: Record<TimeSlotId, BusyLevel>;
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
    address: '3-5 Chùa Láng / Ngõ 59 Chùa Láng',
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
  return `https://www.google.com/maps/dir/?api=1&origin=${origin.lat},${origin.lng}&destination=${eatery.lat},${eatery.lng}&travelmode=walking`;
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
    priceMin: 18000,
    priceMax: 32000,
    walkMinutes: { FTU: 5, DAV: 3, VYA: 2 },
    lat: 21.02198,
    lng: 105.80872,
    mapX: 70,
    mapY: 42,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.5,
    speedScore: 4.7,
    overallScore: 4.6,
    reviewCount: 3,
    signatureDish: 'Xôi thịt kho trứng · 25k',
    menuItems: [
      { name: 'Xôi trứng chả', price: 18000 },
      { name: 'Xôi thịt kho tàu + trứng', price: 25000, note: 'Suất bán chạy' },
      { name: 'Xôi thập cẩm đầy đủ', price: 32000 },
      { name: 'Trà đá / Sữa đậu nành', price: 5000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/src/assets/images/xoi_sung_suc_1797525234267.jpg',
    isSponsoredCombo: true,
    comboText: 'Combo Sinh Viên: Xôi thịt kho trứng + trà đá chỉ 25.000đ',
  },
  {
    id: 'banh-canh-ghe-91',
    name: 'Bánh Canh Ghẹ Ngõ 91',
    category: 'Bún & Phở',
    address: 'Ngõ 91 Chùa Láng (sát tường FTU)',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    priceMin: 30000,
    priceMax: 45000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02338,
    lng: 105.80495,
    mapX: 23,
    mapY: 31,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 4.1,
    speedScore: 4.3,
    overallScore: 4.2,
    reviewCount: 2,
    signatureDish: 'Bánh canh ghẹ chả cá · 35k',
    menuItems: [
      { name: 'Bánh canh ghẹ suất thường', price: 30000 },
      { name: 'Bánh canh ghẹ đầy đủ tôm trứng cút', price: 38000 },
      { name: 'Bánh canh đặc biệt', price: 45000 },
      { name: 'Quẩy giòn thêm', price: 5000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/src/assets/images/banh_canh_ghe_1797525232380.jpg',
  },
  {
    id: 'bun-cha-ngo-ftu',
    name: 'Bún Chả Cô Hằng Ngõ 91',
    category: 'Bún & Phở',
    address: 'Tay phải Ngõ 91 Chùa Láng, cạnh FTU',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    priceMin: 25000,
    priceMax: 35000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02351,
    lng: 105.80512,
    mapX: 26,
    mapY: 22,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 4.3,
    speedScore: 4.2,
    overallScore: 4.5,
    reviewCount: 2,
    signatureDish: 'Bún chả suất sinh viên · 25k',
    menuItems: [
      { name: 'Bún chả suất sinh viên', price: 25000, note: 'Đầy đặn, nhiều bún' },
      { name: 'Bún chả suất thường + nem', price: 35000 },
      { name: 'Trà đá miễn phí', price: 0 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/src/assets/images/bun_cha_ha_noi_1797525234758.jpg',
  },
  {
    id: 'bun-rieu-canh-dav',
    name: 'Bún Riêu Cua Cạnh DAV',
    category: 'Bún & Phở',
    address: 'Ngõ 69 Chùa Láng (sát Học viện Ngoại giao)',
    areaZone: 'Cổng & Cạnh DAV',
    priceMin: 22000,
    priceMax: 35000,
    walkMinutes: { FTU: 4, DAV: 2, VYA: 5 },
    lat: 21.02274,
    lng: 105.80735,
    mapX: 50,
    mapY: 36,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.4,
    speedScore: 4.6,
    overallScore: 4.5,
    reviewCount: 2,
    signatureDish: 'Bún riêu đậu thịt bò · 25k',
    menuItems: [
      { name: 'Bún riêu đậu giò', price: 22000 },
      { name: 'Bún riêu bò đậu', price: 28000, note: 'Có điều hòa' },
      { name: 'Bún riêu full topping', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/src/assets/images/bun_rieu_cua_1797525234935.jpg',
  },
  {
    id: 'che-xoan-chua-lang',
    name: 'Chè Xoan Chùa Láng',
    category: 'Chè & Đồ uống',
    address: 'Mặt đường Chùa Láng (đối diện ngõ 85)',
    areaZone: 'Mặt đường Chùa Láng',
    priceMin: 20000,
    priceMax: 30000,
    walkMinutes: { FTU: 3, DAV: 3, VYA: 6 },
    lat: 21.02295,
    lng: 105.80652,
    mapX: 43,
    mapY: 57,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.6,
    speedScore: 4.5,
    overallScore: 4.6,
    reviewCount: 2,
    signatureDish: 'Chè thập cẩm bát to · 22k',
    menuItems: [
      { name: 'Chè thập cẩm cốt dừa', price: 22000, note: 'Bát siêu đầy' },
      { name: 'Chè thái sầu riêng', price: 30000 },
      { name: 'Tào phớ trân châu đường đen', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/src/assets/images/che_xoan_ha_noi_1797525235415.jpg',
  },
  {
    id: 'banh-mi-tam-giac',
    name: 'Bánh Mì Tam Giác & Trà Chanh',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Sát Cổng 2 FTU, Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    priceMin: 15000,
    priceMax: 25000,
    walkMinutes: { FTU: 1, DAV: 4, VYA: 7 },
    lat: 21.02315,
    lng: 105.80568,
    mapX: 35,
    mapY: 53,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.0,
    speedScore: 4.9,
    overallScore: 4.4,
    reviewCount: 2,
    signatureDish: 'Bánh mì tam giác nướng · 18k',
    menuItems: [
      { name: 'Bánh mì tam giác gà nướng', price: 18000, note: 'Lấy trong 2 phút' },
      { name: 'Bánh mì pate xúc xích trứng', price: 20000 },
      { name: 'Trà chanh tươi', price: 10000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/src/assets/images/banh_mi_vietnam_1797525235729.jpg',
  },
  {
    id: 'com-binh-dan-ngo-59',
    name: 'Cơm Bình Dân KTX Ngõ 59',
    category: 'Cơm & Xôi',
    address: 'Ngõ 59 Chùa Láng, cạnh KTX Học viện Thanh thiếu niên',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    priceMin: 22000,
    priceMax: 30000,
    walkMinutes: { FTU: 6, DAV: 3, VYA: 2 },
    lat: 21.02182,
    lng: 105.80852,
    mapX: 67,
    mapY: 32,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.2,
    speedScore: 4.5,
    overallScore: 4.3,
    reviewCount: 2,
    signatureDish: 'Cơm sinh viên 3 món · 24k',
    menuItems: [
      { name: 'Cơm 2 món mặn + rau + canh', price: 22000 },
      { name: 'Cơm 3 món tự chọn', price: 25000, note: 'Thêm cơm miễn phí' },
      { name: 'Cơm sườn nướng + trứng ốp', price: 30000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    isSponsoredCombo: true,
    comboText: 'Combo KTX: Cơm 3 món + canh chua + trà đá 24.000đ',
  },
  {
    id: 'noren-ramen-chua-lang',
    name: 'Noren Ramen Chùa Láng',
    category: 'Mì & Quán ngồi',
    address: '84 Chùa Láng (gần cổng FTU)',
    areaZone: 'Mặt đường Chùa Láng',
    priceMin: 39000,
    priceMax: 65000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 6 },
    lat: 21.02305,
    lng: 105.80615,
    mapX: 41,
    mapY: 34,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.8,
    speedScore: 4.0,
    overallScore: 4.7,
    reviewCount: 2,
    signatureDish: 'Tonkotsu Ramen sinh viên · 45k',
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
  },
  {
    id: 'hong-tra-ngo-gia',
    name: 'Hồng Trà Ngô Gia Chùa Láng',
    category: 'Chè & Đồ uống',
    address: '108 Chùa Láng, Đống Đa',
    areaZone: 'Mặt đường Chùa Láng',
    priceMin: 18000,
    priceMax: 28000,
    walkMinutes: { FTU: 3, DAV: 4, VYA: 7 },
    lat: 21.02311,
    lng: 105.80589,
    mapX: 37,
    mapY: 66,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.7,
    speedScore: 4.6,
    overallScore: 4.6,
    reviewCount: 2,
    signatureDish: 'Hồng trà bí đao size L · 20k',
    menuItems: [
      { name: 'Hồng trà bí đao / Đài Loan', price: 18000 },
      { name: 'Trà sữa trân châu đường đen', price: 25000 },
      { name: 'Trà ô long kem cheese', price: 28000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
  },
  {
    id: 'banh-beo-cafe-dav',
    name: 'Bánh Bèo & Cà Phê Sáng DAV',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Đối diện cổng Học viện Ngoại giao',
    areaZone: 'Cổng & Cạnh DAV',
    priceMin: 18000,
    priceMax: 28000,
    walkMinutes: { FTU: 4, DAV: 1, VYA: 4 },
    lat: 21.02252,
    lng: 105.80778,
    mapX: 59,
    mapY: 61,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.2,
    speedScore: 4.8,
    overallScore: 4.3,
    reviewCount: 1,
    signatureDish: 'Hộp bánh bèo + cà phê sữa · 25k',
    menuItems: [
      { name: 'Bánh bèo hộp mang đi', price: 18000, note: 'Đóng hộp sẵn, không lo trễ giờ' },
      { name: 'Cà phê sữa đá mang đi', price: 18000 },
      { name: 'Combo sáng Bánh bèo + Cà phê', price: 28000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Vắng khách',
    },
  },
  {
    id: 'tacos-tra-chanh-vya',
    name: 'Tacos & Trà Chanh Cổng VYA',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Cổng Học viện Thanh thiếu niên Việt Nam',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    priceMin: 20000,
    priceMax: 30000,
    walkMinutes: { FTU: 7, DAV: 4, VYA: 1 },
    lat: 21.02165,
    lng: 105.80925,
    mapX: 83,
    mapY: 47,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.1,
    speedScore: 4.7,
    overallScore: 4.2,
    reviewCount: 1,
    signatureDish: 'Tacos gà giòn + trà chanh · 25k',
    menuItems: [
      { name: 'Tacos bò bằm phô mai', price: 25000 },
      { name: 'Tacos gà nướng', price: 20000 },
      { name: 'Trà chanh nha đam', price: 12000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
  },
  {
    id: 'banh-ngot-canh-phai-ftu',
    name: 'Tiệm Bánh Mì & Bánh Ngọt Tay Phải FTU',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Sát cổng trường bên tay phải FTU',
    areaZone: 'Ngõ 91 - Cạnh FTU',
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
    reviewCount: 2,
    signatureDish: 'Bánh mì kẹp / Bánh ngọt · 18k',
    menuItems: [
      { name: 'Bánh mì kẹp thập cẩm', price: 18000 },
      { name: 'Bánh ngọt kem bơ', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Vắng khách',
    },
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
    recommendedDish: 'Xôi thịt kho tàu + trứng',
    comment: 'Quán ruột của mình luôn. Xôi nóng dẻo, giá sinh viên cực ổn, lấy mang về KTX hay ăn sáng trước ca học rất nhanh.',
    isWarning: false,
    helpfulCount: 18,
    createdAtText: '2 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-2',
    eateryId: 'banh-canh-ghe-91',
    authorUid: 'seed-user-2',
    authorName: 'Nguyễn Minh Anh',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 4,
    overallRating: 4,
    confirmedAC: false,
    recommendedDish: 'Bánh canh ghẹ đầy đủ',
    comment: 'Hôm nào nghỉ giữa 2 ca chỉ có 15 phút là mình tạt ngay vào ngõ 91 ăn quán này. Tiện và no nhưng trưa hơi nóng vì không có điều hòa.',
    isWarning: false,
    helpfulCount: 11,
    createdAtText: '3 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-3',
    eateryId: 'bun-cha-ngo-ftu',
    authorUid: 'seed-user-3',
    authorName: 'Nguyễn Quỳnh Phương',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: false,
    recommendedDish: 'Bún chả suất sinh viên 25k',
    comment: 'Quán bé bé bên tay phải ngõ gần FTU nhất nhưng ngon, rẻ và nhiều thịt chả. Đi 11h30 hơi đông nên tranh thủ ra sớm một chút.',
    isWarning: false,
    helpfulCount: 24,
    createdAtText: '4 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-4',
    eateryId: 'bun-rieu-canh-dav',
    authorUid: 'seed-user-4',
    authorName: 'Trần Khánh Linh',
    campus: 'DAV',
    isStudentVerified: true,
    hygieneRating: 5,
    speedRating: 5,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Bún riêu bò đậu',
    comment: 'Đi bộ từ cổng DAV chỉ mất 2 phút, có điều hòa ngồi mát hẳn so với mấy quán vỉa hè. Giá niêm yết rõ ràng không lo bị đắt.',
    isWarning: false,
    helpfulCount: 15,
    createdAtText: '1 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-5',
    eateryId: 'che-xoan-chua-lang',
    authorUid: 'seed-user-5',
    authorName: 'Đỗ Thị Phương Lam',
    campus: 'FTU',
    isStudentVerified: true,
    hygieneRating: 5,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Chè thập cẩm cốt dừa',
    comment: 'Chè Xoan bát siêu to ngon mà giá ổn áp cho sinh viên, ngồi điều hòa tránh nóng trưa cực thích.',
    isWarning: false,
    helpfulCount: 13,
    createdAtText: '5 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-6',
    eateryId: 'com-binh-dan-ngo-59',
    authorUid: 'seed-user-6',
    authorName: 'Nguyễn Thảo Anh',
    campus: 'VYA',
    isStudentVerified: true,
    hygieneRating: 4,
    speedRating: 5,
    overallRating: 4,
    confirmedAC: true,
    recommendedDish: 'Cơm 3 món tự chọn',
    comment: 'Mấy quán cơm trong ngõ 59 quanh KTX Học viện Thanh thiếu niên giá bình dân dưới 25k mà ăn khá ổn, không gian sạch sẽ.',
    isWarning: false,
    helpfulCount: 9,
    createdAtText: '3 ngày trước',
    isSeed: true,
  },
  {
    id: 'seed-rev-7',
    eateryId: 'noren-ramen-chua-lang',
    authorUid: 'seed-user-7',
    authorName: 'Đoàn Gia Hưng',
    campus: 'FTU',
    isStudentVerified: false,
    hygieneRating: 5,
    speedRating: 4,
    overallRating: 5,
    confirmedAC: true,
    recommendedDish: 'Tonkotsu Ramen',
    comment: 'Hôm nào rủng rỉnh hoặc đi theo nhóm muốn ngồi điều hòa mát thì Noren Ramen gần FTU ngon phết, sạch sẽ.',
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
