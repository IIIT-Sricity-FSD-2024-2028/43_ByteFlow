# React Conversion Guide: Dashboard & Attendance Components

## User Dashboard Components

### Layout & Navigation
- **Sidebar Navigation** - Collapsible menu with icons, nested routes, active states
- **Top Header** - User avatar dropdown, notifications bell, search, theme toggle
- **Breadcrumb** - Dynamic route-based navigation trail
- **Page Container** - Consistent padding, max-width, responsive grid
- **Responsive Layout** - Mobile drawer, desktop sidebar, breakpoint handling

### Data Visualization
- **Metric Cards** - Value, label, trend indicator (up/down), icon, color variants
- **Chart Components**
  - LineChart (time series)
  - BarChart (comparisons)
  - PieChart/DonutChart (distributions)
  - AreaChart (cumulative)
  - GaugeChart (KPI targets)
  - Sparkline (mini trends in cards)
- **Chart Wrapper** - Responsive container, loading, error, empty states
- **Date Range Picker** - Presets (7d, 30d, 90d), custom range, quick apply

### Data Tables
- **DataTable** - Sortable columns, multi-filter, pagination, row selection
- **Column Types** - Text, number, date, status badge, actions, avatar, progress
- **Table Toolbar** - Search, column visibility, density, export, refresh
- **Expandable Rows** - Detail view on click
- **Inline Editing** - Cell edit mode with validation
- **Virtualized Table** - For large datasets (10k+ rows)

### Forms & Inputs
- **Form Wrapper** - Validation (Zod/Yup), submission handling, dirty tracking
- **Input Fields** - Text, email, password, number, textarea, select, multiselect
- **Date/Time Pickers** - Single, range, datetime, relative presets
- **File Upload** - Drag-drop, preview, progress, multiple, validation
- **Rich Text Editor** - Toolbar, mentions, images, tables
- **Autocomplete** - Async search, grouping, create new option
- **Switch/Toggle** - Boolean settings with labels
- **Slider/Range** - Numeric ranges with labels

### Feedback & Status
- **Toast System** - Success, error, warning, info, promise-based, actionable
- **Modal/Dialog** - Sizes, scroll behavior, confirm, form, fullscreen
- **Drawer/Slideover** - Side panels for forms, details, filters
- **Tooltip/Popover** - Hover/focus, delay, placement, interactive
- **Alert Banner** - Dismissible, persistent, action links, severity levels
- **Loading States** - Spinner, skeleton screens, progress bars, overlay
- **Empty States** - Illustration, message, primary/secondary CTAs
- **Status Badges** - Dot + label, colors for states (active, pending, error, etc.)

### User & Settings
- **User Menu** - Profile, settings, billing, team, logout, keyboard shortcuts
- **Profile Panel** - Avatar upload, name, email, 2FA, connected accounts
- **Settings Sections** - Account, notifications, appearance, security, integrations
- **Team Switcher** - Current org/team, invite members, roles
- **Notification Center** - List, mark read, filters, preferences link

### Common Pages
- **Overview/Dashboard** - Metrics row, primary chart, recent activity, quick actions
- **Analytics/Reports** - Filterable charts, export, scheduled reports
- **Data Management** - CRUD tables, bulk actions, import/export
- **Activity Feed** - Infinite scroll, filters, real-time updates
- **Audit Log** - Searchable, filterable, exportable, detail modal
- **Help Center** - Search, categories, articles, contact support

---

## Attendance System Components

### Core Attendance
- **Clock In/Out Button** - Large CTA, geolocation, photo capture, offline queue
- **Status Indicator** - Current state (clocked in/out, break, offline), timer
- **Shift Selector** - Upcoming shifts, swap requests, open shifts
- **Timesheet View** - Daily/weekly/monthly, editable entries, approval status
- **Calendar View** - Month/week/day, color-coded shifts, time off, holidays

### Time Off & Leave
- **Leave Balance Cards** - PTO, sick, personal, accrual rates, carryover
- **Leave Request Form** - Type, dates, half-day, reason, attachment, approver
- **Leave Calendar** - Team view, overlapping requests, coverage warnings
- **Approval Queue** - Pending requests, bulk approve/reject, comments
- **Leave Policy Display** - Accrual rules, blackout dates, carryover limits

### Scheduling
- **Schedule Grid** - Week view, drag-drop shifts, copy week, templates
- **Shift Builder** - Start/end, breaks, roles, locations, recurring patterns
- **Availability Input** - Employee preferences, recurring, exceptions
- **Open Shift Board** - Claim shifts, qualifications, incentives
- **Schedule Publishing** - Draft/published, notifications, acknowledgment

### Reports & Compliance
- **Hours Report** - Regular, OT, doubletime, by project/dept/employee
- **Attendance Report** - Late, early, absent, no-show, patterns
- **Compliance Dashboard** - Break violations, max hours, minor labor laws
- **Payroll Export** - Approved hours, codes, earnings, deductions, formats
- **Labor Cost Report** - Budget vs actual, by location/dept, forecasting

