# File upload flow

Source: `backend/src/upload/upload.controller.ts`, `backend/src/upload/upload.service.ts`, `backend/src/main.ts`.

## Sequence

1. **User** (typically a Supervisor during KYC, or a Farmer adding a resource image) opens a page with a file input.
2. The page script constructs a `FormData` and POSTs to `/api/upload`. (The page-level code likely uses `fetch` directly, not `apiClient.request`, because of `multipart/form-data`.)
3. **Network** → `POST /api/upload` with `Content-Type: multipart/form-data` and the file in the form data.
4. **Express**:
   - `helmet` allows the request.
   - `cors` allows it.
   - `json` and `urlencoded` parsers do NOT consume the body (multipart is different).
   - `RequestLoggingMiddleware` does NOT apply (UploadController is not bound).
5. **RolesGuard** (class-level on UploadController):
   - No `@Roles()` on the method → `return true` (any valid header pair can upload).
6. **ValidationPipe** does not run for `FileInterceptor` requests.
7. **Multer** parses the multipart body, applies the `FileInterceptor` config:
   - `limits.fileSize` (size cap).
   - `fileFilter` (MIME + extension whitelist).
8. **UploadController.upload** receives the file via `@UploadedFile() file`.
9. **UploadService.handle**:
   - Re-validates MIME + extension.
   - Validates magic numbers (e.g. `png` signature for image uploads).
   - Generates a unique filename: `<timestamp>-<hash>.<ext>`.
   - Writes the file to `backend/uploads/`.
   - Returns `{ url: '/uploads/<filename>' }`.
10. **ResponseInterceptor** wraps the result.
11. **HTTP 201** with envelope.
12. **Frontend** stores the URL and renders the image (or submits the URL to another endpoint).

## What goes wrong (failure paths)

| Failure | Where | HTTP |
| --- | --- | --- |
| File too large | Multer | 413 `Payload Too Large` |
| MIME not whitelisted | `fileFilter` | 400 `Unsupported file type` |
| Magic number mismatch | `UploadService` | 400 |
| Disk write fails | `fs.writeFile` | 500 |
| `RolesGuard` rejects | `RolesGuard` | 401/403 |

## The static-asset gap (F-002)

`main.ts` mounts the `frontend/` directory as static assets but **does not** mount `uploads/`. So:

- The file IS saved on disk.
- The URL `/uploads/<filename>` is returned in the response.
- But `GET /uploads/<filename>` returns 404.

This is finding F-002 in the audit. The recommended fix is one line in `main.ts`:

```ts
app.useStaticAssets(path.join(__dirname, '..', 'uploads'), { prefix: '/uploads/' });
```

## What the professor might ask

- **Q: How do you prevent malicious files?**
  A: Three layers: (1) MIME type whitelist at Multer's `fileFilter`; (2) extension whitelist; (3) magic-number verification in `UploadService`.
- **Q: Can I upload an executable?**
  A: No — the MIME and extension whitelists reject `.exe`, `.sh`, etc.
- **Q: What size limit do you enforce?**
  A: Multer's `limits.fileSize`. The exact value is in `upload.controller.ts`.
- **Q: Why does the URL 404?**
  A: Because `main.ts` does not mount `uploads/` as a static directory. This is a known bug (F-002).
