# ByteFlow: Project Structure & Crop Timeline Workflow Analysis

## 📋 Project Overview

**ByteFlow** is a comprehensive Farm Operations & Activity Management Platform with a **single-port full-stack architecture**:
- **Backend**: NestJS server running on port 8000
- **Frontend**: Static HTML/CSS/JS served by the same NestJS backend
- **Database**: PostgreSQL with TypeORM ORM
- **Real-time Communication**: Socket.io WebSockets
- **Authentication**: JWT-based with role-based access (Superuser, Supervisor, Farmer, Worker)

### Core Stakeholders
1. **Farmers** - Farm owners who plan crops and request supervisor guidance
2. **Supervisors** - Expert advisors who inspect farms and build crop timelines
3. **Workers** - Field staff who execute tasks and report issues
4. **Superusers** - System administrators

---

## 🗂️ Project Directory Structure

```
43_ByteFlow/
├── backend/                    # NestJS server
│   ├── src/
│   │   ├── crops/             # Crop management module
│   │   │   ├── crops.controller.ts
│   │   │   ├── crops.service.ts
│   │   │   ├── crops.repository.ts
│   │   │   ├── entities/crop.entity.ts
│   │   │   └── dto/
│   │   │       ├── create-crop.dto.ts
│   │   │       ├── update-crop.dto.ts
│   │   │       └── update-crop-timeline.dto.ts
│   │   ├── messages/          # Messaging system (notifications)
│   │   ├── supervisions/      # Supervisor-farmer relationships
│   │   ├── inspections/       # Farm inspection tracking
│   │   ├── users/             # User management
│   │   ├── auth/              # Authentication
│   │   └── common/            # Shared utilities, enums, guards
│   └── package.json
├── frontend/                   # Static web application
│   ├── api-client.js          # API & WebSocket client
│   ├── global/                # Global styles and utilities
│   ├── crop-timeline-view/    # Farmer's timeline request interface
│   ├── supervisor-crop-timelines/  # Supervisor's timeline builder
│   ├── supervisor-dashboard/  # Supervisor's main dashboard
│   ├── farmer-dashboard/
│   ├── [50+ feature folders]
│   └── index.html (or feature subdirectories)
└── start.sh                    # Unified startup script

```

---

## 🎯 The Crop Timeline Workflow (Already Implemented)

The workflow enables farmers to request crop activity timelines from supervisors, with supervisors building and confirming comprehensive cultivation schedules.

### **Phase 1: Farmer Requests Timeline**

**Where**: `/frontend/crop-timeline-view/index.html`

**How it works**:
1. Farmer navigates to "Crop Timeline" view
2. Farmer selects a crop from their list
3. Crop details are displayed (variety, area, season, sowing date, soil type, irrigation type, budget, expected yield)
4. Banner shows current status:
   - "Pending" - No request sent yet
   - "Requested" - Awaiting supervisor response (shows spinner)
   - "Confirmed" - Timeline has been built and approved by supervisor (shows full timeline)
5. Farmer clicks "Request Activity Timeline" button

**API Call**:
```javascript
POST /api/crops/:id/timeline/request
Headers: x-user-id, x-role
```

**Backend Processing** (`crops.service.ts`):
1. Verifies farmer owns the crop
2. Updates crop status to `"requested"`
3. **Sends automated message to farmer's assigned supervisor** containing:
   - Farmer name
   - Crop name
   - Complete crop details (variety, area, season, sowing date, harvest date, field, soil type, irrigation type, budget, expected yield, farmer notes)
4. Broadcasts update via WebSocket

**Result**: 
- Crop status changes to "requested"
- Supervisor receives notification/message with full crop context

---

### **Phase 2: Supervisor Receives & Views Request**

**Where**: `/frontend/supervisor-dashboard/index.html`

**How it works**:
1. Supervisor sees dashboard with multiple sections
2. "Crop Timeline Requests" section displays all pending/requested crops
3. Each crop card shows:
   - Farmer name and crop name
   - Sowing date
   - Status badge ("Requested" in yellow, "Pending" in gray)
   - "Assign Timeline" button
