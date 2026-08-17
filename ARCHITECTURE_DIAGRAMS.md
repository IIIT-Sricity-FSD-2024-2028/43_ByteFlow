# ByteFlow Architecture & Data Flow Diagrams

## 🏗️ System Architecture

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        BYTEFLOW FARM PLATFORM                              │
├────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                       SINGLE SERVER (Port 8000)                      │   │
│  │                                                                      │   │
│  │  ┌──────────────────────────┐    ┌──────────────────────────┐      │   │
│  │  │  NestJS Backend API      │    │  Static Frontend Server   │      │   │
│  │  │  ────────────────────    │    │  ──────────────────────   │      │   │
│  │  │  - Crops Module          │    │  - HTML/CSS/JS Pages      │      │   │
│  │  │  - Supervisions Module   │    │  - API Client             │      │   │
│  │  │  - Messages Module       │    │  - WebSocket Client       │      │   │
│  │  │  - Users Module          │    │  - UI Components          │      │   │
│  │  │  - Authentication        │    │                           │      │   │
│  │  │  - Broadcast Gateway     │    │  Pages:                   │      │   │
│  │  └─────────────────────────┘    │  • farmer-dashboard       │      │   │
│  │              ▲                   │  • crop-timeline-view      │      │   │
│  │              │                   │  • supervisor-dashboard    │      │   │
│  │              │ REST API          │  • supervisor-crop-timelines
│  │              │ + WebSocket       │  • [50+ feature pages]     │      │   │
│  │              │                   │                           │      │   │
│  │              ▼                   └──────────────────────────┘      │   │
│  │  ┌──────────────────────────┐                                      │   │
│  │  │   PostgreSQL Database    │                                      │   │
│  │  │  ────────────────────    │                                      │   │
│  │  │  - Users Table           │                                      │   │
│  │  │  - Crops Table (timeline)│                                      │   │
│  │  │  - Messages Table        │                                      │   │
│  │  │  - Supervisions Table    │                                      │   │
│  │  │  - Tasks Table           │                                      │   │
│  │  │  - [Other entity tables] │                                      │   │
│  │  └──────────────────────────┘                                      │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────┘   │
│                                                                              │
│  Authentication: JWT tokens in localStorage                                 │
│  Communication: REST APIs + WebSocket (Socket.io)                          │
│                                                                              │
└────────────────────────────────────────────────────────────────────────────┘

         ▲                    ▲                    ▲
         │                    │                    │
    Farmer                Supervisor           Superuser
    Browser               Browser               Browser
