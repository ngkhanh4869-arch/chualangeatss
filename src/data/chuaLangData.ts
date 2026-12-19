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
  if (openingHours.toLowerCase().includes('đóng cửa vĩnh viễn')) {
    return false;
  }
  const ranges = openingHours.split('·').map((s) => s.trim());
  for (const part of ranges) {
    const match = part.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (!match) continue;
    const startMin = Number(match[1]) * 60 + Number(match[2]);
    const rawEndMin = Number(match[3]) * 60 + Number(match[4]);
    const endMin = rawEndMin <= startMin ? rawEndMin + 24 * 60 : rawEndMin;
    const slotStartMin = hour * 60;
    const slotEndMin = hour === 23 ? 23 * 60 + 59 : (hour + 1) * 60;
    if (
      (slotEndMin > startMin && slotStartMin < endMin) ||
      (endMin > 24 * 60 && slotStartMin + 24 * 60 < endMin)
    ) {
      return true;
    }
  }
  return ranges.every((r) => !/\d{1,2}:\d{2}/.test(r));
}

export interface EateryOpenStatus {
  isOpen: boolean;
  isClosingSoon: boolean;
  minutesUntilClose?: number;
  nextOpenLabel?: string;
  statusLabel: 'Đang mở' | 'Sắp đóng' | 'Đã đóng cửa';
}

function parseOpeningRanges(openingHours: string | undefined): { startMin: number; endMin: number; startLabel: string }[] {
  if (!openingHours || !openingHours.trim()) {
    return [{ startMin: 6 * 60, endMin: 22 * 60 + 30, startLabel: '06:00' }];
  }
  const ranges = openingHours.split('·').map((s) => s.trim());
  const parsed: { startMin: number; endMin: number; startLabel: string }[] = [];
  for (const part of ranges) {
    const match = part.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (!match) continue;
    const sh = Number(match[1]);
    const sm = Number(match[2]);
    const eh = Number(match[3]);
    const em = Number(match[4]);
    const startMin = sh * 60 + sm;
    let endMin = eh * 60 + em;
    if (endMin <= startMin) {
      endMin += 24 * 60;
    }
    parsed.push({
      startMin,
      endMin,
      startLabel: `${String(sh).padStart(2, '0')}:${String(sm).padStart(2, '0')}`,
    });
  }
  return parsed;
}

export function getEateryOpenStatus(
  eatery: Pick<Eatery, 'openingHours'>,
  date: Date = new Date()
): EateryOpenStatus {
  if (eatery.openingHours?.toLowerCase().includes('đóng cửa vĩnh viễn')) {
    return {
      isOpen: false,
      isClosingSoon: false,
      nextOpenLabel: 'Đã đóng cửa vĩnh viễn',
      statusLabel: 'Đã đóng cửa',
    };
  }
  const nowMin = date.getHours() * 60 + date.getMinutes();
  const parsed = parseOpeningRanges(eatery.openingHours);

  if (parsed.length === 0) {
    return { isOpen: true, isClosingSoon: false, statusLabel: 'Đang mở' };
  }

  for (const range of parsed) {
    if (nowMin >= range.startMin && nowMin < range.endMin) {
      const minutesUntilClose = range.endMin - nowMin;
      const isClosingSoon = minutesUntilClose <= 30;
      return {
        isOpen: true,
        isClosingSoon,
        minutesUntilClose,
        statusLabel: isClosingSoon ? 'Sắp đóng' : 'Đang mở',
      };
    }
    if (range.endMin > 24 * 60 && nowMin + 24 * 60 < range.endMin) {
      const minutesUntilClose = range.endMin - (nowMin + 24 * 60);
      const isClosingSoon = minutesUntilClose <= 30;
      return {
        isOpen: true,
        isClosingSoon,
        minutesUntilClose,
        statusLabel: isClosingSoon ? 'Sắp đóng' : 'Đang mở',
      };
    }
  }

  const upcomingToday = parsed
    .filter((r) => r.startMin > nowMin)
    .sort((a, b) => a.startMin - b.startMin)[0];
  const earliest = [...parsed].sort((a, b) => a.startMin - b.startMin)[0];
  const nextLabel = upcomingToday
    ? `Mở lại ${upcomingToday.startLabel}`
    : earliest
    ? `Mở từ ${earliest.startLabel}`
    : undefined;

  return {
    isOpen: false,
    isClosingSoon: false,
    nextOpenLabel: nextLabel,
    statusLabel: 'Đã đóng cửa',
  };
}

export function isEateryOpenAtTime(eatery: Eatery, date: Date = new Date()): boolean {
  return getEateryOpenStatus(eatery, date).isOpen;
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
  foodImages?: string[];
  menuImages?: string[];
  isSponsoredCombo?: boolean;
  comboText?: string;
  hasWarningAlert?: boolean;
  warningNote?: string;
  isCommunityAdded?: boolean;
  authorUid?: string;
  verificationStatus?: EateryVerificationStatus;
  moderationNote?: string;
}

export type UserAffiliation = 'FTU' | 'DAV' | 'VYA' | 'Khách tự do';
export type UserRole = 'user' | 'admin' | 'main_admin';
export type EateryVerificationStatus = 'pending' | 'verified' | 'rejected';
export type AccountStatus = 'active' | 'muted' | 'banned';
export type FlagStatus = 'open' | 'resolved' | 'dismissed';

export const MAIN_ADMIN_EMAIL = 'ngkhanh4869@gmail.com';
export const ADMIN_EMAIL = MAIN_ADMIN_EMAIL;

export function isMainAdminEmail(email?: string | null): boolean {
  return Boolean(email && email.toLowerCase() === MAIN_ADMIN_EMAIL);
}

export function isAdminEmail(email?: string | null): boolean {
  return isMainAdminEmail(email);
}

export interface ManagedUserProfile {
  uid: string;
  affiliation: UserAffiliation;
  displayName: string;
  email: string;
  photoURL?: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAtText: string;
}

export interface FlagReport {
  id: string;
  targetType: 'eatery' | 'review';
  targetId: string;
  eateryId: string;
  targetTitle: string;
  reason: string;
  reporterUid: string;
  reporterName: string;
  reporterEmail?: string;
  status: FlagStatus;
  adminNote?: string;
  createdAtText: string;
}

export const WALK_MINUTE_OPTIONS: { value: number; label: string }[] = [
  ...Array.from({ length: 15 }, (_, idx) => ({
    value: idx + 1,
    label: `${idx + 1} phút`,
  })),
  { value: 16, label: 'Trên 15 phút' },
];

export function formatWalkMinutesLabel(minutes: number): string {
  if (minutes >= 16) return 'Trên 15 phút';
  return `${minutes} phút`;
}

export interface ReviewItem {
  id: string;
  eateryId: string;
  authorUid: string;
  authorName: string;
  campus: 'FTU' | 'DAV' | 'VYA' | 'Khách tự do' | 'Khác';
  isStudentVerified: boolean;
  hygieneRating: number;
  speedRating: number;
  overallRating: number;
  confirmedAC: boolean;
  recommendedDish?: string;
  comment: string;
  isWarning: boolean;
  walkFromGate?: CampusId;
  estimatedWalkMinutes?: number;
  photos?: string[];
  helpfulCount: number;
  createdAtText: string;
  isSeed?: boolean;
}

export type CrowdVoteLevel = 'Vắng khách' | 'Đông vừa' | 'Quá tải';

export interface CrowdVoteCounts {
  'Vắng khách': number;
  'Đông vừa': number;
  'Quá tải': number;
}

export interface CrowdCheckin {
  id: string;
  eateryId: string;
  authorUid: string;
  authorName: string;
  campus: UserAffiliation;
  busyLevel: CrowdVoteLevel;
  createdAtMs: number;
  counts?: CrowdVoteCounts;
  totalVotes?: number;
  dominantPct?: number;
  votesByUid?: Record<string, CrowdVoteLevel>;
}

export const LIVE_CHECKIN_TTL_MS = 45 * 60 * 1000;