4. Crops with status="requested" get highlighted

**Code** (`supervisor-dashboard/script.js`):
```javascript
async function loadCropTimelineRequests() {
  // Fetches crops assigned to this supervisor that aren't confirmed
  // Enriches with farmer names
  // Renders in sidebar
}
```

**What supervisor sees**:
```
Crop Timeline Requests
├─ Wheat (Farmer: John Doe)
│  Status: Requested | Sowing: 2024-10-15
│  [Assign Timeline]
├─ Rice (Farmer: Jane Smith)
│  Status: Pending | Sowing: 2024-11-01
│  [Assign Timeline]
```

---

### **Phase 3: Supervisor Builds Timeline**

**Where**: `/frontend/supervisor-crop-timelines/index.html`

**How it works**:

1. **Crop Overview**:
   - Page organized by farmer (groups all crops by farmer)
   - Each farmer section shows all their crops in a grid
   - Crops with "Requested" status are highlighted

2. **Crop Card Shows**:
   - Crop name & variety
   - Season, sowing date, area, field, soil type, irrigation type
   - Budget and expected yield
   - Farmer's notes
   - Timeline status badge
   - "View" and "Assign Timeline" buttons

3. **Supervisor Clicks "Assign Timeline"**:
   - Opens large modal dialog
   - Displays crop summary (all crop details)
   - **Timeline Editor Features**:
     - "Suggest Standard Timeline" button - Auto-generates typical activities
     - "Add Event" button - Manually add timeline events
     - Event fields for each row:
       - Date (YYYY-MM-DD)
       - Type (sowing, irrigation, weeding, fertilizing, pest-control, harvesting)
       - Title (custom name)
       - Description
     - Delete event button (x)

4. **Supervisor Options**:
   - "Save Draft" - Save timeline without sending to farmer
   - "Assign & Send to Farmer" - Confirms timeline, locks it, and notifies farmer

**Example Timeline Events Created**:
```
1. Sowing (2024-10-15)      - Field preparation and seed sowing
2. Irrigation 1 (2024-10-30) - First watering cycle
3. Weeding 1 (2024-11-15)   - Weed control
4. Fertilizing 1 (2024-11-20) - Nutrient application
5. Pest Control (2024-12-05)  - Pest management
6. Irrigation 2 (2024-12-20)   - Second watering
7. Harvesting (2025-01-30)    - Crop harvesting
```

**API Calls**:
```javascript
// Save as draft
PUT /api/crops/:id/timeline
Body: { timeline: [...events], timelineStatus: "pending" }

// Confirm and send to farmer
POST /api/crops/:id/timeline/confirm
Body: { timeline: [...events], timelineStatus: "confirmed" }
Headers: x-user-id (supervisor), x-role (supervisor)
```

**Backend Processing**:
1. Validates supervisor is assigned to farmer's farm
2. Stores timeline in crop record
3. Updates `timelineStatus` to "confirmed"
4. Sets `timelineConfirmedBy` (supervisor ID)
5. Sets `timelineConfirmedAt` (confirmation timestamp)
6. Broadcasts WebSocket event

---

### **Phase 4: Farmer Views Confirmed Timeline**

**Where**: `/frontend/crop-timeline-view/index.html` (same page)

**How it works**:

1. **Status Banner Updates**:
   - Shows "✓ Timeline confirmed by your supervisor on [Date]"
   - Instructions: "Follow the schedule below"

2. **Timeline Display**:
   - Renders all events in chronological order
   - Each event shows:
     - Icon (based on event type)
     - Title
     - Date (formatted)
     - Description
     - Status: "Completed" (if date is past) or "Upcoming" (if date is future)

3. **Visual Timeline**:
   - Vertical timeline with cards
   - Color-coded by event type
   - Past events marked as "Completed"
   - Future events marked as "Upcoming"

