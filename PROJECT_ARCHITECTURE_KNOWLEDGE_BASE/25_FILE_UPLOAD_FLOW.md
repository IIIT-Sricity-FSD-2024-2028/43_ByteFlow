# 25 — File Upload Flow (Extended)

See also `flows/07_FILE_UPLOAD_FLOW.md`. This document focuses on the security properties of the upload pipeline.

## Pipeline layers

1. **Multer `fileFilter`** — extension + MIME whitelist.
2. **Multer `limits.fileSize`** — size cap.
3. **`UploadService.handle`** — magic-number verification.
4. **`backend/uploads/` directory** — destination.

## Where the security boundary sits

- The boundary is at the `UploadService` and Multer's `fileFilter`.
- After Multer accepts the file, the service re-validates that the file content matches the declared MIME (e.g. PNG magic bytes for `image/png`). This catches attackers who renamed an `.exe` to `.png`.
- The service also rejects suspiciously named files.

## What's missing

- No antivirus scan.
- No content-type sniffing beyond magic numbers.
- No storage outside the project tree.
- Static serving is not configured for the destination directory (F-002).