```

---

## 🌊 Crop Timeline Request Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                     FARMER INITIATES REQUEST                                │
│  crop-timeline-view/index.html                                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Farmer Action:                                                              │
│  1. Navigates to Crop Timeline View                                          │
│  2. Selects a crop                                                           │
│  3. Sees "Request Activity Timeline" button                                   │
│  4. Clicks button                                                            │
│                                                                               │
│  Data Displayed:                                                             │
│  ├─ Crop Name          (e.g., "Wheat")                                       │
│  ├─ Crop Variety       (e.g., "PBW 343")                                     │
│  ├─ Area               (e.g., "5 acres")                                     │
│  ├─ Field              (e.g., "Field A")                                     │
│  ├─ Season             (e.g., "Rabi")                                        │
│  ├─ Sowing Date        (e.g., "2024-10-15")                                  │
│  ├─ Harvest Date       (e.g., "2025-02-15")                                  │
│  ├─ Soil Type          (e.g., "Loamy")                                       │
│  ├─ Irrigation Type    (e.g., "Drip")                                        │
│  ├─ Budget             (e.g., "₹50,000")                                     │
│  ├─ Expected Yield     (e.g., "30 quintals")                                 │
│  └─ Farmer Notes       (e.g., "Organic farming preferred")                   │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ requestActivityTimeline(cropId)
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                         API CLIENT (JavaScript)                              │
│                      api-client.js                                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Method: POST /api/crops/:id/timeline/request                               │
│  Headers:                                                                     │
│  - x-user-id: [farmer_id]                                                   │
│  - x-role: "Farmer"                                                         │
│  - Authorization: Bearer [jwt_token]                                        │
│                                                                               │
│  Response:                                                                   │
│  {                                                                            │
│    "id": 1,                                                                  │
│    "name": "Wheat",                                                          │
│    "timelineStatus": "requested",  ← CHANGED                                 │
│    "timeline": null,                                                         │
│    "timelineConfirmedBy": null,                                              │
│    "timelineConfirmedAt": null                                               │
│  }                                                                            │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ Network Request
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                      NESTJS BACKEND API                                      │
│              crops.controller.ts → crops.service.ts                          │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Controller Endpoint:                                                        │
│  @Post(':id/timeline/request')                                              │
│  @Roles(FARMER, SUPERUSER)                                                  │
│  requestTimeline(@Param('id') id, @Headers('x-user-id') userId)             │
│                                                                               │
│  Service Logic:                                                              │
│                                                                               │
│  1. RETRIEVE CROP                                                            │
│     const crop = await cropsRepository.findById(id, userId)                 │
│     ├─ Verify farmer owns this crop                                         │
│     └─ Load all crop details from database                                   │
│                                                                               │
│  2. VERIFY PERMISSIONS                                                       │
│     if (userId !== crop.createdBy) {                                         │
│       throw ForbiddenException("Not your crop")                              │
│     }                                                                         │
│                                                                               │
│  3. UPDATE DATABASE                                                          │
│     await cropsRepository.update(id, {                                       │
│       timelineStatus: "requested"  ← NEW STATUS                              │
│     })                                                                        │
│                                                                               │
│  4. RETRIEVE SUPERVISOR INFO                                                 │
│     const farmer = inMemoryStore.users.find(u => u.id === userId)           │
│     const supervisorId = farmer.assignedSupervisorId                         │
│                                                                               │
│  5. BUILD MESSAGE CONTENT                                                    │
│     const cropDetails = [                                                    │
│       "Variety: PBW 343",                                                    │
│       "Area: 5 acres",                                                       │
│       "Season: Rabi",                                                        │
│       "Sowing: 2024-10-15",                                                  │
│       "Harvest: 2025-02-15",                                                 │
│       "Field: Field A",                                                      │
│       "Soil: Loamy",                                                         │
│       "Irrigation: Drip",                                                    │
│       "Budget: ₹50,000",                                                     │
│       "Expected Yield: 30 qtl",                                              │
│       "Notes: Organic farming preferred"                                     │
│     ].join(" | ")                                                            │
│                                                                               │
│     const message = {                                                        │
│       senderId: userId,          (farmer)                                   │
│       receiverId: supervisorId,  (supervisor)                               │
│       content: "[Timeline Request] John has requested an activity            │
│                timeline for \"Wheat\". Crop Details: Variety: PBW 343 |    │
│                Area: 5 acres | Season: Rabi | ... | Please review and      │
│                assign a timeline."                                           │
│     }                                                                         │
│                                                                               │
│  6. SEND MESSAGE                                                             │
│     await messagesService.create(message)                                    │
│     └─ Stored in messages table for supervisor to see                        │
│                                                                               │
│  7. BROADCAST WEBSOCKET UPDATE                                               │
│     broadcastGateway.broadcastCropChange('updated', updatedCrop)            │
│     └─ Notifies all connected clients about status change                    │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ Database Update
                             │ WebSocket Broadcast
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                    POSTGRESQL DATABASE                                       │
│                      crops table                                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  UPDATE crops SET                                                            │
│    timelineStatus = 'requested',                                             │
│    updatedAt = NOW()                                                         │
│  WHERE id = 1                                                                │
│                                                                               │
│  INSERT INTO messages (senderId, receiverId, content, createdAt)            │
│  VALUES (1, 5, '[Timeline Request] John has requested...', NOW())           │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ Response back to farmer browser
                             │ WebSocket notification to supervisor
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                     FARMER BROWSER UI                                        │
│               crop-timeline-view/script.js                                   │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Updates:                                                                    │
│  ├─ Status banner changes to:                                                │
│  │  "⏳ Activity timeline request sent to your supervisor.                   │
│  │   It will appear here once confirmed."                                    │
│  │                                                                             │
│  ├─ Button disappears (already requested)                                    │
│  │                                                                             │
│  ├─ Toast notification shows:                                                │
│  │  "✓ Activity timeline request sent to your supervisor!"                   │
│  │                                                                             │
│  └─ Crop status in list updates to "Requested"                               │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘

                      ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─

┌─────────────────────────────────────────────────────────────────────────────┐
│                 SUPERVISOR BROWSER (Real-time Notification)                  │
│                  supervisor-dashboard/index.html                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  WebSocket Event Received: 'cropChange'                                      │
│  {                                                                            │
│    action: 'updated',                                                        │
│    crop: { id: 1, timelineStatus: 'requested', ... }                         │
│  }                                                                            │
│                                                                               │
│  Updates:                                                                    │
│  ├─ "Crop Timeline Requests" section in sidebar updates                      │
│  │                                                                             │
│  ├─ New crop card appears:                                                   │
│  │  ┌─────────────────────────────────────────────┐                          │
│  │  │ 🌾 Wheat (PBW 343)                           │                         │
│  │  │ John Doe • 2024-10-15                        │                         │
│  │  │                                              │                         │
│  │  │ Season: Rabi  Area: 5 acres                  │                         │
│  │  │ Soil: Loamy   Irrigation: Drip               │                         │
│  │  │ Field: Field A   Budget: ₹50,000             │                         │
│  │  │ Expected Yield: 30 qtl                       │                         │
│  │  │ Farmer notes: Organic farming preferred      │                         │
│  │  │                                              │                         │
│  │  │ Status: [Requested] (yellow badge)           │                         │
│  │  │                                              │                         │
│  │  │ Activity timeline requested by the farmer — │                          │
│  │  │ review the crop plan, assign a timeline,     │                         │
│  │  │ and send it to the farmer.                   │                         │
│  │  │                                              │                         │
│  │  │ [View Timeline] [Assign Timeline] ▶          │                         │
│  │  └─────────────────────────────────────────────┘                          │
│  │                                                                             │
│  └─ Message notification (inbox update):                                     │
│     "John: [Timeline Request] John has requested an activity                 │
│      timeline for 'Wheat'. Crop Details: Variety: PBW 343 |                 │
│      Area: 5 acres | ... Please review and assign a timeline."              │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 🏗️ Supervisor Building Timeline

```
┌─────────────────────────────────────────────────────────────────────────────┐
│            SUPERVISOR CROP TIMELINES PAGE                                    │
│      supervisor-crop-timelines/index.html                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Page Initialization:                                                        │
│  1. Load supervisor ID from localStorage                                     │
│  2. Fetch farmers assigned to this supervisor                                │
│  3. Fetch all crops from those farmers                                       │
│  4. Group crops by farmer                                                    │
│  5. Sort by status (requested first)                                         │
│                                                                               │
│  Display Structure:                                                          │
│  ┌─────────────────────────────────────────────────────────────────────┐    │
│  │ Crop Timelines                                                      │    │
│  │ Build & confirm cultivation timelines for your farmers' crops       │    │
│  └─────────────────────────────────────────────────────────────────────┘    │
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ Stats:                                                               │   │
│  │ Total Crops: 5    |    Timeline Pending: 2    |    Confirmed: 3     │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ FARMER: John Doe (3 crops)                                           │   │
│  ├──────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ 🌾 Wheat (PBW 343)              [Requested]                │     │   │
│  │  │ Season: Rabi    |  Sowing: 2024-10-15                      │     │   │
│  │  │ Area: 5 acres   |  Harvest: 2025-02-15                     │     │   │
│  │  │ Field: Field A  |  Soil: Loamy  |  Irrigation: Drip         │     │   │
│  │  │ Budget: ₹50,000 |  Expected Yield: 30 qtl                  │     │   │
│  │  │                                                              │     │   │
│  │  │ Farmer notes: Organic farming preferred                     │     │   │
│  │  │                                                              │     │   │
│  │  │ Activity timeline requested by the farmer — review the      │     │   │
│  │  │ crop plan, assign a timeline, and send it to the farmer.   │     │   │
│  │  │                                                              │     │   │
│  │  │ [View] [Assign Timeline] ▶                                  │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ 🌾 Rice (IR 64)                 [Pending]                  │     │   │
│  │  │ Season: Kharif   |  Sowing: 2024-06-15                     │     │   │
│  │  │ Area: 3 acres    |  Harvest: 2024-11-15                    │     │   │
│  │  │ Field: Field B   |  Soil: Clayey  |  Irrigation: Flooded    │     │   │
│  │  │ Budget: ₹35,000  |  Expected Yield: 20 qtl                 │     │   │
│  │  │                                                              │     │   │
│  │  │ [View] [Assign Timeline] ▶                                  │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ 🌾 Cotton (Ashoka)              [Confirmed]                │     │   │
│  │  │ Season: Kharif   |  Sowing: 2024-05-15                     │     │   │
│  │  │ Area: 4 acres    |  Harvest: 2024-12-15                    │     │   │
│  │  │ Field: Field C   |  Soil: Sandy  |  Irrigation: Drip        │     │   │
│  │  │ Budget: ₹40,000  |  Expected Yield: 10 qtl                 │     │   │
│  │  │                                                              │     │   │
│  │  │ 7 timeline events                                            │     │   │
│  │  │                                                              │     │   │
│  │  │ [View] [Edit Timeline] ▶                                    │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  ... (more farmers)                                                          │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ Click "Assign Timeline"
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                   TIMELINE EDITOR MODAL                                      │
│              (Large modal overlay)                                           │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ Assign Crop Timeline                                         [✕]     │   │
│  ├──────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │  Crop Summary:                                                       │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ 🌾 Wheat (PBW 343)                                          │     │   │
│  │  │ Season: Rabi      |  Area: 5 acres      |  Field: Field A   │     │   │
│  │  │ Sowing: 2024-10-15  |  Harvest: 2025-02-15                 │     │   │
│  │  │ Soil: Loamy       |  Irrigation: Drip   |  Budget: ₹50,000  │     │   │
│  │  │ Variety: PBW 343  |  Expected Yield: 30 qtl                 │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  │  Timeline Editor:                                                    │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ [Suggest Standard Timeline] [+ Add Event]                  │     │   │
│  │  ├────────────────────────────────────────────────────────────┤     │   │
│  │  │                                                             │     │   │
│  │  │  Date        Type          Title            Description    │ Del │     │   │
│  │  │  ─────────   ────────────  ───────────────  ─────────────  ───  │     │   │
│  │  │  2024-10-15  [Sowing ▼]    Sowing/Planting  Field prep...  [x]  │     │   │
│  │  │  2024-10-30  [Irrigation ▼] Irrigation 1    First watering  [x]  │     │   │
│  │  │  2024-11-15  [Weeding ▼]   Weeding 1       Weed control    [x]  │     │   │
│  │  │  2024-11-20  [Fertilizing ▼] Fertilizing 1 Nutrient app... [x]  │     │   │
│  │  │  2024-12-05  [Pest-Control ▼] Pest Control Pest mgmt...   [x]  │     │   │
│  │  │  2024-12-20  [Irrigation ▼] Irrigation 2   Second watering [x]  │     │   │
│  │  │  2025-01-30  [Harvesting ▼] Harvesting    Crop harvest     [x]  │     │   │
│  │  │                                                             │     │   │
│  │  │  [Add another event...]                                    │     │   │
│  │  │                                                             │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  │  ┌────────────────────────────────────────────────────────────┐     │   │
│  │  │ [Cancel] [Save Draft] [Assign & Send to Farmer ▶]         │     │   │
│  │  └────────────────────────────────────────────────────────────┘     │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ Click "Assign & Send to Farmer"
                             │ ↓
