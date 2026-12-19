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
  AccountStatus,
  AreaZone,
  CampusId,
  computeCoordsFromMapPoint,
  CrowdCheckin,
  Eatery,
  EateryCategory,
  EateryVerificationStatus,
  FlagReport,
  FlagStatus,
  isMainAdminEmail,
  LIVE_CHECKIN_TTL_MS,
  ManagedUserProfile,
  ReviewItem,
  UserAffiliation,
  UserRole,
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

export interface UserProfileState {
  affiliation: UserAffiliation;
  accountStatus: AccountStatus;
  role: UserRole;
}

function parseRole(rawRole: unknown, email?: string | null): UserRole {
  if (isMainAdminEmail(email) || rawRole === 'main_admin') return 'main_admin';
  if (rawRole === 'admin') return 'admin';
  return 'user';
}

export async function fetchUserProfileState(uid: string): Promise<UserProfileState | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    const rawAff = data.affiliation;
    if (typeof rawAff !== 'string' || !VALID_AFFILIATIONS.includes(rawAff as UserAffiliation)) {
      return null;
    }
    const rawStatus = data.accountStatus;
    const accountStatus: AccountStatus =
      rawStatus === 'muted' || rawStatus === 'banned' ? rawStatus : 'active';
    const role = parseRole(data.role, typeof data.email === 'string' ? data.email : undefined);
    return {
      affiliation: rawAff as UserAffiliation,
      accountStatus,
      role,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeMyUserProfileState(
  uid: string,
  onData: (profile: UserProfileState | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data();
      const rawAff = data.affiliation;
      if (typeof rawAff !== 'string' || !VALID_AFFILIATIONS.includes(rawAff as UserAffiliation)) {
        onData(null);
        return;
      }
      const rawStatus = data.accountStatus;
      const accountStatus: AccountStatus =
        rawStatus === 'muted' || rawStatus === 'banned' ? rawStatus : 'active';
      const role = parseRole(data.role, typeof data.email === 'string' ? data.email : undefined);
      onData({
        affiliation: rawAff as UserAffiliation,
        accountStatus,
        role,
      });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function fetchUserAffiliation(uid: string): Promise<UserAffiliation | null> {
  const profile = await fetchUserProfileState(uid);
  return profile ? profile.affiliation : null;
}

export async function saveUserAffiliation(affiliation: UserAffiliation): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để lưu thông tin trường học.');

  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const displayName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);
  const email = (user.email || '').trim().slice(0, 254);
  const photoURL = (user.photoURL || '').trim().slice(0, 500);

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        affiliation,
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (isMainAdminEmail(user.email) && existing.data().role !== 'main_admin') {
        updatePayload.role = 'main_admin';
      }
      if (email) updatePayload.email = email;
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        uid: user.uid,
        affiliation,
        displayName,
        role: isMainAdminEmail(user.email) ? 'main_admin' : 'user',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (email) createPayload.email = email;
      if (photoURL) createPayload.photoURL = photoURL;
      await setDoc(ref, createPayload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncExistingUserIdentity(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const displayName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);
    const email = (user.email || '').trim().slice(0, 254);
    const photoURL = (user.photoURL || '').trim().slice(0, 500);
    const needsMainAdminUpgrade = isMainAdminEmail(user.email) && data.role !== 'main_admin';
    if (
      data.displayName !== displayName ||
      (email && data.email !== email) ||
      (photoURL && data.photoURL !== photoURL) ||
      needsMainAdminUpgrade
    ) {
      const updatePayload: Record<string, unknown> = {
        displayName,
        updatedAt: serverTimestamp(),
      };
      if (needsMainAdminUpgrade) updatePayload.role = 'main_admin';
      if (email) updatePayload.email = email;
      if (photoURL) updatePayload.photoURL = photoURL;
      await updateDoc(ref, updatePayload);
    }
  } catch {
    // Non-blocking metadata sync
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
  const rawVer = data.verificationStatus;
  const verificationStatus: EateryVerificationStatus =
    rawVer === 'pending' || rawVer === 'rejected' || rawVer === 'verified'
      ? rawVer
      : 'verified';
  return {
    id,
    name: String(data.name || ''),
    category: (data.category as EateryCategory) || 'Cơm & Xôi',
    address: String(data.address || ''),
    areaZone: (data.areaZone as AreaZone) || 'Mặt đường Chùa Láng',
    openingHours: data.openingHours ? String(data.openingHours) : undefined,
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
    verificationStatus,
    moderationNote: data.moderationNote ? String(data.moderationNote) : undefined,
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
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const now = Date.now();
      interface RawVote {
        id: string;
        eateryId: string;
        authorUid: string;
        campus: UserAffiliation;
        busyLevel: 'Vắng khách' | 'Đông vừa' | 'Quá tải';
        createdAtMs: number;
      }

      const rawVotes: RawVote[] = [];
      snapshot.docs.forEach((d) => {
        const data = d.data();
        const eateryId = String(data.eateryId || '');
        if (!eateryId) return;
        const createdAtMs = getCreatedAtMs(data.createdAt) || now;
        if (now - createdAtMs > LIVE_CHECKIN_TTL_MS) return;
        const rawBusy = String(data.busyLevel || '');
        if (rawBusy !== 'Vắng khách' && rawBusy !== 'Đông vừa' && rawBusy !== 'Quá tải') return;
        const rawCampus = String(data.campus || 'FTU');
        const campus: UserAffiliation =
          rawCampus === 'DAV' || rawCampus === 'VYA' || rawCampus === 'Khách tự do'
            ? rawCampus
            : 'FTU';
        rawVotes.push({
          id: d.id,
          eateryId,
          authorUid: String(data.authorUid || ''),
          campus,
          busyLevel: rawBusy,
          createdAtMs,
        });
      });

      // Ensure newest votes (including local optimistic pending writes) appear first
      rawVotes.sort((a, b) => b.createdAtMs - a.createdAtMs);

      const votesByEatery: Record<string, RawVote[]> = {};
      const seenVoterPerEatery = new Set<string>();

      rawVotes.forEach((vote) => {
        const voterKey = `${vote.eateryId}::${vote.authorUid || `anon_${vote.id}`}`;
        if (seenVoterPerEatery.has(voterKey)) return;
        seenVoterPerEatery.add(voterKey);
        if (!votesByEatery[vote.eateryId]) {
          votesByEatery[vote.eateryId] = [];
        }
        votesByEatery[vote.eateryId].push(vote);
      });

      const map: Record<string, CrowdCheckin> = {};
      Object.entries(votesByEatery).forEach(([eateryId, votes]) => {
        const latest = votes[0];
        if (!latest) return;
        const counts = {
          'Vắng khách': 0,
          'Đông vừa': 0,
          'Quá tải': 0,
        };
        const votesByUid: Record<string, 'Vắng khách' | 'Đông vừa' | 'Quá tải'> = {};

        votes.forEach((v) => {
          counts[v.busyLevel] += 1;
          if (v.authorUid) {
            votesByUid[v.authorUid] = v.busyLevel;
          }
        });

        let dominantLevel = latest.busyLevel;
        (['Vắng khách', 'Đông vừa', 'Quá tải'] as const).forEach((lvl) => {
          if (counts[lvl] > counts[dominantLevel]) {
            dominantLevel = lvl;
          }
        });

        const totalVotes = votes.length;
        const dominantPct = Math.round((counts[dominantLevel] / totalVotes) * 100);

        map[eateryId] = {
          id: latest.id,
          eateryId,
          authorUid: latest.authorUid,
          authorName: '',
          campus: latest.campus,
          busyLevel: dominantLevel,
          createdAtMs: latest.createdAtMs,
          counts,
          totalVotes,
          dominantPct,
          votesByUid,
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
  const cleanPhotos = (params.photos || [])
    .filter((img) => typeof img === 'string' && img.length > 0 && img.length <= 180000)
    .slice(0, 2);

  const payload: Record<string, unknown> = {
    eateryId: params.eateryId,
    authorUid: user.uid,
    authorName: cleanName || 'Sinh viên Chùa Láng',
    campus: params.campus,
    isStudentVerified: true,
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
  openingHours?: string;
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

export async function submitNewEatery(
  params: EateryFormPayload,
  isAdminUser = false
): Promise<string> {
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
  const cleanOpeningHours = (params.openingHours || '').trim().slice(0, 60);

  const canAutoVerify = isMainAdminEmail(user.email) || isAdminUser;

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
    verificationStatus: canAutoVerify ? 'verified' : 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (cleanOpeningHours) {
    payload.openingHours = cleanOpeningHours;
  }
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
  params: EateryFormPayload,
  isAdminUser = false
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

  const canAutoVerify = isMainAdminEmail(user.email) || isAdminUser;

  const cleanOpeningHours = (params.openingHours || '').trim().slice(0, 60);

  const path = `eateries/${eateryId}`;
  try {
    await updateDoc(doc(db, 'eateries', eateryId), {
      name: params.name.trim().slice(0, 100),
      category: params.category,
      address: params.address.trim().slice(0, 160),
      areaZone: params.areaZone,
      openingHours: cleanOpeningHours,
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
      verificationStatus: canAutoVerify ? 'verified' : 'pending',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitFlagReport(params: {
  targetType: 'eatery' | 'review';
  targetId: string;
  eateryId: string;
  targetTitle: string;
  reason: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để gắn cờ báo cáo nội dung.');

  const cleanReason = params.reason.trim().slice(0, 300);
  if (cleanReason.length < 3) {
    throw new Error('Vui lòng nhập hoặc chọn lý do báo cáo (tối thiểu 3 ký tự).');
  }

  const flagId = `${params.targetType}_${params.targetId}_${user.uid}`.slice(0, 128);
  const path = `flags/${flagId}`;
  const cleanName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);
  const cleanTitle = params.targetTitle.trim().slice(0, 140) || 'Nội dung cộng đồng';

  const payload: Record<string, unknown> = {
    targetType: params.targetType,
    targetId: params.targetId,
    eateryId: params.eateryId,
    targetTitle: cleanTitle,
    reason: cleanReason,
    reporterUid: user.uid,
    reporterName: cleanName || 'Sinh viên Chùa Láng',
    status: 'open',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (user.email) {
    payload.reporterEmail = user.email.trim().slice(0, 254);
  }

  try {
    await setDoc(doc(db, 'flags', flagId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeMyFlags(
  uid: string,
  onData: (flaggedKeys: Set<string>) => void
): () => void {
  const path = 'flags';
  const q = query(collection(db, path), where('reporterUid', '==', uid), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const keys = new Set<string>();
      snapshot.docs.forEach((d) => {
        const data = d.data();
        if (data.targetType && data.targetId) {
          keys.add(`${String(data.targetType)}:${String(data.targetId)}`);
        }
      });
      onData(keys);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

function mapFlagDoc(id: string, data: Record<string, unknown>): FlagReport {
  const rawStatus = data.status;
  const status: FlagStatus =
    rawStatus === 'resolved' || rawStatus === 'dismissed' ? rawStatus : 'open';
  return {
    id,
    targetType: data.targetType === 'review' ? 'review' : 'eatery',
    targetId: String(data.targetId || ''),
    eateryId: String(data.eateryId || ''),
    targetTitle: String(data.targetTitle || ''),
    reason: String(data.reason || ''),
    reporterUid: String(data.reporterUid || ''),
    reporterName: String(data.reporterName || 'Sinh viên'),
    reporterEmail: data.reporterEmail ? String(data.reporterEmail) : undefined,
    status,
    adminNote: data.adminNote ? String(data.adminNote) : undefined,
    createdAtText: formatTimestampVi(data.createdAt),
  };
}

export function subscribeAdminFlags(
  onData: (flags: FlagReport[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'flags';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((d) => mapFlagDoc(d.id, d.data())));
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAdminUsers(
  onData: (users: ManagedUserProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, path), orderBy('updatedAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ManagedUserProfile[] = snapshot.docs.map((d) => {
        const data = d.data();
        const rawAff = String(data.affiliation || 'FTU');
        const affiliation: UserAffiliation = VALID_AFFILIATIONS.includes(rawAff as UserAffiliation)
          ? (rawAff as UserAffiliation)
          : 'FTU';
        const rawStatus = data.accountStatus;
        const accountStatus: AccountStatus =
          rawStatus === 'muted' || rawStatus === 'banned' ? rawStatus : 'active';
        const email = String(data.email || '');
        return {
          uid: String(data.uid || d.id),
          affiliation,
          displayName: String(data.displayName || 'Người dùng Chùa Láng'),
          email,
          photoURL: data.photoURL ? String(data.photoURL) : undefined,
          role: parseRole(data.role, email),
          accountStatus,
          createdAtText: formatTimestampVi(data.createdAt),
        };
      });
      onData(items);
    },
    (error) => {
      if (onError) onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function moderateEatery(
  eateryId: string,
  verificationStatus: EateryVerificationStatus,
  moderationNote?: string
): Promise<void> {
  const path = `eateries/${eateryId}`;
  const payload: Record<string, unknown> = {
    verificationStatus,
    updatedAt: serverTimestamp(),
  };
  if (typeof moderationNote === 'string') {
    payload.moderationNote = moderationNote.trim().slice(0, 300);
  }
  try {
    await updateDoc(doc(db, 'eateries', eateryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateFlagStatus(
  flagId: string,
  status: FlagStatus,
  adminNote?: string
): Promise<void> {
  const path = `flags/${flagId}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (typeof adminNote === 'string' && adminNote.trim().length > 0) {
    payload.adminNote = adminNote.trim().slice(0, 300);
  }
  try {
    await updateDoc(doc(db, 'flags', flagId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminUpdateUserAccount(
  uid: string,
  updates: {
    accountStatus?: AccountStatus;
    affiliation?: UserAffiliation;
    role?: 'user' | 'admin';
  }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (updates.accountStatus) payload.accountStatus = updates.accountStatus;
  if (updates.affiliation) payload.affiliation = updates.affiliation;
  if (updates.role) payload.role = updates.role;
  try {
    await updateDoc(doc(db, 'users', uid), payload);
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