export function getEffectiveEateryBusyness(
  eatery: Eatery,
  selectedHour: number,
  deviceDefaultHour: number,
  liveCheckin: CrowdCheckin | undefined,
  nowMs: number = Date.now()
): {
  level: BusyLevel;
  isLive: boolean;
  minutesAgo?: number;
  remainingMinutes?: number;
  checkin?: CrowdCheckin;
  counts?: CrowdVoteCounts;
  totalVotes?: number;
  dominantPct?: number;
  votesByUid?: Record<string, CrowdVoteLevel>;
} {
  if (
    selectedHour === deviceDefaultHour &&
    liveCheckin &&
    liveCheckin.createdAtMs > 0 &&
    nowMs - liveCheckin.createdAtMs <= LIVE_CHECKIN_TTL_MS
  ) {
    const elapsedMs = Math.max(0, nowMs - liveCheckin.createdAtMs);
    const minutesAgo = Math.floor(elapsedMs / 60000);
    const remainingMinutes = Math.max(1, Math.ceil((LIVE_CHECKIN_TTL_MS - elapsedMs) / 60000));
    const counts: CrowdVoteCounts = liveCheckin.counts ?? {
      'Vắng khách': liveCheckin.busyLevel === 'Vắng khách' ? 1 : 0,
      'Đông vừa': liveCheckin.busyLevel === 'Đông vừa' ? 1 : 0,
      'Quá tải': liveCheckin.busyLevel === 'Quá tải' ? 1 : 0,
    };
    const totalVotes =
      liveCheckin.totalVotes ??
      counts['Vắng khách'] + counts['Đông vừa'] + counts['Quá tải'];
    const dominantPct =
      liveCheckin.dominantPct ??
      (totalVotes > 0 ? Math.round((counts[liveCheckin.busyLevel] / totalVotes) * 100) : 100);
    return {
      level: liveCheckin.busyLevel,
      isLive: true,
      minutesAgo,
      remainingMinutes,
      checkin: liveCheckin,
      counts,
      totalVotes,
      dominantPct,
      votesByUid: liveCheckin.votesByUid,
    };
  }
  return {
    level: getEateryBusynessAtHour(eatery, selectedHour),
    isLive: false,
  };
}

export function computeCoordsFromMapPoint(mapX: number, mapY: number): {
  lat: number;
  lng: number;
  walkMinutes: Record<CampusId, number>;
} {
  const clampedX = Math.max(6, Math.min(94, Math.round(mapX)));
  const clampedY = Math.max(6, Math.min(94, Math.round(mapY)));

  // Linear anchor calibrated to FTU (30,41) -> DAV (55,49) -> VYA (77,60)
  const lng = Number((105.80541 + (clampedX - 30) * 0.0000795).toFixed(5));
  const lat = Number((21.02323 - (clampedY - 41) * 0.0000778).toFixed(5));

  const distWalk = (gx: number, gy: number) => {
    const d = Math.hypot(clampedX - gx, clampedY - gy);
    return Math.max(1, Math.min(15, Math.round(1 + d / 8.2)));
  };

  return {
    lat,
    lng,
    walkMinutes: {
      FTU: distWalk(30, 41),
      DAV: distWalk(55, 49),
      VYA: distWalk(77, 60),
    },
  };
}

export function mapPointFromLatLng(lat: number, lng: number): {
  mapX: number;
  mapY: number;
  isWithinChuaLang: boolean;
} {
  const rawX = 30 + (lng - 105.80541) / 0.0000795;
  const rawY = 41 - (lat - 21.02323) / 0.0000778;
  const isWithinChuaLang = rawX >= -25 && rawX <= 125 && rawY >= -25 && rawY <= 125;
  return {
    mapX: Math.max(6, Math.min(94, Math.round(rawX))),
    mapY: Math.max(6, Math.min(94, Math.round(rawY))),
    isWithinChuaLang,
  };
}

export function inferZoneAndAddressFromMapPoint(
  mapX: number,
  mapY: number
): { areaZone: AreaZone; suggestedAddress: string } {
  if (mapX <= 38 && mapY <= 46) {
    return {
      areaZone: 'Ngõ 91 - Cạnh FTU',
      suggestedAddress: 'Khu vực Ngõ 91 Chùa Láng (gần FTU)',
    };
  }
  if (mapX >= 64 && mapY <= 52) {
    return {
      areaZone: 'Ngõ 59 - Gần KTX VYA',
      suggestedAddress: 'Khu vực Ngõ 59 Chùa Láng (gần VYA)',
    };
  }
  if (mapX >= 42 && mapX <= 65 && mapY >= 36 && mapY <= 58) {
    return {
      areaZone: 'Cổng & Cạnh DAV',
      suggestedAddress: 'Gần Cổng Học viện Ngoại giao, Phố Chùa Láng',
    };
  }
  if (mapX >= 66 && mapY > 52) {
    return {
      areaZone: 'Ngõ 59 - Gần KTX VYA',
      suggestedAddress: 'Gần Cổng Học viện Thanh thiếu niên, Chùa Láng',
    };
  }
  return {
    areaZone: 'Mặt đường Chùa Láng',
    suggestedAddress: 'Mặt đường Phố Chùa Láng, Đống Đa',
  };
}

export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

export function findMatchedMenuDish(eatery: Eatery, rawQuery: string): string | null {
  const q = normalizeSearchText(rawQuery);
  if (!q) return null;
  if (normalizeSearchText(eatery.name).includes(q)) return null;

  for (const item of eatery.menuItems) {
    const itemText = normalizeSearchText(`${item.name} ${item.note || ''}`);
    if (itemText.includes(q)) {
      const priceStr =
        item.price === 0 ? 'Miễn phí' : `${Math.round(item.price / 1000)}k`;
      return `${item.name} (${priceStr})`;
    }
  }

  if (normalizeSearchText(eatery.signatureDish).includes(q)) {
    return eatery.signatureDish;
  }

  return null;
}

export function estimateBreakTimeFit(
  eatery: Eatery,
  campus: CampusId,
  breakMinutes: number
): {
  walkOneWay: number;
  walkRoundTrip: number;
  prepAndEatMinutes: number;
  totalMinutes: number;
  fits: boolean;
} {
  const rawWalk = eatery.walkMinutes[campus];
  const walkOneWay = rawWalk >= 16 ? 18 : rawWalk;
  const walkRoundTrip = walkOneWay * 2;
  const prepAndEatMinutes = eatery.isFastTakeaway
    ? eatery.speedScore >= 4.4
      ? 7
      : 10
    : eatery.speedScore >= 4.4
    ? 15
    : eatery.speedScore >= 4.0
    ? 19
    : 24;
  const totalMinutes = walkRoundTrip + prepAndEatMinutes;
  const fits = breakMinutes >= 60 ? true : totalMinutes <= breakMinutes;
  return {
    walkOneWay,
    walkRoundTrip,
    prepAndEatMinutes,
    totalMinutes,
    fits,
  };
}

function normalizeVietnameseForGeo(input: string): string {
  return normalizeSearchText(input);
}