```

---

## ✅ Timeline Confirmation & Farmer View

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      CONFIRM & SEND TO FARMER                               │
│                  supervisor-crop-timelines/script.js                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Supervisor Clicks "Assign & Send to Farmer":                                │
│  1. Collect all event data from form                                         │
│  2. Call api.confirmCropTimeline(cropId, timelineEvents)                    │
│                                                                               │
│  API Call:                                                                   │
│  POST /api/crops/:id/timeline/confirm                                       │
│  Headers:                                                                     │
│  - x-user-id: [supervisor_id]                                               │
│  - x-role: "Supervisor"                                                     │
│  Body:                                                                        │
│  {                                                                            │
│    "timeline": [                                                             │
│      {                                                                        │
│        "date": "2024-10-15",                                                 │
│        "type": "sowing",                                                     │
│        "title": "Sowing/Planting",                                           │
│        "description": "Field preparation and seed sowing"                   │
│      },                                                                       │
│      {                                                                        │
│        "date": "2024-10-30",                                                 │
│        "type": "irrigation",                                                 │
│        "title": "Irrigation 1",                                              │
│        "description": "First watering cycle"                                │
│      },                                                                       │
│      ... (more events)                                                       │
│    ],                                                                         │
│    "timelineStatus": "confirmed"                                             │
│  }                                                                            │
│                                                                               │
│  Backend Processing:                                                         │
│  1. Validate supervisor has access to this crop                              │
│  2. Update crop.timeline = events array                                      │
│  3. Update crop.timelineStatus = "confirmed"                                 │
│  4. Set crop.timelineConfirmedBy = supervisor_id                             │
│  5. Set crop.timelineConfirmedAt = NOW()                                     │
│  6. Save to database                                                         │
│  7. Broadcast WebSocket event: 'cropChange' with updated crop                │
│                                                                               │
│  Response:                                                                   │
│  HTTP 200 OK                                                                 │
│  {                                                                            │
│    "id": 1,                                                                  │
│    "name": "Wheat",                                                          │
│    "timelineStatus": "confirmed",        ← CHANGED                           │
│    "timeline": [...],                    ← STORED                            │
│    "timelineConfirmedBy": 5,             ← Supervisor ID                     │
│    "timelineConfirmedAt": "2025-01-10T10:30:00Z"  ← Timestamp                │
│    ...other crop fields                                                      │
│  }                                                                            │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ WebSocket Broadcast
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│              FARMER RECEIVES REAL-TIME NOTIFICATION                          │
│           crop-timeline-view/index.html (WebSocket listener)                │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  Event: 'cropChange'                                                         │
│  Data:                                                                        │
│  {                                                                            │
│    "action": "updated",                                                      │
│    "crop": {                                                                 │
│      "id": 1,                                                                │
│      "timelineStatus": "confirmed",                                          │
│      "timeline": [...]                                                       │
│    }                                                                          │
│  }                                                                            │
│                                                                               │
│  Farmer UI Updates Automatically:                                            │
│  1. Status banner changes                                                    │
│  2. "Request" button disappears                                              │
│  3. Timeline events render                                                   │
│  4. Page shows full timeline                                                 │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
                             │
                             │ ↓
┌─────────────────────────────────────────────────────────────────────────────┐
│                   FARMER VIEWS CONFIRMED TIMELINE                            │
│                    crop-timeline-view/index.html                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ Crop Timeline                                                [Back]   │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
│  All Crops:                                                                  │
│  ┌──────┬──────┬──────┐                                                      │
│  │ 🌾   │ 🌾   │ 🌾   │                                                      │
│  │Wheat │ Rice │Cotton│                                                      │
│  │      │      │      │                                                      │
│  │Active│Active│Active│  ← Farmer clicks on a crop                           │
│  └──────┴──────┴──────┘                                                      │
│                                                                               │
│  ┌──────────────────────────────────────────────────────────────────────┐   │
│  │ Wheat - Timeline                                             [✕]     │   │
│  ├──────────────────────────────────────────────────────────────────────┤   │
│  │                                                                      │   │
│  │  ✅ Timeline confirmed by your supervisor on Jan 10, 2025.          │   │
│  │     Follow the schedule below.                                       │   │
│  │                                                                      │   │
│  │  Crop Details:                                                       │   │
│  │  Crop Name: Wheat  |  Area: 5 acres                                  │   │
│  │  Status: Active                                                      │   │
│  │                                                                      │   │
│  │  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │   │
│  │                                                                      │   │
│  │  🌱 Sowing/Planting                              ✓ Completed        │   │
│  │     Date: Oct 15, 2024                                              │   │
│  │     Field preparation and seed sowing                               │   │
│  │                                                                      │   │
│  │  💧 Irrigation 1                                 ✓ Completed        │   │
│  │     Date: Oct 30, 2024                                              │   │
│  │     First watering cycle                                            │   │
│  │                                                                      │   │
│  │  🌿 Weeding 1                                    ✓ Completed        │   │
│  │     Date: Nov 15, 2024                                              │   │
│  │     Weed control measures                                           │   │
│  │                                                                      │   │
│  │  🥗 Fertilizing 1                                ✓ Completed        │   │
│  │     Date: Nov 20, 2024                                              │   │
│  │     Nutrient application                                            │   │
│  │                                                                      │   │
│  │  🐛 Pest Control                                 ✓ Completed        │   │
│  │     Date: Dec 5, 2024                                               │   │
│  │     Pest management treatment                                       │   │
│  │                                                                      │   │
│  │  💧 Irrigation 2                                 ⏳ Upcoming         │   │
│  │     Date: Dec 20, 2024                                              │   │
│  │     Second watering cycle                                           │   │
│  │                                                                      │   │
│  │  🌾 Harvesting                                   ⏳ Upcoming         │   │
│  │     Date: Jan 30, 2025                                              │   │
│  │     Crop harvesting and collection                                  │   │
│  │                                                                      │   │
│  │  ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━  │   │
│  │                                                                      │   │
│  └──────────────────────────────────────────────────────────────────────┘   │
│                                                                               │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 📊 Database Schema

```
Table: crops
─────────────────────────────────────────
├─ id (PK)                    : INTEGER
├─ name                       : VARCHAR
├─ variety                    : VARCHAR (nullable)
├─ area                       : DECIMAL
├─ field                      : VARCHAR (nullable)
├─ season                     : ENUM (kharif, rabi, zaid)
├─ sowingDate                 : VARCHAR (nullable)
├─ harvestDate                : VARCHAR (nullable)
├─ status                     : ENUM (growing, harvested, planning)
├─ health                     : INTEGER
├─ irrigationType             : VARCHAR (nullable)
├─ soilType                   : VARCHAR (nullable)
├─ estimatedBudget            : DECIMAL
├─ expectedYield              : INTEGER
├─ notes                      : VARCHAR (nullable)
├─ createdBy (FK)             : INTEGER ──┐
├─ createdAt                  : TIMESTAMP │
│                                         ├─→ users table
│ Timeline Fields:                        │
├─ timeline                   : JSON      │
│  └─ Array of objects:                   │
│     ├─ date: STRING                     │
│     ├─ type: STRING                     │
│     ├─ title: STRING                    │
│     └─ description: STRING              │
├─ timelineStatus             : VARCHAR   │
│  └─ Values: pending | requested | confirmed
├─ timelineConfirmedBy (FK)   : INTEGER ──┘
├─ timelineConfirmedAt        : VARCHAR (ISO timestamp)
└─ updatedAt                  : TIMESTAMP