**Example Farmer View**:
```
✓ Timeline confirmed by your supervisor on Jan 10, 2025.
Follow the schedule below.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

🌱 Sowing/Planting - Oct 15, 2024 [Completed]
   Field preparation and seed sowing

💧 Irrigation 1 - Oct 30, 2024 [Completed]
   First watering cycle

🌿 Weeding 1 - Nov 15, 2024 [Completed]
   Weed control measures

🥗 Fertilizing 1 - Nov 20, 2024 [Completed]
   Nutrient application

🐛 Pest Control - Dec 5, 2024 [Completed]
   Pest management treatment

💧 Irrigation 2 - Dec 20, 2024 [Upcoming]
   Second watering cycle

🌾 Harvesting - Jan 30, 2025 [Upcoming]
   Crop harvesting
```

---

## 🔄 Complete Data Flow

```
┌─────────────────────────────────────────────────────────────────┐
│ 1. FARMER: Crop Timeline View Page                              │
│    - Sees crop with "Pending" status                             │
│    - Clicks "Request Activity Timeline"                          │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                    POST /api/crops/:id/timeline/request
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 2. BACKEND: Crops Service                                       │
│    - Updates crop.timelineStatus = "requested"                   │
│    - Sends MESSAGE to farmer's supervisor                        │
│    - Broadcasts WebSocket update                                 │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 3. SUPERVISOR: Dashboard                                         │
│    - Receives WebSocket notification                             │
│    - "Crop Timeline Requests" section updates                    │
│    - Shows new request with farmer & crop details                │
│    - Clicks "Assign Timeline"                                    │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                    Navigate to supervisor-crop-timelines
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 4. SUPERVISOR: Crop Timelines Builder                            │
│    - Sees farmer's crop with full details                        │
│    - Opens timeline modal editor                                 │
│    - Creates/suggests timeline events                            │
│    - Clicks "Assign & Send to Farmer"                            │
└──────────────────────────────┬──────────────────────────────────┘
                               │
              POST /api/crops/:id/timeline/confirm
              Body: {timeline: [...], timelineStatus: "confirmed"}
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 5. BACKEND: Crops Service                                       │
│    - Stores timeline events                                      │
│    - Updates timelineStatus = "confirmed"                        │
│    - Records supervisor ID & timestamp                           │
│    - Broadcasts WebSocket update                                 │
└──────────────────────────────┬──────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│ 6. FARMER: Crop Timeline View Page                               │
│    - Receives WebSocket notification                             │
│    - Status banner changes to "Confirmed"                        │
│    - Full timeline renders with all events                       │
│    - Events marked as "Completed" or "Upcoming"                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 💾 Database Schema (Crop Entity)

```typescript
@Entity("crops")
export class Crop {
  id: number;
  name: string;
  variety?: string;
  area: number;
  field?: string;
  season: CropSeason;  // "kharif" | "rabi" | "zaid"
  sowingDate?: string;
  harvestDate?: string;
  status: CropStatus;  // "growing" | "harvested" | "planning"
  health: number;
  irrigationType?: string;
  soilType?: string;
  estimatedBudget: number;
  expectedYield: number;
  notes?: string;
  createdBy: number;   // Farmer ID
  createdAt: Date;
  