export function inferMapPointFromAddress(
  address: string,
  areaZone: AreaZone
): { mapX: number; mapY: number; matchedHint: string } {
  const norm = normalizeVietnameseForGeo(address);
  const houseMatch = norm.match(/(?:so\s*|nha\s*|#)?(\d{1,3})/);
  const houseNum = houseMatch ? Number(houseMatch[1]) : null;

  if (norm.includes('ngo 91') || norm.includes('ngach 91') || norm.includes('91 chua lang')) {
    const depthOffset = houseNum ? Math.min(18, Math.round((houseNum % 40) * 0.45)) : 8;
    return { mapX: 25, mapY: Math.max(12, 37 - depthOffset), matchedHint: 'Ngõ 91 Chùa Láng' };
  }
  if (norm.includes('ngo 59') || norm.includes('ngach 59') || norm.includes('59 chua lang')) {
    const depthOffset = houseNum ? Math.min(18, Math.round((houseNum % 40) * 0.45)) : 8;
    return { mapX: 70, mapY: Math.max(12, 46 - depthOffset), matchedHint: 'Ngõ 59 Chùa Láng' };
  }
  if (norm.includes('ngo 84') || norm.includes('84 chua lang')) {
    return { mapX: 39, mapY: 63, matchedHint: 'Ngõ 84 Chùa Láng' };
  }
  if (norm.includes('ngo 185') || norm.includes('185 chua lang') || norm.includes('ngo 157')) {
    return { mapX: 14, mapY: 34, matchedHint: 'Đầu phố hướng Đường Láng' };
  }
  if (norm.includes('ho lang')) {
    return { mapX: 14, mapY: 75, matchedHint: 'Khu vực Hồ Láng' };
  }
  if (norm.includes('phao dai lang')) {
    return { mapX: 46, mapY: 78, matchedHint: 'Pháo Đài Láng' };
  }
  if (norm.includes('nguyen chi thanh')) {
    return { mapX: 88, mapY: 42, matchedHint: 'Gần Nguyễn Chí Thanh' };
  }
  if (norm.includes('huynh thuc khang')) {
    return { mapX: 90, mapY: 26, matchedHint: 'Gần Huỳnh Thúc Kháng' };
  }
  if (norm.includes('ftu') || norm.includes('ngoai thuong')) {
    return { mapX: 30, mapY: 38, matchedHint: 'Cạnh ĐH Ngoại thương' };
  }
  if (norm.includes('dav') || norm.includes('ngoai giao')) {
    return { mapX: 55, mapY: 45, matchedHint: 'Cạnh HV Ngoại giao' };
  }
  if (norm.includes('vya') || norm.includes('thanh thieu nien') || norm.includes('ktx')) {
    return { mapX: 76, mapY: 56, matchedHint: 'Gần KTX VYA' };
  }

  // Estimate along Phố Chùa Láng by street number (1 near VYA -> 185 toward Đường Láng)
  const streetNumMatch = norm.match(/(?:so\s*)?(\d{1,3})\s*(?:pho\s*)?chua lang/);
  if (streetNumMatch) {
    const num = Math.max(1, Math.min(200, Number(streetNumMatch[1])));
    const mapX = Math.max(10, Math.min(86, Math.round(82 - (num / 185) * 68)));
    const roadY = Math.round(44 + (mapX / 100) * 14);
    const sideOffset = num % 2 === 0 ? 4 : -4;
    return {
      mapX,
      mapY: Math.max(12, Math.min(88, roadY + sideOffset)),
      matchedHint: `Số ${num} Phố Chùa Láng`,
    };
  }

  if (areaZone === 'Ngõ 91 - Cạnh FTU') {
    return { mapX: 25, mapY: 28, matchedHint: 'Khu vực Ngõ 91 - FTU' };
  }
  if (areaZone === 'Cổng & Cạnh DAV') {
    return { mapX: 54, mapY: 44, matchedHint: 'Khu vực Cổng DAV' };
  }
  if (areaZone === 'Ngõ 59 - Gần KTX VYA') {
    return { mapX: 71, mapY: 38, matchedHint: 'Khu vực Ngõ 59 - VYA' };
  }
  return { mapX: 46, mapY: 55, matchedHint: 'Mặt đường Chùa Láng' };
}

export interface CampusGate {
  id: CampusId;
  shortName: string;
  fullName: string;
  address: string;
  logoUrl: string;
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
    logoUrl: '/assets/logos/ftu.png',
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
    logoUrl: '/assets/logos/dav.png',
    lat: 21.02267,
    lng: 105.80758,
    mapX: 55,
    mapY: 49,
  },
  VYA: {
    id: 'VYA',
    shortName: 'Cổng VYA',
    fullName: 'Học viện Thanh thiếu niên (VYA)',
    address: '3 P. Chùa Láng (cổng chính: 58 Nguyễn Chí Thanh), Đống Đa, Hà Nội',
    logoUrl: '/assets/logos/vya.png',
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
    name: 'Bánh Canh Ghẹ - Bún Thái (Bếp Nhà Dứa)',
    category: 'Bún & Phở',
    address: 'Số 4 Ngõ 91 Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '08:30 – 19:30',
    focusNote: 'Bún Thái hải sản, bánh canh ghẹ, cơm & bánh mì cà ri trong phòng điều hòa mát',
    priceMin: 45000,
    priceMax: 65000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02338,
    lng: 105.80495,
    mapX: 23,
    mapY: 31,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.2,
    speedScore: 4.2,
    overallScore: 4.2,
    reviewCount: 100,
    signatureDish: 'Bún Thái Hải Sản / Bánh Canh Ghẹ · 55k',
    menuItems: [
      { name: 'Bún Thái hải sản chua cay', price: 55000, note: 'Món bán chạy nhất' },
      { name: 'Bánh canh ghẹ đầy đủ', price: 55000, note: 'Có điều hòa ngồi mát' },
      { name: 'Cơm cà ri', price: 48000 },
      { name: 'Bánh mì cà ri', price: 45000 },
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
    name: 'Bánh Mì One One Doner Kebab',
    category: 'Bánh mì & Ăn nhanh',
    address: '87 P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '06:00 – 21:30',
    focusNote: 'Doner Kebab công thức Đức ngay sát FTU (44m), thịt nướng lò thái mỏng cay nồng (SĐT: 0977 696 523 · Email: oneonekebab@gmail.com · FB: facebook.com/banhmioneone/)',
    priceMin: 18000,
    priceMax: 28000,
    walkMinutes: { FTU: 1, DAV: 4, VYA: 7 },
    lat: 21.02315,
    lng: 105.80568,
    mapX: 34,
    mapY: 50,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.5,
    speedScore: 4.9,
    overallScore: 4.5,
    reviewCount: 100,
    signatureDish: 'Bánh Mì Doner Kebab Thịt Nướng · 20k',
    menuItems: [
      { name: 'Bánh mì Doner Kebab truyền thống', price: 20000, note: 'Lấy ngay trong 2 phút' },
      { name: 'Bánh mì Kebab thêm thịt + phô mai', price: 28000 },
      { name: 'Trà chanh tươi', price: 10000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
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
  {
    id: 'bo-anh-loi',
    name: 'Bơ Anh Lợi (Kem bơ Anh Lợi)',
    category: 'Chè & Đồ uống',
    address: 'Số 113 Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 22:00',
    focusNote: 'Kem bơ Đà Lạt, kem bơ ốc quế & bơ già dừa non mát lạnh gần FTU',
    priceMin: 15000,
    priceMax: 50000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 6 },
    lat: 21.02183,
    lng: 105.80597,
    mapX: 37,
    mapY: 59,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.6,
    speedScore: 4.7,
    overallScore: 4.6,
    reviewCount: 34,
    signatureDish: 'Kem Bơ Đặc Biệt · 35k',
    menuItems: [
      { name: 'Kem bơ đặc biệt', price: 35000, note: 'Món bán chạy nhất' },
      { name: 'Kem bơ sầu riêng', price: 45000 },
      { name: 'Kem bơ ốc quế', price: 25000 },
      { name: 'Bơ già dừa non', price: 35000 },
      { name: 'Chè bơ Đăk Lăk', price: 35000 },
      { name: 'Sinh tố bơ', price: 35000 },
      { name: 'Cà phê nâu đá', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/kem_bo.jpg',
  },
  {
    id: 'nem-nuong-tam-viet',
    name: 'Nem Nướng Nha Trang Tâm Việt',
    category: 'Bún & Phở',
    address: 'Số 10 Ngõ 121 Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 13:45 · 15:15 – 21:00',
    focusNote: 'Nem nướng Nha Trang, bún trộn & bánh tráng cuốn thịt heo nước chấm sánh',
    priceMin: 20000,
    priceMax: 65000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 7 },
    lat: 21.02237,
    lng: 105.80493,
    mapX: 24,
    mapY: 52,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 3.7,
    speedScore: 3.8,
    overallScore: 3.6,
    reviewCount: 86,
    signatureDish: 'Nem Nướng Nha Trang · 47k',
    menuItems: [
      { name: 'Nem nướng Nha Trang suất đầy đủ', price: 47000, note: 'Món bán chạy nhất' },
      { name: 'Bún trộn nem nướng', price: 45000 },
      { name: 'Bánh tráng cuốn thịt heo', price: 50000 },
      { name: 'Thịt nem nướng thêm', price: 20000 },
      { name: 'Trà tắc / Trà chanh', price: 16000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/nem_nuong.jpg',
  },
  {
    id: 'komto-com-ga',
    name: 'KOMTO - Cơm Gà & Cơm Tô Quảng Đông',
    category: 'Cơm & Xôi',
    address: 'Số 121/2 Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '10:00 – 20:00',
    focusNote: 'Cơm gà giòn sốt Thái, cơm sườn cốt lết & cơm tô Quảng Đông gần cổng FTU',
    priceMin: 40000,
    priceMax: 55000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 7 },
    lat: 21.02300,
    lng: 105.80469,
    mapX: 21,
    mapY: 44,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 2.8,
    speedScore: 3.6,
    overallScore: 2.6,
    reviewCount: 66,
    signatureDish: 'Cơm Gà Giòn Sốt Thái · 49k',
    menuItems: [
      { name: 'Cơm gà giòn sốt Thái', price: 49000, note: 'Món bán chạy nhất' },
      { name: 'Cơm đùi gà giòn sốt mật ong', price: 49000 },
      { name: 'Cơm gà Quế Lâm', price: 45000 },
      { name: 'Cơm sườn cốt lết', price: 48000 },
      { name: 'Cơm tô Quảng Đông', price: 52000 },
      { name: 'Cơm gà nướng trứng lốc xoáy', price: 55000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/com_ga.jpg',
  },
  {
    id: 'bun-dau-ngo-185',
    name: 'Bún Đậu Mắm Tôm Ngõ 185 Chùa Láng',
    category: 'Bún & Phở',
    address: 'Số 33 Ngõ 185 Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 20:30',
    focusNote: 'Mẹt bún đậu bình dân chả cốm, thịt luộc, đậu rán giòn giá sinh viên',
    priceMin: 30000,
    priceMax: 35000,
    walkMinutes: { FTU: 7, DAV: 10, VYA: 13 },
    lat: 21.02455,
    lng: 105.80390,
    mapX: 11,
    mapY: 24,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 4.0,
    speedScore: 4.2,
    overallScore: 4.1,
    reviewCount: 0,
    signatureDish: 'Bún Đậu Đầy Đủ Thập Cẩm · 35k',
    menuItems: [
      { name: 'Bún đậu cơ bản', price: 25000 },
      { name: 'Bún đậu thịt luộc / chả cốm', price: 30000 },
      { name: 'Bún đậu đầy đủ thập cẩm', price: 35000, note: 'Suất bán chạy nhất' },
      { name: 'Trà quất', price: 10000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_dau_mam_tom.jpg',
  },
  {
    id: 'milks-coffee-milo-dam',
    name: "Milk's Coffee & Tea (Milo Dầm Trân Châu)",
    category: 'Chè & Đồ uống',
    address: 'Số 93 Chùa Láng, Đống Đa',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '08:00 – 23:00',
    focusNote: 'Milo dầm full topping trân châu, trà sữa & cà phê cốt dừa mở muộn',
    priceMin: 22000,
    priceMax: 55000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 6 },
    lat: 21.02362,
    lng: 105.80605,
    mapX: 38,
    mapY: 36,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 3.9,
    speedScore: 4.3,
    overallScore: 3.7,
    reviewCount: 11,
    signatureDish: 'Milo Dầm Full Topping · 40k',
    menuItems: [
      { name: 'Milo dầm full topping', price: 40000, note: 'Món bán chạy nhất' },
      { name: 'Milo dầm khổng lồ 1000ml', price: 55000 },
      { name: 'Trà sữa Nhài / Ô long', price: 22000 },
      { name: 'Sữa tươi trân châu đường đen', price: 40000 },
      { name: 'Cà phê cốt dừa', price: 45000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/milo_dam.jpg',
  },
  {
    id: 'tra-dau-anh-beo',
    name: 'Trà Dâu Đông Du Anh Béo',
    category: 'Chè & Đồ uống',
    address: 'Số 8 Ngõ 91 Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '09:00 – 22:00',
    focusNote: 'Trà dâu Đông Du, trà ổi hồng, trà xoài & panna cotta đầu ngõ 91 FTU',
    priceMin: 20000,
    priceMax: 35000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02432,
    lng: 105.80557,
    mapX: 32,
    mapY: 27,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.1,
    speedScore: 4.5,
    overallScore: 4.0,
    reviewCount: 24,
    signatureDish: 'Trà Dâu Đông Du · 30k',
    menuItems: [
      { name: 'Trà dâu Đông Du', price: 30000, note: 'Món bán chạy nhất' },
      { name: 'Trà ổi hồng', price: 28000 },
      { name: 'Trà xoài', price: 28000 },
      { name: 'Hồng trà sữa kem dẻo', price: 32000 },
      { name: 'Trà bưởi hồng', price: 30000 },
      { name: 'Panna Cotta', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/tra_dau.jpg',
  },
  {
    id: 'cha-ba-lua-banh-mi-muoi-ot',
    name: 'Chà Bá Lửa - Bánh Mì Nướng Muối Ớt',
    category: 'Bánh mì & Ăn nhanh',
    address: 'Số 44/59 Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '08:00 – 23:00',
    focusNote: 'Bánh mì nướng muối ớt chuẩn Sài Gòn sốt bơ chà bông, mở xuyên tối (SĐT: 0964 358 879)',
    priceMin: 25000,
    priceMax: 50000,
    walkMinutes: { FTU: 3, DAV: 4, VYA: 4 },
    lat: 21.02471,
    lng: 105.80795,
    mapX: 62,
    mapY: 22,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.9,
    speedScore: 4.4,
    overallScore: 3.9,
    reviewCount: 159,
    signatureDish: 'Bánh Mì Nướng Muối Ớt Truyền Thống · 25k',
    menuItems: [
      { name: 'Bánh mì nướng muối ớt truyền thống', price: 25000, note: 'Món bán chạy nhất' },
      { name: 'Bánh mì sốt bơ chà bông', price: 30000 },
      { name: 'Bánh mì mix 2 vị đầy đủ', price: 50000 },
      { name: 'Chân gà sốt Thái', price: 35000 },
      { name: 'Trà tắc', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/banh_mi_muoi_ot.jpg',
  },
  {
    id: 'mi-chua-cay-6-phu-nu',
    name: 'Mì Chua Cay 6 Phụ Nữ',
    category: 'Mì & Quán ngồi',
    address: 'Số 10 Ngách 91/4 Chùa Láng',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '08:30 – 19:30',
    focusNote: 'Mì chua cay, mì gà tần, bún bò trộn & cơm rang dương châu trong ngách 91/4',
    priceMin: 35000,
    priceMax: 65000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02502,
    lng: 105.80493,
    mapX: 24,
    mapY: 18,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 3.6,
    speedScore: 3.8,
    overallScore: 3.5,
    reviewCount: 46,
    signatureDish: 'Mì Chua Cay Thập Cẩm · 45k',
    menuItems: [
      { name: 'Mì chua cay thập cẩm', price: 45000, note: 'Món bán chạy nhất' },
      { name: 'Mì gà tần', price: 50000 },
      { name: 'Bún bò trộn', price: 45000 },
      { name: 'Cơm rang dương châu', price: 40000 },
      { name: 'Mì lẩu Thái Tomyum', price: 55000 },
      { name: 'Mì trộn viên chiên', price: 45000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/mi_chua_cay.jpg',
  },
  {
    id: 'te-te-chicken',
    name: 'Tê Tê Chicken',
    category: 'Mì & Quán ngồi',
    address: 'Số 8 Ngõ 91 Chùa Láng, Đống Đa',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '10:00 – 22:00',
    focusNote: 'Gà rán Hàn Quốc sốt kem hành, phô mai, mì lạnh & tokbokki ngồi nhóm',
    priceMin: 35000,
    priceMax: 200000,
    walkMinutes: { FTU: 2, DAV: 5, VYA: 8 },
    lat: 21.02494,
    lng: 105.80605,
    mapX: 38,
    mapY: 19,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 2.9,
    speedScore: 2.8,
    overallScore: 2.4,
    reviewCount: 304,
    signatureDish: 'Gà Rán Sốt Kem Hành · 65k',
    menuItems: [
      { name: 'Gà rán sốt kem hành', price: 65000, note: 'Món bán chạy nhất' },
      { name: 'Gà rán phô mai', price: 69000 },
      { name: 'Gà cốc cá nhân', price: 49000 },
      { name: 'Đĩa gà không xương nhóm', price: 149000 },
      { name: 'Mì lạnh Hàn Quốc', price: 68000 },
      { name: 'Tokbokki sốt kem hồng', price: 90000 },
      { name: 'Kimbap', price: 51000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/ga_ran_han_quoc.jpg',
  },
  {
    id: 'htx-thit-xien-hoang-duc',
    name: 'HTX Thịt Xiên Nướng Hoàng Đức',
    category: 'Bánh mì & Ăn nhanh',
    address: '55 P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '11:00 – 13:00 · 16:00 – 19:30',
    focusNote: 'Thịt xiên nướng Chùa Láng, lạp xưởng, dồi sụn, nộm bò đu đủ & trà (T7–CN trưa tới 13:30 · SĐT: 0903 430 034)',
    priceMin: 14000,
    priceMax: 35000,
    walkMinutes: { FTU: 4, DAV: 2, VYA: 6 },
    lat: 21.02183,
    lng: 105.80811,
    mapX: 64,
    mapY: 59,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.2,
    speedScore: 4.5,
    overallScore: 4.2,
    reviewCount: 576,
    signatureDish: 'Thịt Xiên Nướng · ~16k/xiên',
    menuItems: [
      { name: 'Thịt xiên nướng', price: 16000, note: 'Giá tham khảo mới nhất' },
      { name: 'Lạp xưởng nướng', price: 14000 },
      { name: 'Dồi sụn nướng', price: 14000 },
      { name: 'Gà xiên que', price: 15000 },
      { name: 'Sụn non nướng', price: 20000 },
      { name: 'Bún trộn thịt nướng / Nộm bò đu đủ', price: 30000 },
      { name: 'Trà chanh / Trà đào / Trà quất', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/thit_xien_nuong.jpg',
  },
  {
    id: 'bun-do-chua-lang',
    name: 'Bún Đỏ Chùa Láng',
    category: 'Bún & Phở',
    address: '6 Ngõ 185 P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '08:30 – 14:00 · 16:30 – 22:00',
    focusNote: 'Bún đỏ đặc sản Buôn Mê Thuột, sợi to dai nhuộm dầu điều, topping giò, riêu tôm, trứng cút lộn, tóp mỡ',
    priceMin: 35000,
    priceMax: 45000,
    walkMinutes: { FTU: 6, DAV: 8, VYA: 12 },
    lat: 21.02370,
    lng: 105.80382,
    mapX: 10,
    mapY: 35,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.3,
    speedScore: 4.3,
    overallScore: 4.3,
    reviewCount: 40,
    signatureDish: 'Bún Đỏ Đầy Đủ · 35k',
    menuItems: [
      { name: 'Bún đỏ đầy đủ', price: 35000, note: 'Giò, riêu tôm, trứng cút lộn, tóp mỡ, rau muống' },
      { name: 'Bún đỏ bát đặc biệt', price: 45000 },
      { name: 'Gọi thêm topping', price: 10000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_do.jpg',
  },
  {
    id: 'tahu-ngon-day-roi',
    name: 'Ơn giời! Tahu-Ngon Đây rồi',
    category: 'Chè & Đồ uống',
    address: '157B P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '08:00 – 23:00',
    focusNote: 'Tàu hũ tươi từ đậu tương hữu cơ, chè xoài, caramel cốt dừa & hoa quả dầm, không gian thoáng',
    priceMin: 20000,
    priceMax: 40000,
    walkMinutes: { FTU: 4, DAV: 6, VYA: 10 },
    lat: 21.02222,
    lng: 105.80398,
    mapX: 12,
    mapY: 54,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.8,
    speedScore: 4.6,
    overallScore: 4.9,
    reviewCount: 2200,
    signatureDish: 'Tàu Hũ Xoài · ~30k',
    menuItems: [
      { name: 'Tàu hũ truyền thống', price: 20000 },
      { name: 'Tàu hũ xoài', price: 30000, note: 'Món bán chạy nhất' },
      { name: 'Tàu hũ caramel cốt dừa', price: 35000 },
      { name: 'Chè xoài / Hoa quả dầm', price: 40000 },
      { name: 'Topping thêm', price: 7000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/tau_hu.jpg',
  },
  {
    id: 'nha-hang-phuong-nam',
    name: 'Nhà Hàng Phương Nam',
    category: 'Mì & Quán ngồi',
    address: '2 Ngõ 69 Chùa Láng',
    areaZone: 'Cổng & Cạnh DAV',
    openingHours: '08:00 – 22:00',
    focusNote: 'Món Việt miền Nam ấm cúng sát cổng DAV: lẩu cá kèo, cá thòi lòi nướng, thịt quay cuốn bánh tráng',
    priceMin: 60000,
    priceMax: 250000,
    walkMinutes: { FTU: 3, DAV: 1, VYA: 7 },
    lat: 21.02346,
    lng: 105.80708,
    mapX: 51,
    mapY: 38,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 4.3,
    speedScore: 3.8,
    overallScore: 4.2,
    reviewCount: 536,
    signatureDish: 'Lẩu Cá Kèo / Cá Thòi Lòi Nướng · 60k–250k/người',
    menuItems: [
      { name: 'Thịt quay cuốn bánh tráng', price: 140000 },
      { name: 'Cá thòi lòi nướng', price: 150000, note: 'Phù hợp đi nhóm' },
      { name: 'Lẩu cá kèo (nồi)', price: 250000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/lau_ca_keo.jpg',
  },
  {
    id: 'mr-tuktuk-chua-lang',
    name: 'Mr.TukTuk - Nhà hàng Thái',
    category: 'Mì & Quán ngồi',
    address: '57 P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: 'Đã đóng cửa vĩnh viễn',
    focusNote: 'Quán Thái cũ tại 57 Chùa Láng — hiện ghi nhận đã đóng cửa vĩnh viễn trên bản đồ',
    priceMin: 96000,
    priceMax: 312000,
    walkMinutes: { FTU: 4, DAV: 2, VYA: 6 },
    lat: 21.02167,
    lng: 105.80716,
    mapX: 52,
    mapY: 61,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 3.7,
    speedScore: 3.2,
    overallScore: 3.7,
    reviewCount: 176,
    signatureDish: 'Pad Thái Gà/Bò · ~124k (Quán đã đóng cửa)',
    menuItems: [
      { name: 'Xôi thịt xiên', price: 107000 },
      { name: 'Pad Thái gà/bò', price: 124000 },
      { name: 'Pad Thái hải sản', price: 135000 },
      { name: 'Đảo sườn', price: 312000 },
      { name: 'Đồ uống Thái', price: 60000, note: '53.000đ – 75.000đ' },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/pad_thai.jpg',
    hasWarningAlert: true,
    warningNote: 'Đã đóng cửa vĩnh viễn (cập nhật theo Google Maps).',
  },
  {
    id: 'nuong-lang',
    name: 'Nướng Láng',
    category: 'Mì & Quán ngồi',
    address: '36 Huỳnh Thúc Kháng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '16:00 – 00:00',
    focusNote: 'Quán nướng vỉa hè/ngồi nhóm gần khu Chùa Láng (cách ~10–15p đi bộ), mở tới nửa đêm',
    priceMin: 100000,
    priceMax: 200000,
    walkMinutes: { FTU: 14, DAV: 12, VYA: 10 },
    lat: 21.02424,
    lng: 105.81002,
    mapX: 88,
    mapY: 28,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 4.0,
    speedScore: 3.7,
    overallScore: 4.0,
    reviewCount: 530,
    signatureDish: 'Combo Nướng Than / Bơ · 100k–200k/người',
    menuItems: [
      { name: 'Set nướng bò, nầm, gà bơ', price: 150000, note: '100k–200k/người' },
      { name: 'Set nướng hải sản (mực, tôm)', price: 185000 },
      { name: 'Lẩu thập cẩm', price: 200000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/nuong_lang.jpg',
  },
  {
    id: 'bun-bo-hue-ngu-uyen',
    name: 'Bún Bò Huế Ngự Uyển',
    category: 'Bún & Phở',
    address: '8 P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '06:00 – 22:00',
    focusNote: 'Bún bò Huế đậm đà sát cổng VYA, kèm cuốn thịt nướng, nem lụi, cơm rang mắm tép & bánh bột lọc',
    priceMin: 35000,
    priceMax: 65000,
    walkMinutes: { FTU: 8, DAV: 6, VYA: 1 },
    lat: 21.02113,
    lng: 105.80954,
    mapX: 82,
    mapY: 68,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.7,
    speedScore: 4.4,
    overallScore: 4.8,
    reviewCount: 2300,
    signatureDish: 'Bún Bò Huế · 35k–65k',
    menuItems: [
      { name: 'Bún bò Huế cơ bản', price: 35000, note: 'Mang về thêm ~7.000đ hộp' },
      { name: 'Bún bò Huế đặc biệt đầy đủ', price: 65000 },
      { name: 'Cuốn thịt nướng / Nem lụi', price: 45000 },
      { name: 'Cơm rang mắm tép', price: 45000 },
      { name: 'Bánh bột lọc', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_bo_hue.jpg',
  },
  {
    id: 'kimmari-chua-lang',
    name: 'Kimmari Chicken (Chùa Láng)',
    category: 'Mì & Quán ngồi',
    address: '100 P. Chùa Láng',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '10:00 – 22:30',
    focusNote: 'Gà rán & đồ ăn nhanh Hàn Quốc cực gần cổng FTU, tokbokki, kimmari, có điều hòa & mang đi',
    priceMin: 35000,
    priceMax: 120000,
    walkMinutes: { FTU: 1, DAV: 3, VYA: 8 },
    lat: 21.02416,
    lng: 105.80668,
    mapX: 46,
    mapY: 29,
    hasAC: true,
    isFastTakeaway: true,
    hygieneScore: 4.8,
    speedScore: 4.3,
    overallScore: 4.9,
    reviewCount: 2700,
    signatureDish: 'Gà Rán & Kimmari · 35k–120k',
    menuItems: [
      { name: 'Kimmari (miến cuộn rong biển chiên)', price: 35000 },
      { name: 'Tokbokki truyền thống', price: 55000 },
      { name: 'Gà rán sốt Hàn Quốc', price: 89000 },
      { name: 'Combo gà rán + kimmari', price: 120000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/kimmari_tokbokki.jpg',
  },
  {
    id: 'tina-tran-bistro',
    name: 'Tina Trần Bistro',
    category: 'Chè & Đồ uống',
    address: '45 Ngõ 33 P. Chùa Láng',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '10:00 – 22:00',
    focusNote: 'Ăn vặt & đồ uống sinh viên ngõ 33 Chùa Láng (T2–T6: 10:00–22:00 · T7–CN: 15:00–22:00 · SĐT: 0912 613 262)',
    priceMin: 20000,
    priceMax: 60000,
    walkMinutes: { FTU: 5, DAV: 3, VYA: 5 },
    lat: 21.02323,
    lng: 105.80962,
    mapX: 83,
    mapY: 41,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.2,
    speedScore: 4.2,
    overallScore: 4.2,
    reviewCount: 161,
    signatureDish: 'Bánh Tráng Nướng / Trộn · 20k–60k',
    menuItems: [
      { name: 'Bánh tráng trộn / nướng cơ bản', price: 20000 },
      { name: 'Bánh tráng nướng đầy đủ topping', price: 35000 },
      { name: 'Đồ uống ăn vặt sinh viên', price: 25000, note: '20.000đ – 60.000đ' },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/banh_trang_nuong.jpg',
  },
  {
    id: 'tao-pho-ngo-ngoai-giao',
    name: 'Tào phớ ngõ Ngoại Giao (Hồ Quan Hệ)',
    category: 'Chè & Đồ uống',
    address: 'Ngõ 67 Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Cổng & Cạnh DAV',
    openingHours: '09:00 – 21:00',
    focusNote: 'Quán tào phớ mát lạnh quen thuộc của sinh viên DAV & FTU, chủ quán thân thiện, bán mang đi nhanh',
    priceMin: 5000,
    priceMax: 30000,
    walkMinutes: { FTU: 3, DAV: 1, VYA: 6 },
    lat: 21.02401,
    lng: 105.80756,
    mapX: 57,
    mapY: 31,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.2,
    speedScore: 4.5,
    overallScore: 4.3,
    reviewCount: 0,
    signatureDish: 'Tào Phớ Đặc Biệt · ~15k',
    menuItems: [
      { name: 'Tào phớ truyền thống', price: 10000 },
      { name: 'Tào phớ đặc biệt', price: 15000, note: 'Caramen, trân châu dừa, dừa khô ngọt, thạch găng' },
      { name: 'Xúc xích rán', price: 10000 },
      { name: 'Lạp xưởng', price: 15000 },
      { name: 'Bánh bao', price: 15000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/tao_pho_ngoai_giao.jpg',
  },
  {
    id: 'bap-burger',
    name: 'BẮP Burger',
    category: 'Bánh mì & Ăn nhanh',
    address: '57 Ngõ 82 Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '09:00 – 22:00',
    focusNote: 'Hamburger vỏ mềm nhân đầy đặn, không gian yên tĩnh ngồi nhóm 5–10 người (SĐT: 093 391 83 99 · Giá/giờ tham khảo)',
    priceMin: 25000,
    priceMax: 55000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 8 },
    lat: 21.02105,
    lng: 105.80605,
    mapX: 38,
    mapY: 69,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.0,
    speedScore: 4.2,
    overallScore: 4.0,
    reviewCount: 0,
    signatureDish: 'Hamburger Vỏ Mềm & Trà Sữa',
    menuItems: [
      { name: 'Hamburger các loại', price: 35000, note: 'Cập nhật giá chi tiết từ fanpage' },
      { name: 'Trà sữa / Trà hoa quả / Sữa tươi trân châu', price: 28000 },
      { name: 'Trà chanh / Cà phê', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bap_burger.jpg',
  },
  {
    id: 'che-cam-thach',
    name: 'Chè Cẩm Thạch (Cẩm thạch quán)',
    category: 'Chè & Đồ uống',
    address: 'Số 35, Ngõ 33 P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '10:00 – 23:00',
    focusNote: 'Chè & đồ ngọt thủ công (nước cốt dừa tự nấu mỗi ngày, caramel sạch), có giao hàng & mang đi (SĐT: 0981 251 392)',
    priceMin: 15000,
    priceMax: 35000,
    walkMinutes: { FTU: 5, DAV: 3, VYA: 5 },
    lat: 21.02237,
    lng: 105.81010,
    mapX: 89,
    mapY: 52,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.8,
    speedScore: 3.9,
    overallScore: 3.6,
    reviewCount: 51,
    signatureDish: 'Chè Bưởi / Hoa Quả Dầm / Sữa Chua Mít',
    menuItems: [
      { name: 'Tào phớ / Chè bưởi', price: 18000 },
      { name: 'Chè rau câu', price: 20000 },
      { name: 'Hoa quả dầm / Sữa chua mít', price: 25000 },
      { name: 'Pizza & đồ ăn vặt', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/che_cam_thach.jpg',
  },
  {
    id: 'bep-cua-me',
    name: 'Bếp Của Mẹ (Cơm Vuông, Phở Tròn & Lẩu Nướng)',
    category: 'Cơm & Xôi',
    address: 'Chung cư N01, Ngõ 84 P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '06:00 – 22:00',
    focusNote: 'Quán cơm sinh viên khu ngõ 84, nổi tiếng cơm rang gà BBQ, phở tròn & lẩu nướng (SĐT: 0943 455 986)',
    priceMin: 30000,
    priceMax: 55000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 6 },
    lat: 21.02027,
    lng: 105.80597,
    mapX: 37,
    mapY: 79,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.4,
    speedScore: 3.8,
    overallScore: 3.4,
    reviewCount: 27,
    signatureDish: 'Cơm Rang Gà BBQ / Phở Tròn',
    menuItems: [
      { name: 'Cơm rang các loại', price: 30000, note: 'Giá tham khảo bình dân sinh viên' },
      { name: 'Cơm rang gà BBQ', price: 40000, note: 'Món bán chạy nhất' },
      { name: 'Phở tròn', price: 35000 },
      { name: 'Lẩu nướng sinh viên', price: 55000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/com_rang.jpg',
  },
  {
    id: 'nem-nuong-bep-me-soi',
    name: 'Nem nướng Nha Trang bếp mẹ Sói',
    category: 'Bún & Phở',
    address: '166A P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: 'Đã đóng cửa vĩnh viễn',
    focusNote: 'Cơ sở cũ tại 166A Chùa Láng — hiện ghi nhận đã ngừng hoạt động vĩnh viễn (SĐT cũ: 0916 220 984)',
    priceMin: 30000,
    priceMax: 55000,
    walkMinutes: { FTU: 7, DAV: 9, VYA: 12 },
    lat: 21.02105,
    lng: 105.80374,
    mapX: 9,
    mapY: 69,
    hasAC: false,
    isFastTakeaway: false,
    hygieneScore: 2.7,
    speedScore: 3.0,
    overallScore: 2.7,
    reviewCount: 6,
    signatureDish: 'Nem Nướng Nha Trang (Đã đóng cửa)',
    menuItems: [
      { name: 'Nem nướng Nha Trang', price: 40000, note: 'Quán đã ngừng hoạt động' },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/nem_nuong_soi.jpg',
    hasWarningAlert: true,
    warningNote: 'Đã đóng cửa vĩnh viễn tại 166A Chùa Láng (cập nhật theo Google Maps).',
  },
  {
    id: 'vit-van-dinh-minh-phuong',
    name: 'Nhà Hàng Vịt Vân Đình Minh Phương',
    category: 'Mì & Quán ngồi',
    address: '159 P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 00:00',
    focusNote: 'Vịt cỏ Vân Đình rộng rãi phù hợp ăn nhóm, liên hoan lớp & bữa tối, mở tới nửa đêm (SĐT: 0962 908 386 · FB: facebook.com/KIYNTRAN159)',
    priceMin: 80000,
    priceMax: 200000,
    walkMinutes: { FTU: 5, DAV: 7, VYA: 10 },
    lat: 21.02066,
    lng: 105.80422,
    mapX: 15,
    mapY: 74,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.9,
    speedScore: 3.9,
    overallScore: 3.9,
    reviewCount: 515,
    signatureDish: 'Vịt Nướng Vân Đình',
    menuItems: [
      { name: 'Vịt nướng Vân Đình (nửa con / con)', price: 140000, note: 'Giá tham khảo đi nhóm' },
      { name: 'Vịt om sấu / Các món vịt', price: 160000 },
      { name: 'Bún / Miến vịt', price: 45000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/vit_nuong.jpg',
  },
  {
    id: 'banh-my-chao-phuc-linh',
    name: 'Bánh mỳ chảo Phúc Linh (Cột Điện Quán)',
    category: 'Bánh mì & Ăn nhanh',
    address: '78 P. Chùa Láng, Đống Đa, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '07:30 – 22:00',
    focusNote: 'Bánh mì chảo nóng giòn sốt đậm đà, phục vụ nhanh (SĐT: 0917 755 164 / 0986 998 239 · Cần kiểm chứng biển hiệu Cột Điện / Phúc Linh)',
    priceMin: 25000,
    priceMax: 55000,
    walkMinutes: { FTU: 2, DAV: 2, VYA: 5 },
    lat: 21.02082,
    lng: 105.80684,
    mapX: 48,
    mapY: 72,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.1,
    speedScore: 4.4,
    overallScore: 4.1,
    reviewCount: 1000,
    signatureDish: 'Bánh Mì Chảo Đầy Đủ / Sốt Vang',
    menuItems: [
      { name: 'Bánh mì chảo thường', price: 30000 },
      { name: 'Bánh mì chảo đầy đủ', price: 45000, note: 'Chả, thịt nướng, trứng ốp la, dưa góp' },
      { name: 'Bánh mì chảo sốt vang', price: 50000 },
      { name: 'Sữa ngô / Sấu đá / Cacao / Sữa đậu', price: 15000, note: 'Có thêm trà đá, coca, bia' },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/banh_mi_chao.jpg',
  },
  {
    id: 'quan-oc-215',
    name: 'Quán Ốc 215',
    category: 'Bánh mì & Ăn nhanh',
    address: '215 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '14:00 – 22:30',
    focusNote: 'Quán ốc luộc, ngao hấp sả & đồ ăn vặt chiều tối quen thuộc ở đầu Chùa Láng (SĐT: 0906 225 563)',
    priceMin: 25000,
    priceMax: 65000,
    walkMinutes: { FTU: 5, DAV: 7, VYA: 11 },
    lat: 21.02299,
    lng: 105.80355,
    mapX: 7,
    mapY: 45,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.7,
    speedScore: 4.0,
    overallScore: 3.7,
    reviewCount: 166,
    signatureDish: 'Ốc Luộc Nước Mắm Gừng Sả · 35k',
    menuItems: [
      { name: 'Ốc mít / Ốc vặn luộc', price: 35000, note: 'Giá tham khảo bình dân sinh viên' },
      { name: 'Ngao hấp sả dứa', price: 45000 },
      { name: 'Cút lộn xào me / Nem chua rán', price: 30000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/oc_luoc.jpg',
  },
  {
    id: 'trung-chen-nuong-hai-chi-em',
    name: 'Trứng chén nướng hai chị em (Nguyễn Văn Tuyết)',
    category: 'Bánh mì & Ăn nhanh',
    address: '51–53 Nguyễn Văn Tuyết, Đống Đa, Hà Nội',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '13:30 – 00:00',
    focusNote: 'Gần Chùa Láng nhất trên Google Maps (T2–T5: 13:30–00:00 · T6–CN: 13:30–00:30 · SĐT: 0359 784 635 · Chùa Láng chưa có quán chuyên biệt)',
    priceMin: 15000,
    priceMax: 35000,
    walkMinutes: { FTU: 15, DAV: 13, VYA: 11 },
    lat: 21.02042,
    lng: 105.81019,
    mapX: 91,
    mapY: 78,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.5,
    speedScore: 4.4,
    overallScore: 4.6,
    reviewCount: 20,
    signatureDish: 'Trứng Chén Nướng Phô Mai / Bơ · 15k–35k',
    menuItems: [
      { name: 'Trứng chén nướng truyền thống', price: 15000, note: 'Giá tham khảo' },
      { name: 'Trứng chén nướng phô mai xúc xích', price: 25000 },
      { name: 'Chân gà / Đồ ăn vặt kèm', price: 35000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Vắng khách',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/trung_chen_nuong.jpg',
  },
  {
    id: 'nem-nuong-54-chua-lang',
    name: 'Nem Nướng Nha Trang (54 Chùa Láng)',
    category: 'Bún & Phở',
    address: '54 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Cổng & Cạnh DAV',
    openingHours: '09:00 – 21:00',
    focusNote: 'Quán nem nướng Nha Trang ngay mặt đường đối diện khu DAV (SĐT: 0972 139 966)',
    priceMin: 30000,
    priceMax: 50000,
    walkMinutes: { FTU: 4, DAV: 2, VYA: 4 },
    lat: 21.02088,
    lng: 105.80798,
    mapX: 63,
    mapY: 72,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.3,
    speedScore: 3.8,
    overallScore: 3.3,
    reviewCount: 193,
    signatureDish: 'Nem Nướng Nha Trang Đầy Đủ · 40k',
    menuItems: [
      { name: 'Nem nướng Nha Trang', price: 40000, note: 'Giá tham khảo' },
      { name: 'Bún trộn nem nướng', price: 38000 },
      { name: 'Nem thêm / Trà quất', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/nem_nuong_54.jpg',
  },
  {
    id: 'banh-trang-quang-dang',
    name: 'Bánh Tráng Quang Đăng - Chùa Láng',
    category: 'Bánh mì & Ăn nhanh',
    address: '131 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 23:00',
    focusNote: 'Bánh tráng nướng Sài Gòn, bánh tráng trộn & ăn vặt mở muộn tới 23:00 (SĐT: 0384 398 131)',
    priceMin: 15000,
    priceMax: 35000,
    walkMinutes: { FTU: 3, DAV: 5, VYA: 8 },
    lat: 21.02151,
    lng: 105.8045,
    mapX: 19,
    mapY: 64,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.9,
    speedScore: 4.3,
    overallScore: 3.9,
    reviewCount: 84,
    signatureDish: 'Bánh Tráng Nướng / Trộn Sài Gòn · 20k–35k',
    menuItems: [
      { name: 'Bánh tráng trộn truyền thống', price: 20000, note: 'Giá tham khảo' },
      { name: 'Bánh tráng nướng đầy đủ', price: 28000 },
      { name: 'Bánh tráng cuộn / Trà tắc', price: 25000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/banh_trang_quang_dang.jpg',
  },
  {
    id: 'tu-xeo-banh-xeo-tom-nhay',
    name: 'Tứ Xèo - Bánh Xèo Tôm Nhảy',
    category: 'Bánh mì & Ăn nhanh',
    address: '28 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Ngõ 59 - Gần KTX VYA',
    openingHours: '07:00 – 21:30',
    focusNote: 'Bánh xèo tôm nhảy giòn rụm kèm rau sống & nước chấm chua ngọt gần VYA (SĐT: 0356 938 938)',
    priceMin: 25000,
    priceMax: 60000,
    walkMinutes: { FTU: 6, DAV: 4, VYA: 2 },
    lat: 21.02088,
    lng: 105.80877,
    mapX: 73,
    mapY: 72,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.3,
    speedScore: 3.6,
    overallScore: 3.3,
    reviewCount: 206,
    signatureDish: 'Bánh Xèo Tôm Nhảy · 35k–60k',
    menuItems: [
      { name: 'Bánh xèo tôm nhảy', price: 35000, note: 'Giá tham khảo' },
      { name: 'Bánh xèo bò / thập cẩm', price: 45000 },
      { name: 'Nem lụi nướng', price: 40000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/banh_xeo_tom_nhay.jpg',
  },
  {
    id: 'anh-tu-banh-da-tron',
    name: 'Anh Tú - Bún Miến Bánh Đa trộn',
    category: 'Bún & Phở',
    address: '2 Ngõ 84 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '06:30 – 23:00',
    focusNote: 'Bánh đa trộn, bún miến trộn mở từ sáng sớm tới 23:00 đầu ngõ 84 (SĐT: 0339 736 560)',
    priceMin: 25000,
    priceMax: 45000,
    walkMinutes: { FTU: 2, DAV: 3, VYA: 6 },
    lat: 21.01987,
    lng: 105.80632,
    mapX: 42,
    mapY: 85,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 3.7,
    speedScore: 4.3,
    overallScore: 3.7,
    reviewCount: 31,
    signatureDish: 'Bánh Đa Trộn Đầy Đủ · 35k',
    menuItems: [
      { name: 'Bánh đa trộn thập cẩm', price: 35000, note: 'Giá tham khảo' },
      { name: 'Miến trộn / Bún trộn', price: 35000 },
      { name: 'Bánh đa cua nước', price: 40000 },
    ],
    peakHours: {
      break_0910: 'Đông vừa',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/banh_da_tron.jpg',
  },
  {
    id: 'bun-tron-heo-quay-nguyen',
    name: 'Bún Trộn Heo Quay Giòn Bì Nguyen',
    category: 'Bún & Phở',
    address: '45 Ngõ 185 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Ngõ 91 - Cạnh FTU',
    openingHours: '09:30 – 23:00',
    focusNote: 'Đại diện món bún mắm heo quay / heo quay giòn bì tại Chùa Láng (SĐT: 0969 027 548 · Gần nhất bún mắm: Chú 8)',
    priceMin: 35000,
    priceMax: 55000,
    walkMinutes: { FTU: 7, DAV: 9, VYA: 12 },
    lat: 21.02541,
    lng: 105.80395,
    mapX: 12,
    mapY: 14,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.5,
    speedScore: 4.4,
    overallScore: 5.0,
    reviewCount: 1,
    signatureDish: 'Bún Trộn Heo Quay Giòn Bì · 45k',
    menuItems: [
      { name: 'Bún trộn heo quay giòn bì', price: 45000, note: 'Giá tham khảo' },
      { name: 'Bún heo quay nước mắm / mắm nêm', price: 45000 },
      { name: 'Thêm heo quay', price: 20000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_heo_quay.jpg',
  },
  {
    id: 'bun-suon-chua-long-xa-dan',
    name: 'Bún sườn chua Long Xã Đàn - Đường Láng',
    category: 'Bún & Phở',
    address: '5 Ngõ 516 Đ. Láng, Đống Đa, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: 'Chưa rõ giờ mở cửa',
    focusNote: 'Khu Đường Láng gần Chùa Láng, đại diện món bún sườn chua (SĐT: 0346 905 965 · Cần kiểm chứng giờ mở)',
    priceMin: 35000,
    priceMax: 55000,
    walkMinutes: { FTU: 10, DAV: 11, VYA: 13 },
    lat: 21.01995,
    lng: 105.80347,
    mapX: 6,
    mapY: 84,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.6,
    speedScore: 4.2,
    overallScore: 4.9,
    reviewCount: 10,
    signatureDish: 'Bún Sườn Chua Mọc · 40k',
    menuItems: [
      { name: 'Bún sườn chua', price: 40000, note: 'Giá tham khảo' },
      { name: 'Bún sườn mọc đầy đủ', price: 50000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Vắng khách',
    },
    imageUrl: '/assets/food/bun_suon_chua.jpg',
  },
  {
    id: 'mi-cay-seoul-chua-lang',
    name: 'Mì Cay Seoul (Chùa Láng)',
    category: 'Mì & Quán ngồi',
    address: '120 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 23:00',
    focusNote: 'Quán mì chua cay 7 cấp độ ngay Chùa Láng, đại diện mì chua cay & mì hải sản (SĐT: 0812 613 666 · Chưa có pin chuyên tim cật chua cay)',
    priceMin: 40000,
    priceMax: 75000,
    walkMinutes: { FTU: 3, DAV: 4, VYA: 7 },
    lat: 21.02057,
    lng: 105.80529,
    mapX: 29,
    mapY: 76,
    hasAC: true,
    isFastTakeaway: false,
    hygieneScore: 2.8,
    speedScore: 3.1,
    overallScore: 2.6,
    reviewCount: 466,
    signatureDish: 'Mì Cay Hải Sản / Bò 7 Cấp Độ · 55k',
    menuItems: [
      { name: 'Mì cay bò Mỹ', price: 55000, note: 'Giá tham khảo' },
      { name: 'Mì cay hải sản', price: 59000 },
      { name: 'Mì kim chi thập cẩm', price: 52000 },
      { name: 'Tokbokki / Gà viên', price: 45000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Quá tải',
    },
    imageUrl: '/assets/food/mi_cay_seoul.jpg',
  },
  {
    id: 'hi-tom-bun-hai-san',
    name: 'Hi-Tôm Bún Hải Sản',
    category: 'Bún & Phở',
    address: '211 P. Chùa Láng, Láng, Hà Nội',
    areaZone: 'Mặt đường Chùa Láng',
    openingHours: '09:00 – 22:00',
    focusNote: 'Đại diện cả Bún Thái hải sản & Mỳ hải sản tại Chùa Láng (SĐT: 0919 113 690)',
    priceMin: 40000,
    priceMax: 65000,
    walkMinutes: { FTU: 5, DAV: 7, VYA: 11 },
    lat: 21.02198,
    lng: 105.80347,
    mapX: 6,
    mapY: 58,
    hasAC: false,
    isFastTakeaway: true,
    hygieneScore: 4.3,
    speedScore: 4.2,
    overallScore: 4.3,
    reviewCount: 47,
    signatureDish: 'Bún Thái / Mỳ Hải Sản Tôm Mực · 45k–65k',
    menuItems: [
      { name: 'Bún Thái hải sản', price: 45000, note: 'Giá tham khảo' },
      { name: 'Mỳ hải sản chua cay', price: 48000 },
      { name: 'Bún bề bề / Bún hải sản đặc biệt', price: 65000 },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Quá tải',
      evening_1730: 'Đông vừa',
    },
    imageUrl: '/assets/food/bun_thai_hai_san.jpg',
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