Table: messages
─────────────────────────────────────────
├─ id (PK)                    : INTEGER
├─ senderId (FK)              : INTEGER ──→ users
├─ receiverId (FK)            : INTEGER ──→ users
├─ content                    : TEXT (timeline request details)
├─ isRead                     : BOOLEAN
├─ createdAt                  : TIMESTAMP
└─ updatedAt                  : TIMESTAMP

Table: users
─────────────────────────────────────────
├─ id (PK)                    : INTEGER
├─ name                       : VARCHAR
├─ email                      : VARCHAR
├─ role                       : ENUM (farmer, supervisor, worker, superuser)
├─ assignedSupervisorId       : INTEGER (nullable) ──→ supervisor user
├─ phone                      : VARCHAR
├─ createdAt                  : TIMESTAMP
└─ updatedAt                  : TIMESTAMP
```

---

## 🔄 Component Interaction Diagram

```
                    ┌─────────────────────────────────────┐
                    │   FARMER BROWSER                    │
                    │                                     │
                    │  crop-timeline-view/              │
                    │  - Displays crops                   │
                    │  - Shows "Request" button           │
                    │  - Displays timeline when confirmed │
                    └────────────┬────────────────────────┘
                                 │
                                 │ api.requestCropTimeline()
                                 │
                    ┌────────────▼────────────────────────┐
                    │   API CLIENT                        │
                    │                                     │
                    │  POST /api/crops/:id/timeline/request
                    │  Headers: x-user-id, x-role         │
                    └────────────┬────────────────────────┘
                                 │
                                 │ HTTP Request
                                 │
        ┌────────────────────────▼─────────────────────────────────┐
        │        NESTJS BACKEND                                    │
        │                                                           │
        │  CropsController:                                        │
        │    @Post(':id/timeline/request')                         │
        │           │                                              │
        │           ▼                                              │
        │  CropsService:                                           │
        │    requestCropTimeline()                                 │
        │      ├─ Update crop.timelineStatus = "requested"         │
        │      ├─ Call messagesService.create()                    │
        │      └─ broadcastGateway.broadcast()                     │
        │           │                                              │
        │           ├─→ CropsRepository (DB update)                │
        │           ├─→ MessagesService (create message)           │
        │           └─→ BroadcastGateway (WebSocket)               │
        │                                                           │
        └────┬───────────┬────────────────┬───────────────────────┘
             │           │                │
             │           │                │
        ┌────▼─┐    ┌───▼────┐      ┌───▼────────────┐
        │  DB  │    │Messages │     │ WebSocket      │
        │Update│    │ to      │     │ to Supervisor  │
        │      │    │Supervisor      │Browser        │
        └──────┘    └────────┘      └────────────────┘
```

---

## 🎯 Key Takeaways

1. **Single-Port Architecture**: Everything runs on port 8000
2. **Full-Stack Integration**: Backend API + Frontend + Database tightly coupled
3. **Real-time Updates**: WebSocket keeps farmer & supervisor in sync
4. **Complete Data Flow**: Farmer→Backend→Supervisor→Timeline Builder→Farmer
5. **Database-Backed**: All data persisted in PostgreSQL with proper relationships
6. **Message-Driven**: Supervisors notified via both messages and UI updates

