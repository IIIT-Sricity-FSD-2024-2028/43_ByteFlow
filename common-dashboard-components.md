# Common Dashboard & Attendance Components for React Conversion

## Layout & Navigation
- **Sidebar Navigation** - Collapsible menu with icons, nested routes, active state
- **Top Header / Navbar** - Logo, search, notifications, user menu, theme toggle
- **User Menu / Avatar Dropdown** - Profile, settings, switch account, logout
- **Breadcrumb Navigation** - Dynamic route-based trail
- **Page Container / Layout Wrapper** - Consistent padding, max-width, responsive
- **Footer** - Links, version, copyright

## Buttons & Actions
- **Primary Button** - Main CTA, filled style
- **Secondary Button** - Outline/ghost style
- **Icon Button** - Icon only, tooltip on hover
- **Button Group** - Grouped actions
- **Dropdown Button** - Trigger + menu
- **Split Button** - Default action + dropdown
- **Floating Action Button (FAB)** - Bottom-right primary action
- **Loading Button** - Spinner state, disabled during async

## Form Inputs
- **Text Input** - Label, placeholder, error, hint, character count
- **Textarea** - Auto-resize, max length
- **Select / Dropdown** - Single, multi-select, searchable, groups
- **Checkbox** - Single, group, indeterminate
- **Radio Group** - Mutually exclusive options
- **Toggle / Switch** - Boolean on/off
- **Date Picker** - Single date, range, presets
- **Time Picker** - 12h/24h, step intervals
- **File Upload** - Drag-drop, preview, progress, multiple
- **Autocomplete / Typeahead** - Async search, create new
- **Rich Text Editor** - Formatting, images, mentions
- **Slider / Range** - Min/max, step, labels
- **Color Picker** - Hex, RGB, preset palettes

## Form Components
- **Form Wrapper** - Validation, submission, dirty tracking, reset
- **Form Field** - Label + input + error + hint (composed)
- **Field Array** - Dynamic add/remove fields
- **Wizard / Stepper** - Multi-step, progress, validation per step
- **Inline Edit** - Click to edit, save/cancel

## Data Display (Non-Chart)
- **Data Table** - Sort, filter, paginate, select, expand, inline edit
- **Card** - Header, content, footer, hover, clickable
- **List / List Item** - Avatar, title, subtitle, meta, actions
- **Detail View / Record View** - Key-value pairs, sections, tabs
- **Empty State** - Illustration, message, CTA button
- **Loading Skeleton** - Placeholder shapes for cards, tables, lists
- **Badge / Tag** - Status, count, category, removable
- **Avatar** - Image, initials, status ring, sizes, group stack
- **Tooltip** - Hover/focus, rich content, placement
- **Popover** - Click trigger, forms, actions
- **Accordion** - Collapsible sections, single/multi open
- **Tabs** - Horizontal, vertical, icons, lazy load
- **Tree View** - Hierarchical, expand/collapse, checkboxes
- **Timeline** - Vertical, horizontal, alternating, markers

## Feedback & Overlays
- **Toast / Snackbar** - Success, error, warning, info, actionable, promise
- **Modal / Dialog** - Sizes, scroll, confirm, form, fullscreen, stackable
- **Drawer / Slideover** - Side panel, resizable, persistent
- **Alert Banner** - Dismissible, persistent, severity, actions
- **Confirm Dialog** - Title, message, cancel/confirm, variant
- **Progress Bar** - Determinate, indeterminate, steps, circular
- **Spinner / Loader** - Sizes, colors, overlay, inline
- **Notification Center / Bell** - List, mark read, filters, empty state

## User & Account
- **Profile Panel** - Avatar upload, name, email, phone, bio
- **Account Settings** - Email, password, 2FA, connected accounts
- **Notification Preferences** - Email, push, in-app, frequency, types
- **Appearance Settings** - Theme, density, language, timezone
- **Security Settings** - Password, 2FA, sessions, API keys
- **Team / Organization Switcher** - Current org, switch, create, invite
- **Role / Permission Badges** - Admin, member, viewer, custom
- **User Status Indicator** - Online, away, busy, offline
- **Invite User Modal** - Email, role, message, bulk invite

## Navigation Helpers
- **Pagination** - Page numbers, sizes, jump, total, compact
- **Stepper / Progress Steps** - Numbered, labeled, clickable, validation
- **Command Palette** - Cmd+K search, keyboard nav, categories, recent
- **Quick Actions Bar** - Floating, contextual, keyboard shortcuts
- **Filter Bar** - Presets, saved views, active chips, clear all
- **Sort Selector** - Single, multi, direction indicators

## Attendance-Specific
- **Clock In / Out Button** - Large, geolocation, photo, offline queue
- **Status Badge** - Clocked in, break, clocked out, offline
- **Shift Card** - Time, role, location, status, actions
- **Timesheet Row** - Date, in/out, break, total, status, edit
- **Leave Balance Card** - Type, used, remaining, accrual, progress
- **Leave Request Form** - Type, dates, half-day, reason, attachment
- **Approval Card** - Requester, type, dates, actions (approve/reject)
- **Schedule Row** - Employee, shift, location, swap, publish
- **Kiosk PIN/QR Screen** - Full-screen, large buttons, multi-language
- **Geofence Map** - Allowed zones, current location, radius

## Admin & Settings
- **Settings Section** - Grouped fields, collapsible, tabs
- **User Management Table** - Name, role, status, last active, actions
- **Role / Permission Matrix** - Checkbox grid, inherit, custom
- **Location / Site Manager** - Name, address, geofence, timezone
- **Holiday Calendar** - List, add/edit, recurring, regional
- **Integration Cards** - Status, connect, configure, disconnect
- **Audit Log Table** - User, action, resource, timestamp, IP
- **Export Button** - CSV, PDF, Excel, date range, fields

## Common Patterns
- **Entity Selector** - Searchable, paginated, create new, recent
- **Image Uploader** - Crop, rotate, preview, multiple, validation
- **Color / Theme Picker** - Presets, custom, live preview
- **Keyboard Shortcuts Help** - Modal, categorized, searchable
- **Onboarding Tour** - Steps, highlight, skip, progress
- **Feature Flag Toggle** - Per-user, per-org, percentage rollout
- **Version / Changelog Modal** - Semver, date, categories, dismiss

---

## Minimal Starting Set (Build First)

### Atomic (15 components)
1. Button (all variants)
2. Input / Textarea
3. Select
4. Checkbox / Radio / Switch
5. DatePicker
6. Avatar
7. Badge
8. Tooltip
9. Spinner
10. Icon
11. Divider
12. Typography (Heading, Text, Label)
13. Link
14. VisuallyHidden (screen reader)
15. Portal (for modals/tooltips)

### Molecular (12 components)
16. FormField (label + input + error)
17. Card
18. Modal
19. DropdownMenu
20. Tabs
21. Table / TableRow
22. ListItem
23. Breadcrumb
24. Pagination
25. Alert
26. Toast (system)
27. AvatarGroup

### Organisms (8 components)
28. SidebarNav
29. PageHeader
30. DataTable
31. FilterBar
32. UserMenu
33. ClockInOut
34. TimesheetTable
35. LeaveRequestForm

### Providers (5)
36. ThemeProvider
37. AuthProvider
38. NotificationProvider
39. ModalProvider
40. PermissionProvider