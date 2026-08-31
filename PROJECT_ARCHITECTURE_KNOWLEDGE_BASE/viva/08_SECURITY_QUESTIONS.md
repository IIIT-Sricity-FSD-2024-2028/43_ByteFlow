# Security Q&A (30+)

---

**Q1. How is authentication implemented?**
A: JWT for `/auth/me`, custom header (`x-role` + `x-user-id`) for everything else. See `10_AUTHENTICATION.md` and `11_AUTHORIZATION_RBAC.md`.

**Q2. How is the password stored?**
A: bcrypt-hashed. See `backend/src/auth/auth.service.ts` `validateUser`.

**Q3. Is HTTPS used?**
A: No. The server uses HTTP. TLS would need to be terminated by a reverse proxy.

**Q4. How is the JWT signed?**
A: HS256 with `JWT_SECRET` from `.env`.

**Q5. How long does the JWT last?**
A: 24 hours.

**Q6. Is there a refresh token?**
A: No. When the JWT expires, the user logs in again.

**Q7. What is CORS?**
A: Allow-list driven by `CORS_ORIGINS`. The current origin is always allowed. `credentials: true`, methods `GET, POST, PUT, PATCH, DELETE, OPTIONS`. See `main.ts`.

**Q8. What is `helmet` doing?**
A: Setting `X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`. CSP is intentionally disabled.

**Q9. Why is CSP disabled?**
A: The legacy frontend has inline scripts and styles. Enabling CSP would break the UI. The team plans to migrate to nonce/hash-based CSP later.

**Q10. What is `ValidationPipe` doing?**
A: Validating DTOs, transforming payloads, stripping unknown properties, rejecting requests with extra properties. See `main.ts`.

**Q11. How are SQL injections prevented?**
A: N/A — there is no SQL.

**Q12. How are XSS attacks mitigated?**
A: CSP is off, so browser-level protection is minimal. The frontend uses template strings carefully, but a full audit of the inline scripts is not done.

**Q13. How is CSRF prevented?**
A: N/A — there are no cookies. If you switch to cookie-based auth, you'd need CSRF tokens.

**Q14. Where is the rate limiter?**
A: `backend/src/common/middleware/rate-limit.middleware.ts`. It is implemented but not wired. `RateLimitModule` is not in `AppModule.imports`.

**Q15. What would you change to make the rate limiter active?**
A: Add `RateLimitModule` to `AppModule.imports`, then in `AppModule.configure(consumer)`, apply the middleware globally or to specific routes.

**Q16. Is there brute-force protection on login?**
A: No (the rate limiter is not active).

**Q17. How are file uploads protected?**
A: MIME whitelist, extension whitelist, magic-number check, size cap. See `backend/src/upload/upload.controller.ts` and `upload.service.ts`.

**Q18. Can I upload an `.exe`?**
A: No. The MIME/extension whitelist rejects it.

**Q19. Can I upload a PNG renamed to `.exe`?**
A: No. The magic-number check in `UploadService` validates the file content matches the declared MIME.

**Q20. Where are uploaded files stored?**
A: `backend/uploads/`. The file is saved, but the URL 404s because the directory is not mounted as static. F-002.

**Q21. What is the most serious security finding?**
A: F-001 — `GET /api/users` returns the full user list without a role check because `findAll` lacks `@Roles()`. Any caller with valid `x-role` + `x-user-id` can read it.

**Q22. What is the second most serious finding?**
A: F-002 — uploaded file URLs 404. This is more of a UX bug than a security bug, but it is a regression in the upload flow.

**Q23. How is the JWT stored on the client?**
A: `localStorage`. This is XSS-vulnerable.

**Q24. How would you store the JWT safely?**
A: In an `httpOnly; Secure; SameSite=Lax` cookie. Requires backend changes.

**Q25. How are passwords verified?**
A: `bcrypt.compare(plain, hash)` in `AuthService.validateUser`.

**Q26. What is the difference between authentication and authorization?**
A: AuthN = who you are (login). AuthZ = what you can do (RolesGuard).

**Q27. Where is authorization enforced?**
A: `RolesGuard` (`backend/src/common/guards/roles.guard.ts`) on every controller with `@UseGuards(RolesGuard)`.

**Q28. Can the frontend override authorization?**
A: No. The frontend only sends the headers; the server re-reads the user and verifies the role.

**Q29. What is the maximum JSON body size?**
A: 10MB (`main.ts`). This is intentional for the legacy supervisor KYC flow.

**Q30. What is the size limit for uploads?**
A: Configured in `upload.controller.ts` (Multer `limits.fileSize`). See the file for the exact value.

**Q31. How are secrets managed?**
A: In `backend/.env`, gitignored. `backend/.env.example` is committed as a template.

**Q32. What happens if `.env` is missing?**
A: `main.ts` throws `JWT_SECRET is not set`. The app fails to start.

**Q33. Are there any audit logs?**
A: No separate audit log. All requests and errors are logged to `backend/logs/app-*.log` and `error-*.log`. There is no "user X did action Y" log specifically.

**Q34. How is sensitive data handled in logs?**
A: The request log truncates header values to 64 chars. User id and role are logged. The JWT itself is not logged.

**Q35. What is the WebSocket CORS?**
A: `*` in `BroadcastGateway`. This is a gap.

**Q36. How is in-memory data protected?**
A: Only by OS-level file permissions on `backend/data/byteflow-data.json`. Anyone with file system access can read or write the file.

**Q37. How are passwords reset?**
A: They aren't. There is no password-reset flow.

**Q38. How is account deletion handled?**
A: `DELETE /api/users/:id` removes the user from the store. The frontend calls this from admin pages.
