# Upload module

## Purpose

File upload with security validation.

## Files

- `backend/src/upload/upload.controller.ts`
- `backend/src/upload/upload.service.ts`
- `backend/src/upload/upload.service.spec.ts`
- `backend/src/upload/upload.module.ts`

## Endpoints

- `POST /api/upload`

## Behaviour

- Uses Multer with a `fileFilter` and `limits`.
- `UploadService.handle` re-validates MIME and magic numbers.
- Saves to `backend/uploads/`.
- Returns `{ url: '/uploads/<filename>' }`. The URL 404s (F-002).
- Has its own spec file.
