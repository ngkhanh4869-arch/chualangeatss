import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { AreaZone, Eatery, EateryCategory, ReviewItem } from '../data/chuaLangData';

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

export function subscribeCommunityEateries(
  onData: (eateries: Eatery[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'eateries';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: Eatery[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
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
          isCommunityAdded: true,
          authorUid: String(data.authorUid || ''),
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

export function subscribeReviews(
  onData: (reviews: ReviewItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = 'reviews';
  const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReviewItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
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
          helpfulCount: Number(data.helpfulCount || 0),
          createdAtText: formatTimestampVi(data.createdAt),
          isSeed: false,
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
  campus: 'FTU' | 'DAV' | 'VYA' | 'Khác';
  hygieneRating: number;
  speedRating: number;
  overallRating: number;
  confirmedAC: boolean;
  recommendedDish: string;
  comment: string;
  isWarning: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để gửi đánh giá.');

  const reviewId = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `reviews/${reviewId}`;
  const cleanName = (user.displayName || 'Sinh viên Chùa Láng').trim().slice(0, 80);
  const cleanComment = params.comment.trim().slice(0, 800);
  const cleanDish = params.recommendedDish.trim().slice(0, 100);
  const verifiedEdu = Boolean(user.emailVerified && isStudentEduEmail(user.email));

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

const ZONE_COORDS: Record<AreaZone, { lat: number; lng: number; mapX: number; mapY: number; walk: { FTU: number; DAV: number; VYA: number } }> = {
  'Ngõ 91 - Cạnh FTU': { lat: 21.0234, lng: 105.8051, mapX: 25, mapY: 28, walk: { FTU: 2, DAV: 5, VYA: 8 } },
  'Cổng & Cạnh DAV': { lat: 21.0226, lng: 105.8075, mapX: 54, mapY: 44, walk: { FTU: 4, DAV: 2, VYA: 5 } },
  'Ngõ 59 - Gần KTX VYA': { lat: 21.0218, lng: 105.8087, mapX: 73, mapY: 37, walk: { FTU: 6, DAV: 3, VYA: 2 } },
  'Mặt đường Chùa Láng': { lat: 21.0229, lng: 105.8064, mapX: 45, mapY: 60, walk: { FTU: 3, DAV: 3, VYA: 6 } },
};

export async function submitNewEatery(params: {
  name: string;
  category: EateryCategory;
  address: string;
  areaZone: AreaZone;
  priceMin: number;
  priceMax: number;
  hasAC: boolean;
  isFastTakeaway: boolean;
  signatureDish: string;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Vui lòng đăng nhập để đề xuất quán mới.');

  const eateryId = `eatery_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const zoneInfo = ZONE_COORDS[params.areaZone];
  const jitterX = (Math.random() - 0.5) * 8;
  const jitterY = (Math.random() - 0.5) * 8;

  const minP = Math.max(5000, Math.min(500000, Math.round(params.priceMin)));
  const maxP = Math.max(minP, Math.min(500000, Math.round(params.priceMax)));

  const payload = {
    name: params.name.trim().slice(0, 100),
    category: params.category,
    address: params.address.trim().slice(0, 160),
    areaZone: params.areaZone,
    priceMin: minP,
    priceMax: maxP,
    walkMinutesFtu: zoneInfo.walk.FTU,
    walkMinutesDav: zoneInfo.walk.DAV,
    walkMinutesVya: zoneInfo.walk.VYA,
    lat: Number((zoneInfo.lat + (Math.random() - 0.5) * 0.0004).toFixed(5)),
    lng: Number((zoneInfo.lng + (Math.random() - 0.5) * 0.0004).toFixed(5)),
    mapX: Math.min(90, Math.max(10, Math.round(zoneInfo.mapX + jitterX))),
    mapY: Math.min(88, Math.max(12, Math.round(zoneInfo.mapY + jitterY))),
    hasAC: Boolean(params.hasAC),
    isFastTakeaway: Boolean(params.isFastTakeaway),
    signatureDish: params.signatureDish.trim().slice(0, 120),
    authorUid: user.uid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'eateries', eateryId), payload);
    return eateryId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `eateries/${eateryId}`);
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
