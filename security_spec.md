# GAUWSA Security Specification (Phase 0)

## 1. Data Invariants
1. **Verified Identity**: No write operation is allowed unless `request.auth != null && request.auth.token.email_verified == true`.
2. **Self-Assigned Role Prevention**: A user registering at `/users/{userId}` can only set `role == "STUDENT"` (never `"ADMIN"`), and cannot modify `role` on update unless they are already an admin (`isAdmin()`).
3. **Member Ownership & Role Integrity**: A member profile at `/members/{memberId}` must have `memberId == request.auth.uid` and `userId == request.auth.uid` on create. Non-admins can only create with `role == "Member"` and cannot change `role` on update.
4. **PII Isolation**: `email` (`/users/{userId}/private/info`) and `phoneNo` (`/members/{memberId}/private/contact`) are strictly readable/writable only by the owner (`request.auth.uid`) or `isAdmin()`.
5. **Admin-Only Content**: Uploading/deleting gallery `media`, creating `notifications`, and editing `associationProfile` are restricted to `isAdmin()`.
6. **Temporal Integrity & Immutability**: `createdAt` and `updatedAt` must equal `request.time`; `userId` and `createdAt` are immutable on update.
7. **Strict Keys & Size Limits**: Every document create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update enforces `affectedKeys().hasOnly(...)` and runs `isValid[Entity]()`; every string enforces `.size()` limits; every single-doc operation enforces `isValidId()`.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Privilege Escalation on User Create**: `POST /users/{uid}` with `{ "uid": uid, "name": "Attacker", "username": "atk", "role": "ADMIN", "createdAt": request.time, "updatedAt": request.time }` -> Denied (`role != "STUDENT"`).
2. **Shadow Field Injection on User Create**: `POST /users/{uid}` with extra field `"isAdmin": true` -> Denied (`hasOnly` rejects ghost key).
3. **Cross-User Profile Spoofing**: Authenticated as `uidA`, `POST /users/{uidB}` with `"uid": uidA` -> Denied (`uid != userId`).
4. **PII Email Leak Read**: Authenticated as `uidA`, `GET /users/{uidB}/private/info` -> Denied (`!isOwner(uidB) && !isAdmin()`).
5. **PII Phone Leak Read**: Authenticated as `uidA`, `GET /members/{uidB}/private/contact` -> Denied (`!isOwner(uidB) && !isAdmin()`).
6. **Member Role Escalation on Update**: Non-admin updates `/members/{uidA}` changing `"role": "Chair-Person"` -> Denied (`affectedKeys` excludes `role` for non-admins).
7. **Non-Admin Gallery Upload**: Student creates `/media/{id}` -> Denied (`!isAdmin()`).
8. **Non-Admin Notification Broadcast**: Student creates `/notifications/{id}` -> Denied (`!isAdmin()`).
9. **Non-Admin Hall of Fame Edit**: Student updates `/associationProfile/main-profile` -> Denied (`!isAdmin()`).
10. **Chat Message Spoofing**: Authenticated as `uidA`, creates `/messages/{id}` with `"userId": uidB` -> Denied (`userId != request.auth.uid`).
11. **ID Poisoning / Resource Exhaustion**: Write to `/messages/{150_char_invalid_id}` or `content` > 2000 chars -> Denied (`isValidId` / `size()` limit).
12. **Client Timestamp Forgery**: Create `/messages/{id}` with backdated `createdAt` (`createdAt != request.time`) -> Denied (temporal integrity check).