### Mobile & Kiosk
- **Kiosk Mode** - PIN/QR/biometric, full-screen, offline sync, multi-language
- **Mobile Card** - Quick clock in/out, schedule, time off balance, requests
- **Geofence Map** - Allowed locations, radius, map preview, address search
- **Offline Queue** - Pending actions, sync indicator, conflict resolution

### Admin & Settings
- **Employee Profiles** - Employment details, pay rates, schedules, documents
- **Location Manager** - Sites, geofences, departments, cost centers
- **Pay Rules Engine** - OT rules, premiums, rounding, meal breaks, by jurisdiction
- **Holiday Calendar** - Company holidays, floating, regional, recurring
- **Integration Settings** - Payroll, HRIS, SSO, API keys, webhooks

---

## Shared/Reusable Components (Used by Both)

### Atomic
- Button (variants, sizes, loading, icon-only, group)
- Input (label, error, hint, prefix/suffix, character count)
- Select (searchable, multi, groups, async, creatable)
- Checkbox/Radio/Switch (indeterminate, group, inline)
- Avatar (image, fallback, status ring, sizes, group)
- Badge (dot, text, removable, variants, sizes)
- Tooltip (rich content, delay, placement, arrow)
- Icon (SVG system, sizes, spin, pulse)
- Spinner (sizes, colors, overlay, inline)
- Divider (orientation, text, dashed)
- Typography (heading, body, label, code, link, truncate)

### Molecular
- FormField (label + input + error + hint)
- Card (header, content, footer, hover, clickable)
- TableRow (cells, actions, expand, selection, hover)
- ListItem (avatar, content, meta, actions, selection)
- DropdownMenu (items, groups, dividers, shortcuts, checkable)
- Tabs (variant, icons, vertical, scrollable, lazy)
- Accordion (single/multi, icons, lazy, controlled)
- Modal (sizes, scroll, close behavior, stackable)
- Pagination (page sizes, jump, total, compact)
- Breadcrumbs (separator, truncate, icons, dropdown)
- Alert (variant, dismissible, actions, icon, link)

### Organisms
- DataTable (all features above)
- SidebarNav (collapse, badges, search, user section)
- PageHeader (title, description, actions, tabs, breadcrumbs)
- FilterBar (presets, saved views, active chips, clear all)
- StatsRow (metric cards, responsive, loading skeletons)
- ChartContainer (toolbar, legend, download, fullscreen)
- Wizard/Stepper (progress, validation, branching, review)
- CommandPalette (search, keyboard, categories, recent)

### Hooks & Utilities
- useAuth (user, permissions, roles, impersonation)
- usePermissions (check, assert, resource-level)
- useTheme (dark/light/system, persistence, CSS vars)
- useLocale (i18n, RTL, date/number formatting)
- useBreakpoint (media queries, matchMedia)
- useDebounce/useThrottle
- useLocalStorage/useSessionStorage
- useQuery/useMutation (TanStack Query patterns)
- useForm (validation, dirty, submit, reset, arrays)
- useTable (sort, filter, page, selection, expansion)
- useChart (data transform, resize, color palette)

### Providers & Context
- AuthProvider
- ThemeProvider
- LocaleProvider
- NotificationProvider (toast queue)
- ModalProvider (portal, stack management)
- QueryProvider (cache, devtools)
- PermissionProvider (CASL/rbac)

---

## Conversion Priority Order

### Phase 1: Foundation (Week 1-2)
1. Button, Input, Select, Checkbox, Radio, Switch
2. Card, Badge, Avatar, Tooltip, Spinner
3. Modal, DropdownMenu, Tabs
4. ThemeProvider, AuthProvider, NotificationProvider
5. Layout: SidebarNav, PageHeader, PageContainer

### Phase 2: Data Display (Week 3-4)
1. DataTable (sort, filter, page, select)
2. MetricCard, StatsRow
3. ChartContainer + 3 chart types
4. FilterBar, Pagination, Breadcrumbs
5. EmptyState, LoadingSkeleton, ErrorBoundary

### Phase 3: Forms & Feedback (Week 5)
1. FormWrapper, FormField, useForm
2. DatePicker, DateRangePicker, FileUpload
3. Toast system, Alert, ConfirmDialog
4. Wizard/Stepper, CommandPalette

### Phase 4: Dashboard Features (Week 6-7)
1. Overview page composition
2. Analytics/Reports page
3. Data Management CRUD
4. ActivityFeed, AuditLog
5. UserMenu, ProfilePanel, Settings

### Phase 5: Attendance Features (Week 8-10)
1. ClockInOut, StatusIndicator, Timesheet
2. LeaveRequest, LeaveBalance, ApprovalQueue
3. ScheduleGrid, ShiftBuilder, OpenShifts
4. KioskMode, MobileCard, GeofenceMap
5. Reports: Hours, Attendance, Compliance, Payroll

### Phase 6: Admin & Polish (Week 11-12)
1. EmployeeProfiles, LocationManager
2. PayRulesEngine, HolidayCalendar
3. IntegrationSettings, AuditLog
4. Accessibility audit, performance, tests
5. Storybook documentation, design tokens