  // Timeline fields
  timeline?: any[];           // Array of timeline events
  timelineStatus?: string;    // "pending" | "requested" | "confirmed"
  timelineConfirmedBy?: number;  // Supervisor ID
  timelineConfirmedAt?: string;  // ISO timestamp
  updatedAt: Date;
}
```

---

## 🔧 API Endpoints Summary

### Crop Management
| Method | Endpoint | Role | Purpose |
|--------|----------|------|---------|
| GET | `/crops` | All | List all crops |
| GET | `/crops/:id` | All | Get specific crop |
| POST | `/crops` | Farmer/Supervisor | Create new crop |
| PUT | `/crops/:id` | Farmer/Supervisor | Update crop details |
| DELETE | `/crops/:id` | Farmer/Supervisor | Delete crop |

### Timeline Management
| Method | Endpoint | Role | Purpose |
|--------|----------|------|---------|
| GET | `/crops/:id/timeline` | All | Get current timeline status |
| POST | `/crops/:id/timeline/request` | Farmer | Request timeline from supervisor |
| PUT | `/crops/:id/timeline` | Supervisor | Save timeline draft |
| POST | `/crops/:id/timeline/confirm` | Supervisor | Confirm & send timeline to farmer |

---

## 🎨 Frontend Architecture

### API Client (`api-client.js`)
- Centralized API communication layer
- JWT token management via localStorage
- WebSocket connection management
- Retry logic for failed requests
- Methods:
  - `getCrops()`
  - `getCropById(id)`
  - `createCrop(dto)`
  - `updateCrop(id, dto)`
  - `requestCropTimeline(id)` ← **Farmer requests**
  - `saveCropTimeline(id, timeline)` ← **Supervisor drafts**
  - `confirmCropTimeline(id, timeline)` ← **Supervisor confirms**
  - `getFarmersBySupervisor(supervisorId)` ← Load farmer data

### Key Pages

1. **Crop Timeline View** (`crop-timeline-view/`)
   - Farmer interface
   - Lists all farmer's crops
   - Shows crop details
   - "Request Activity Timeline" action
   - Displays confirmation status

2. **Supervisor Crop Timelines** (`supervisor-crop-timelines/`)
   - Supervisor interface
   - Organizes crops by farmer
   - Timeline editor modal
   - Suggest/build timeline
   - Confirm & send button

3. **Supervisor Dashboard** (`supervisor-dashboard/`)
   - Supervisor's home page
   - Notifications of requests
   - Quick access to crop timeline requests
   - Link to full timeline builder

---

## 📡 Communication & Notifications

### Message System
- When farmer requests timeline, a **message** is automatically created
- Message contains full crop details
- Sent to farmer's assigned supervisor
- Visible in supervisor's messaging interface

### WebSocket Real-time Updates
- `cropChange` events for timeline status updates
- Farmers see immediate status updates
- Supervisors notified of new requests

---

## 🔐 Access Control

### Farmer
- ✅ View own crops
- ✅ Request timeline for own crops
- ✅ View confirmed timeline

### Supervisor
- ✅ View crops of assigned farmers
- ✅ Receive timeline requests
- ✅ Build & confirm timelines
- ✅ Save draft timelines

### Superuser
- ✅ Full system access
- ✅ Override any timeline decisions

---

## ⚡ Quick Start Commands

```bash
# Install dependencies (first time only)
npm install

# Start the application
./start.sh

# The server will start on port 8000
# Farmer: http://localhost:8000/frontend/farmer-dashboard/
# Supervisor: http://localhost:8000/frontend/supervisor-dashboard/
```

---

## 📝 Current Workflow Status

✅ **Fully Implemented**:
- Farmer crop creation and management
- Farmer can request timeline
- Supervisor-farmer relationship tracking
- Supervisor dashboard shows pending requests
- Supervisor can build and confirm timelines
- Farmer sees confirmation status
- Real-time WebSocket updates

✅ **Features Included**:
- Auto-message to supervisor with crop details
- Timeline event creation (sowing, irrigation, weeding, fertilizing, pest control, harvesting)
- Draft save before confirmation
- Event type categorization with icons
- Past vs. future event marking
- Crop details display throughout workflow

---

## 🚀 Next Steps (If Enhancement Needed)

Potential enhancements:
1. Add timeline modification by farmer (if supervisor allows)
2. Add activity tracking (mark events as completed)
3. Add alerts/reminders for upcoming activities
4. Generate reports on timeline adherence
5. Add photo/evidence uploads for completed activities
6. Weather integration for irrigation adjustments
7. Yield prediction based on timeline execution

---

## 📞 Key Contacts/Support

For questions about:
- **Crop management**: Check `crops.service.ts`
- **Timeline workflow**: Check `crops.controller.ts` and timeline DTOs
- **UI/UX**: Check corresponding HTML/CSS/JS files
- **Database**: Check `crop.entity.ts` schema
- **Real-time**: Check `broadcast.gateway.ts` and `api-client.js`

