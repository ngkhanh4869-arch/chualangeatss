# Security Specification — LángFood Firestore Rules

## 1. Data Invariants
1. **Default-Deny Safety Net**: Mọi đường dẫn không khai báo rõ ràng đều bị chặn đọc và ghi.
2. **Identity Integrity**: Mọi thao tác tạo `eateries`, `reviews`, `reviewVotes`, `bookmarks`, `comboSubmissions` đều bắt buộc `request.auth.uid == incoming().authorUid` và `request.auth.token.email_verified == true`.
3. **Anti-Badge-Spoofing**: Trường `isStudentVerified` trên `reviews` chỉ được phép là `true` nếu email đã xác thực kết thúc bằng `.edu.vn`.
4. **PII Isolation**: Số điện thoại chủ quán trong `comboSubmissions` chỉ chủ sở hữu (`authorUid`) hoặc quản trị viên (`ngkhanh4869@gmail.com`) mới được đọc; không lưu email hay số điện thoại trong `reviews` công khai.
5. **Immutable & Server Timestamp Integrity**: `createdAt == request.time` khi tạo mới, `authorUid` và `createdAt` bất biến khi cập nhật.
6. **Helpful Vote Atomicity**: Khi tăng `helpfulCount` trên `reviews`, chỉ được thay đổi đúng `+1` hoặc `-1` và chỉ được sửa duy nhất khóa `helpfulCount`.
7. **Status Terminal / Privilege Guard**: Người dùng tạo `comboSubmissions` luôn bắt buộc `status == 'pending'`, không thể tự duyệt `'approved'`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing**: Tạo review với `authorUid: "someone_else"`. -> `PERMISSION_DENIED`
2. **Student Badge Spoofing**: Tạo review bằng tài khoản Gmail thường với `isStudentVerified: true`. -> `PERMISSION_DENIED`
3. **Shadow Field Injection**: Tạo review kèm trường ẩn `isAdmin: true` hoặc `featured: true`. -> `PERMISSION_DENIED`
4. **Oversized ID Poisoning**: Ghi vào `/reviews/` với ID dài 300 ký tự hoặc chứa ký tự đặc biệt `/..`. -> `PERMISSION_DENIED`
5. **Rating Out-of-Bounds**: Gửi `hygieneRating: 99` hoặc `speedRating: 0`. -> `PERMISSION_DENIED`
6. **Client Timestamp Forgery**: Gửi `createdAt` là ngày trong tương lai thay vì `serverTimestamp()`. -> `PERMISSION_DENIED`
7. **Cross-User Bookmark Tampering**: User A cố đọc hoặc xóa `/users/userB/bookmarks/eatery1`. -> `PERMISSION_DENIED`
8. **PII Scraping on Combo Submissions**: User A gọi `list` toàn bộ `/comboSubmissions` không lọc `authorUid`. -> `PERMISSION_DENIED`
9. **Self-Approving Vendor Combo**: Tạo `comboSubmissions` với `status: "approved"`. -> `PERMISSION_DENIED`
10. **Vote Inflation Attack**: Cập nhật review của người khác để đặt `helpfulCount: 9999`. -> `PERMISSION_DENIED`
11. **Immutable Field Overwrite**: Cập nhật review để đổi `eateryId` hoặc `authorUid`. -> `PERMISSION_DENIED`
12. **Comment Payload Exhaustion**: Gửi chuỗi `comment` dài 5000 ký tự vượt quá giới hạn 800 ký tự. -> `PERMISSION_DENIED`
