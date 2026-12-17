/**
 * Verification specification test cases for LángFood Firestore Security Rules.
 * Covers the 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 */
export const dirtyDozenPayloads = [
  { name: 'Identity Spoofing', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { authorUid: 'other_uid' } },
  { name: 'Student Badge Spoofing', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { isStudentVerified: true, email: 'user@gmail.com' } },
  { name: 'Shadow Field Injection', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { featured: true } },
  { name: 'Oversized ID Poisoning', collection: 'reviews', expected: 'PERMISSION_DENIED', docId: 'a'.repeat(300) },
  { name: 'Rating Out-of-Bounds', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { hygieneRating: 99 } },
  { name: 'Client Timestamp Forgery', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { createdAt: '2099-01-01T00:00:00Z' } },
  { name: 'Cross-User Bookmark Tampering', collection: 'users/userB/bookmarks', expected: 'PERMISSION_DENIED' },
  { name: 'PII Scraping on Combo Submissions', collection: 'comboSubmissions', expected: 'PERMISSION_DENIED' },
  { name: 'Self-Approving Vendor Combo', collection: 'comboSubmissions', expected: 'PERMISSION_DENIED', payload: { status: 'approved' } },
  { name: 'Vote Inflation Attack', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { helpfulCount: 9999 } },
  { name: 'Immutable Field Overwrite', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { eateryId: 'different_eatery' } },
  { name: 'Comment Payload Exhaustion', collection: 'reviews', expected: 'PERMISSION_DENIED', payload: { comment: 'x'.repeat(2000) } },
];
