# FarmOps — Merge Conflicts Resolution Record

This document records the 10 merge conflicts encountered and resolved when merging the incoming remote commits from GitHub (`origin/main`) with the local branch on `main` (commit `d1437dc`).

---

## 1. Overview of Merged Branches

* **Remote (`origin/main`)**: 8 incoming commits containing Agribazaar marketplace endpoints, Crop Timeline activity updates, and name utility helpers (`buildDisplayName`).
* **Local (`main`)**: Comprehensive feature implementation of:
  1. Dedicated **Complete Farmer Profile** multi-step page with auto-calculated land acreage and individual crop soil types.
  2. Supervisor Plan structure: strictly **3 plan categories** $\times$ **3 farmers max per plan** = **9 farmers max total per supervisor**.
  3. Supervisor Verification with multiple certifications (Name, Description, and Document upload).
  4. Real-time Supervisor Capacity & Quota card ($X/9$ total, $X/3$ per-plan progress bars) and incoming supervision request actions.
  5. Isolated Farmer $\leftrightarrow$ Supervisor messaging permissions enforcing active supervision relationships.

---

## 2. File-by-File Conflict Analysis & Resolution

### 1. `backend/src/auth/auth.controller.ts`
* **Conflict Area**: Property definitions in `RegisterDto`.
* **Remote Version**: Added optional `lastName?: string` property.
* **Local Version**: Added optional `firstName?: string` and `lastName?: string` properties.
* **Resolution**: Unified `RegisterDto` to cleanly declare both `firstName` and `lastName` with appropriate `@ApiPropertyOptional()`, `@IsString()`, and `@IsOptional()` decorators.

---

### 2. `backend/src/auth/auth.service.ts`
* **Conflict Area**: Name parsing and registration status handling in `register()`.
* **Remote Version**: Used `buildDisplayName(data.firstName, data.lastName)`.
* **Local Version**: Parsed whitespace tokens from `data.name` or `firstName`/`lastName` and initialized `PENDING_VERIFICATION` status for supervisors and `farmerProfileCompleted` tracking.
* **Resolution**: Reconciled both behaviors by passing tokenized first and last names through `buildDisplayName(fName, lName, rawName)` while preserving `initialStatus` and `farmerProfileCompleted` flags.

---

### 3. `backend/src/common/interceptors/normalize-fields.interceptor.ts`
* **Conflict Area**: Name token normalization in `NormalizeUserFieldsInterceptor`.
* **Remote Version**: Added logic to eliminate duplicated first/last name tokens (e.g. "Ramesh Ramesh" $\rightarrow$ "Ramesh").
* **Local Version**: Handled whitespace trimming and string splitting for multi-word full names.
* **Resolution**: Combined whitespace trimming with case-insensitive token deduplication to ensure consistent name formatting across all incoming API requests.

---

### 4. `backend/src/users/users.repository.ts`
* **Conflict Area**: Name generation in `create()` and `update()` methods.
* **Remote Version**: Replaced string concatenation with `buildDisplayName()`.
* **Local Version**: Managed farmer profile completion flags, relational worker assignments (`assignedFarmerId`), and default credentials.
* **Resolution**: Standardized both `create()` and `update()` on `buildDisplayName()` while retaining all role assignments, status flags, and generated passwords.

---

### 5. `backend/src/users/users.service.ts`
* **Conflict Area**: `normalizeUserInput()` helper function.
* **Remote Version**: Replaced custom string checks with `buildDisplayName()`.
* **Local Version**: Used inline ternary string templates.
* **Resolution**: Unified on `buildDisplayName()` with safe regex whitespace tokenization.

---

### 6. `frontend/api-client.js`
* **Conflict Area 1 (Base API URL Resolution)**:
  * *Remote*: Implemented `resolveDefaultBase()` function that points localhost/127.0.0.1 to backend port `:3000` while utilizing `window.location.origin` in production environments.
  * *Local*: Used static `PAGE_ORIGIN` defaulting to `:8000`.
  * *Resolution*: Adopted `resolveDefaultBase()` to ensure seamless local frontend-to-backend communication on port `:3000`.
* **Conflict Area 2 (`ensureFarmerUser` Helper)**:
  * *Resolution*: Applied `.trim().split(/\s+/)` to prevent empty whitespace tokens during automatic farmer user provisioning.

---

### 7. `frontend/profile-settings-farmer/script.js`
* **Conflict Area**: Farmer profile, subscription, and supervisor information rendering.
* **Remote Version**: Contained placeholder stubs `renderSubscription()` and `renderSupervisor()`.
* **Local Version**: Contained complete multi-crop rendering (crops, varieties, individual soil types, season tags, acreages), farming details (irrigation, experience, workers, support needs), profile edit navigation, and dynamic supervision agreement loading via `api.getMyFarmerSupervisions()`.
* **Resolution**: Retained the complete farmer profile renderer and populated supervisor contact cards (`qualification`, `experience`, `serviceArea`) dynamically.

---

### 8. `frontend/register/script.js`
* **Conflict Area**: Name extraction during registration form submission.
* **Remote Version**: Basic array splitting on raw input.
* **Local Version**: Extracted `firstName`, `lastName`, and computed `computedFullName` to prevent duplicated tokens upon submission.
* **Resolution**: Preserved `computedFullName`, passing structured first/last names and full display name to `api.register()`.

---

### 9. `frontend/supervisor-dashboard/index.html`
* **Conflict Area**: Dashboard layout cards.
* **Remote Version**: Missing capacity quota and service plan categories sections.
* **Local Version**: Included the **Supervisor Capacity & Quota Management Card** ($X/9$ total, $X/3$ per-plan progress bars) and the **Service Plans (3 Categories)** section.
* **Resolution**: Retained both the Capacity Quota card and Service Plans card.

---

### 10. `backend/data/byteflow-data.json`
* **Conflict Area**: JSON store state divergence.
* **Remote Version**: Added Agribazaar marketplace products and crop timeline records.
* **Local Version**: Added default 3-plan category templates, supervision agreements, and verification status entries.
* **Resolution**: Programmatically merged all dataset collections by entity ID, preserving all remote Agribazaar data and all local supervision and plan data with zero loss.

---

## 3. Verification & Test Summary

* **TypeScript Compilation**: `npm run build` completed with exit code `0`.
* **Supervisor Capacity & Chat Test Suite**: `backend/test-full-capacity-and-chat.js` passed 100%:
  - Verified 3-plan category structure per supervisor.
  - Enforced rejection of 4th plan creations.
  - Verified plan enrollment capacity limit ($3/3$).
  - Verified 4th farmer application rejection on full plans ($400$).
  - Verified chat access restriction (assigned farmer allowed $201$, unassigned farmer forbidden $403$).
  - Verified slot liberation upon supervision cancellation ($3/3 \rightarrow 2/3$) and re-enrollment.
* **Supervisor Verification & Certifications Test**: `scratch/test-supervisor-flow.js` passed 100%.
* **Supervision Response Flow Test**: `scratch/test-supervision-response.js` passed 100%.
