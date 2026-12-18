import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AreaZone,
  CampusId,
  computeCoordsFromMapPoint,
  CrowdCheckin,
  Eatery,
  EateryCategory,
  LIVE_CHECKIN_TTL_MS,
  ReviewItem,
  UserAffiliation,
} from '../data/chuaLangData';

export interface UserBookmark {
  eateryId: string;
  eateryName: string;
}

export interface ComboSubmissionItem {
  id: string;
  eateryName: string;
  contactName: string;
  phone: string;
  comboTitle: string;
  comboPrice: number;
  address: string;
  status: 'pending' | 'approved';
  createdAtText: string;
}

function formatTimestampVi(ts: unknown): string {
  if (ts instanceof Timestamp) {
    const date = ts.toDate();
    return date.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }
  return 'Vừa xong';
}

export function isStudentEduEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.toLowerCase().endsWith('.edu.vn');
}

const VALID_AFFILIATIONS: UserAffiliation[] = ['FTU', 'DAV', 'VYA', 'Khách tự do'];

export async function fetchUserAffiliation(uid: string): Promise<UserAffiliation | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const raw = snap.data().affiliation;
    if (typeof raw === 'string' && VALID_AFFILIATIONS.includes(raw as UserAffiliation)) {
      return raw as UserAffiliation;
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserAffiliation(affiliation: UserAffiliation): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để lưu thông tin trường học.');

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        affiliation,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: user.uid,
        affiliation,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function getCreatedAtMs(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  return 0;
}

function mapEateryDoc(id: string, data: Record<string, unknown>): Eatery {
  const foodImages = Array.isArray(data.foodImages)
    ? data.foodImages.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 2)
    : [];
  const menuImages = Array.isArray(data.menuImages)
    ? data.menuImages.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 3)
    : [];
  return {
    id,
    name: String(data.name || ''),
    category: (data.category as EateryCategory) || 'Cơm & Xôi',
    address: String(data.address || ''),
    areaZone: (data.areaZone as AreaZone) || 'Mặt đường Chùa Láng',
    priceMin: Number(data.priceMin || 20000),
    priceMax: Number(data.priceMax || 35000),
    walkMinutes: {
      FTU: Number(data.walkMinutesFtu || 5),
      DAV: Number(data.walkMinutesDav || 5),
      VYA: Number(data.walkMinutesVya || 5),
    },
    lat: Number(data.lat || 21.0226),
    lng: Number(data.lng || 105.807),
    mapX: Number(data.mapX || 50),
    mapY: Number(data.mapY || 50),
    hasAC: Boolean(data.hasAC),
    isFastTakeaway: Boolean(data.isFastTakeaway),
    hygieneScore: 4.0,
    speedScore: 4.2,
    overallScore: 4.1,
    reviewCount: 0,
    signatureDish: String(data.signatureDish || ''),
    menuItems: [
      {
        name: String(data.signatureDish || 'Suất tiêu chuẩn'),
        price: Number(data.priceMin || 25000),
        note: 'Sinh viên đóng góp',
      },
    ],
    peakHours: {
      break_0910: 'Vắng khách',
      lunch_1130: 'Đông vừa',
      evening_1730: 'Vắng khách',
    },
    imageUrl: foodImages[0],
    foodImages,
    menuImages,
    isCommunityAdded: true,
    authorUid: String(data.authorUid || ''),
  };
}

function mapReviewDoc(id: string, data: Record<string, unknown>): ReviewItem {
  const rawGate = data.walkFromGate;
  const walkFromGate: CampusId | undefined =
    rawGate === 'FTU' || rawGate === 'DAV' || rawGate === 'VYA' ? rawGate : undefined;
  const rawWalkMin = Number(data.estimatedWalkMinutes);
  const estimatedWalkMinutes =
    Number.isFinite(rawWalkMin) && rawWalkMin >= 1 && rawWalkMin <= 16
      ? Math.round(rawWalkMin)
      : undefined;
  const photos = Array.isArray(data.photos)
    ? data.photos.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 2)
    : [];
  return {
    id,
    eateryId: String(data.eateryId || ''),
    authorUid: String(data.authorUid || ''),
    authorName: String(data.authorName || 'Sinh viên Chùa Láng'),
    campus: (data.campus as ReviewItem['campus']) || 'FTU',
    isStudentVerified: Boolean(data.isStudentVerified),
    hygieneRating: Number(data.hygieneRating || 4),
    speedRating: Number(data.speedRating || 4),
    overallRating: Number(data.overallRating || 4),
    confirmedAC: Boolean(data.confirmedAC),
    recommendedDish: data.recommendedDish ? String(data.recommendedDish) : undefined,
    comment: String(data.comment || ''),
    isWarning: Boolean(data.isWarning),
    walkFromGate,
    estimatedWalkMinutes,
    photos,
    helpfulCount: Number(data.helpfulCount || 0),
    createdAtText: formatTimestampVi(data.createdAt),
    isSeed: false,
  };
}

export function subscribeCommunityEateries(
  onData: (eateries: Eatery[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'eateries';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Eatery[] = snapshot.docs.map((d) => mapEateryDoc(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeReviews(
  onData: (reviews: ReviewItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'reviews';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReviewItem[] = snapshot.docs.map((d) => mapReviewDoc(d.id, d.data()));
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeCrowdCheckins(
  onData: (checkinsByEatery: Record<string, CrowdCheckin>) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'crowdCheckins';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(120));
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      const map: Record<string, CrowdCheckin> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const eateryId = String(data.eateryId || '');
        if (!eateryId || map[eateryId]) return;
        const createdAtMs = getCreatedAtMs(data.createdAt) || now;
        if (now - createdAtMs > LIVE_CHECKIN_TTL_MS) return;
        const rawBusy = String(data.busyLevel || '');
        if (rawBusy !== 'Vắng khách' && rawBusy !== 'Đông vừa' && rawBusy !== 'Quá tải') return;
        const rawCampus = String(data.campus || 'FTU');
        const campus: UserAffiliation =
          rawCampus === 'DAV' || rawCampus === 'VYA' || rawCampus === 'Khách tự do'
            ? rawCampus
            : 'FTU';
        map[eateryId] = {
          id: d.id,
          eateryId,
          authorUid: String(data.authorUid || ''),
          authorName: String(data.authorName || 'Sinh viên'),
          campus,
          busyLevel: rawBusy,
          createdAtMs,
        };
      });
      onData(map);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function submitCrowdCheckin(params: {
  eateryId: string;
  campus: UserAffiliation;
  busyLevel: 'Vắng khách' | 'Đông vừa' | 'Quá tải';
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để báo tình trạng đông hiện tại.');

  const checkinId = `chk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `crowdCheckins/${checkinId}`;
  const cleanName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);

  try {
    await setDoc(doc(db, 'crowdCheckins', checkinId), {
      eateryId: params.eateryId,
      authorUid: user.uid,
      authorName: cleanName || 'Sinh viên Chùa Láng',
      campus: params.campus,
      busyLevel: params.busyLevel,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchMyReviews(uid: string): Promise<ReviewItem[]> {
  const path = 'reviews';
  const q = query(collection(db, path), where('authorUid', '==', uid), limit(100));
  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        item: mapReviewDoc(d.id, d.data()),
        ts: getCreatedAtMs(d.data().createdAt),
      }))
      .sort((a, b) => b.ts - a.ts)
      .map((entry) => entry.item);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMyEateries(uid: string): Promise<Eatery[]> {
  const path = 'eateries';
  const q = query(collection(db, path), where('authorUid', '==', uid), limit(60));
  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        item: mapEateryDoc(d.id, d.data()),
        ts: getCreatedAtMs(d.data().createdAt),
      }))
      .sort((a, b) => b.ts - a.ts)
      .map((entry) => entry.item);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteMyReview(reviewId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để xóa đánh giá.');

  const path = `reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteMyEatery(eateryId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để xóa quán đã đăng.');

  const path = `eateries/${eateryId}`;
  try {
    await deleteDoc(doc(db, 'eateries', eateryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeUserBookmarks(
  uid: string,
  onData: (bookmarks: UserBookmark[]) => void
): () => void {
  const path = `users/${uid}/bookmarks`;
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: UserBookmark[] = snapshot.docs.map((d) => ({
        eateryId: String(d.data().eateryId || d.id),
        eateryName: String(d.data().eateryName || ''),
      }));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeUserVotes(
  uid: string,
  onData: (votedReviewIds: Set<string>) => void
): () => void {
  const path = 'reviewVotes';
  const q = query(collection(db, path), where('authorUid', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      snapshot.docs.forEach((d) => {
        const rid = d.data().reviewId;
        if (typeof rid === 'string') ids.add(rid);
      });
      onData(ids);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createReview(params: {
  eateryId: string;
  campus: UserAffiliation;
  hygieneRating: number;
  speedRating: number;
  overallRating: number;
  confirmedAC: boolean;
  recommendedDish: string;
  comment: string;
  isWarning: boolean;
  walkFromGate?: CampusId;
  estimatedWalkMinutes?: number;
  photos?: string[];
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để gửi đánh giá.');

  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reviews/${reviewId}`;
  const cleanName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);
  const cleanComment = params.comment.trim().slice(0, 800);
  const cleanDish = params.recommendedDish.trim().slice(0, 100);
  const verifiedEdu = Boolean(user.emailVerified && isStudentEduEmail(user.email));
  const cleanPhotos = (params.photos || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 2);

  const payload: Record<string, unknown> = {
    eateryId: params.eateryId,
    authorUid: user.uid,
    authorName: cleanName || 'Sinh viên Chùa Láng',
    campus: params.campus,
    isStudentVerified: verifiedEdu,
    hygieneRating: Math.min(5, Math.max(1, Math.round(params.hygieneRating))),
    speedRating: Math.min(5, Math.max(1, Math.round(params.speedRating))),
    overallRating: Math.min(5, Math.max(1, Math.round(params.overallRating))),
    confirmedAC: Boolean(params.confirmedAC),
    comment: cleanComment,
    isWarning: Boolean(params.isWarning),
    helpfulCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanDish.length > 0) {
    payload.recommendedDish = cleanDish;
  }

  if (
    params.walkFromGate &&
    (params.walkFromGate === 'FTU' || params.walkFromGate === 'DAV' || params.walkFromGate === 'VYA')
  ) {
    payload.walkFromGate = params.walkFromGate;
  }

  if (typeof params.estimatedWalkMinutes === 'number' && Number.isFinite(params.estimatedWalkMinutes)) {
    payload.estimatedWalkMinutes = Math.min(16, Math.max(1, Math.round(params.estimatedWalkMinutes)));
  }

  if (cleanPhotos.length > 0) {
    payload.photos = cleanPhotos;
  }

  try {
    await setDoc(doc(db, 'reviews', reviewId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleHelpfulVote(
  reviewId: string,
  currentlyVoted: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để bình chọn hữu ích.');

  const voteId = `${reviewId}_${user.uid}`;
  const voteRef = doc(db, 'reviewVotes', voteId);
  const reviewRef = doc(db, 'reviews', reviewId);
  const batch = writeBatch(db);

  if (currentlyVoted) {
    batch.delete(voteRef);
    batch.update(reviewRef, {
      helpfulCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(voteRef, {
      reviewId,
      authorUid: user.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(reviewRef, {
      helpfulCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `reviews/${reviewId}`);
  }
}

export async function toggleBookmark(
  eateryId: string,
  eateryName: string,
  currentlyBookmarked: boolean
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để lưu quán ruột.');

  const path = `users/${user.uid}/bookmarks/${eateryId}`;
  const ref = doc(db, 'users', user.uid, 'bookmarks', eateryId);

  try {
    if (currentlyBookmarked) {
      await deleteDoc(ref);
    } else {
      await setDoc(ref, {
        eateryId,
        eateryName: eateryName.trim().slice(0, 100),
        authorUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const ZONE_DEFAULT_PINS: Record<AreaZone, { mapX: number; mapY: number }> = {
  'Ngõ 91 - Cạnh FTU': { mapX: 25, mapY: 28 },
  'Cổng & Cạnh DAV': { mapX: 54, mapY: 44 },
  'Ngõ 59 - Gần KTX VYA': { mapX: 73, mapY: 37 },
  'Mặt đường Chùa Láng': { mapX: 45, mapY: 60 },
};

export interface EateryFormPayload {
  name: string;
  category: EateryCategory;
  address: string;
  areaZone: AreaZone;
  priceMin: number;
  priceMax: number;
  hasAC: boolean;
  isFastTakeaway: boolean;
  signatureDish: string;
  mapX?: number;
  mapY?: number;
  foodImages?: string[];
  menuImages?: string[];
}

export async function submitNewEatery(params: EateryFormPayload): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để đăng tải quán mới.');

  const eateryId = `eatery_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const fallbackPin = ZONE_DEFAULT_PINS[params.areaZone];
  const mapX = Math.max(6, Math.min(94, Math.round(params.mapX ?? fallbackPin.mapX)));
  const mapY = Math.max(6, Math.min(94, Math.round(params.mapY ?? fallbackPin.mapY)));
  const geo = computeCoordsFromMapPoint(mapX, mapY);

  const minP = Math.max(5000, Math.min(500000, Math.round(params.priceMin)));
  const maxP = Math.max(minP, Math.min(500000, Math.round(params.priceMax)));

  const cleanFoodImages = (params.foodImages || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 2);
  const cleanMenuImages = (params.menuImages || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 3);

  const payload: Record<string, unknown> = {
    name: params.name.trim().slice(0, 100),
    category: params.category,
    address: params.address.trim().slice(0, 160),
    areaZone: params.areaZone,
    priceMin: minP,
    priceMax: maxP,
    walkMinutesFtu: geo.walkMinutes.FTU,
    walkMinutesDav: geo.walkMinutes.DAV,
    walkMinutesVya: geo.walkMinutes.VYA,
    lat: geo.lat,
    lng: geo.lng,
    mapX,
    mapY,
    hasAC: Boolean(params.hasAC),
    isFastTakeaway: Boolean(params.isFastTakeaway),
    signatureDish: params.signatureDish.trim().slice(0, 120),
    authorUid: user.uid,
    createdAt: serverTimestamp(),
  };

  if (cleanFoodImages.length > 0) {
    payload.foodImages = cleanFoodImages;
  }
  if (cleanMenuImages.length > 0) {
    payload.menuImages = cleanMenuImages;
  }

  try {
    await setDoc(doc(db, 'eateries', eateryId), payload);
    return eateryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `eateries/${eateryId}`);
  }
}

export async function updateMyEatery(
  eateryId: string,
  params: EateryFormPayload
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để chỉnh sửa thông tin quán.');

  const fallbackPin = ZONE_DEFAULT_PINS[params.areaZone];
  const mapX = Math.max(6, Math.min(94, Math.round(params.mapX ?? fallbackPin.mapX)));
  const mapY = Math.max(6, Math.min(94, Math.round(params.mapY ?? fallbackPin.mapY)));
  const geo = computeCoordsFromMapPoint(mapX, mapY);

  const minP = Math.max(5000, Math.min(500000, Math.round(params.priceMin)));
  const maxP = Math.max(minP, Math.min(500000, Math.round(params.priceMax)));

  const cleanFoodImages = (params.foodImages || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 2);
  const cleanMenuImages = (params.menuImages || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 3);

  const path = `eateries/${eateryId}`;
  try {
    await updateDoc(doc(db, 'eateries', eateryId), {
      name: params.name.trim().slice(0, 100),
      category: params.category,
      address: params.address.trim().slice(0, 160),
      areaZone: params.areaZone,
      priceMin: minP,
      priceMax: maxP,
      walkMinutesFtu: geo.walkMinutes.FTU,
      walkMinutesDav: geo.walkMinutes.DAV,
      walkMinutesVya: geo.walkMinutes.VYA,
      lat: geo.lat,
      lng: geo.lng,
      mapX,
      mapY,
      hasAC: Boolean(params.hasAC),
      isFastTakeaway: Boolean(params.isFastTakeaway),
      signatureDish: params.signatureDish.trim().slice(0, 120),
      foodImages: cleanFoodImages,
      menuImages: cleanMenuImages,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitVendorCombo(params: {
  eateryName: string;
  contactName: string;
  phone: string;
  comboTitle: string;
  comboPrice: number;
  address: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để gửi đăng ký Combo Sinh Viên.');

  const submissionId = `combo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    eateryName: params.eateryName.trim().slice(0, 100),
    contactName: params.contactName.trim().slice(0, 80),
    phone: params.phone.trim().slice(0, 20),
    comboTitle: params.comboTitle.trim().slice(0, 120),
    comboPrice: Math.max(5000, Math.min(200000, Math.round(params.comboPrice))),
    address: params.address.trim().slice(0, 160),
    authorUid: user.uid,
    status: 'pending',
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'comboSubmissions', submissionId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `comboSubmissions/${submissionId}`);
  }
}

export async function fetchMyComboSubmissions(uid: string): Promise<ComboSubmissionItem[]> {
  const path = 'comboSubmissions';
  const q = query(
    collection(db, path),
    where('authorUid', '==', uid),
    limit(20)
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        eateryName: String(data.eateryName || ''),
        contactName: String(data.contactName || ''),
        phone: String(data.phone || ''),
        comboTitle: String(data.comboTitle || ''),
        comboPrice: Number(data.comboPrice || 25000),
        address: String(data.address || ''),
        status: data.status === 'approved' ? 'approved' : 'pending',
        createdAtText: formatTimestampVi(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
