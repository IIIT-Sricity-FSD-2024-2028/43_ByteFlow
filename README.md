# Farm Operations & Activity Management Platform

## Overview
The **Farm Operations & Activity Management Platform** is a centralized digital system designed to improve farm productivity, coordination, and decision-making.  
It connects **Farmers**, **Workers**, and **Supervisors** on a single platform to manage daily farm activities, resources, labor, and finances efficiently.

---

## Actors & Roles

### Farmers
Farmers use the platform to plan, monitor, and manage all farm-related activities, including crop planning, labor management, resource usage, and financial tracking.

### Workers
Workers manage daily tasks, mark attendance, track wages, and report field-level issues directly through the platform.

### Supervisors
Supervisors monitor farm operations, provide advisory support, and communicate with farmers to ensure smooth execution of activities.

---

## Features

### Farmer Features
1. Reminders – Alerts for irrigation, fertilization, harvesting, and payments  
2. Warnings – Weather alerts, pest outbreaks, crop diseases, and resource shortages  
3. Crop Planner – Crop selection, sowing schedules, harvesting timelines, and input estimation  
4. Activity Timeline – Chronological view of completed, ongoing, and upcoming activities  
5. Resource Management – Tracking seeds, fertilizers, equipment, and water usage  
6. Financial Management – Expense, income, profit, and loss tracking  
7. Crop Disease & Treatment – Disease identification, symptoms, and treatment recommendations  
8. Farm Reports & Analytics – Yield, productivity, and cost insights  
9. Worker Management – Task assignment, attendance tracking, and labor records  
10. Pesticide & Fertilizer Guidance – Dosage, timing, and safe usage recommendations  
11. Weed Management – Weed identification and control guidance  

---

### Supervisor Features  
1. Communication System (Chat) – Direct messaging between supervisors and farmers  
2. Profile & Records Management – Supervisor profiles and farm/farmer records  
3. Supervisor To-Do List – Inspections, follow-ups, scheduled visits, and advisory tasks  

---

### Worker Features
1. Attendance & Leave Management  
2. Wages Dashboard – Work hours, earnings, and payment history  
3. Flexible Payment Models – Daily, weekly, or task-based payments  
4. Issue Reporting – Equipment damage, crop issues, and safety concerns  
5. Task To-Do List – Assigned tasks and daily work schedules  


### Figma Design
https://www.figma.com/proto/i27CfOFaJJATCMsm7p9YjL/Agriculture?node-id=126-19&p=f&t=jRyXw5KosFo1BHe7-1&scaling=scale-down&content-scaling=fixed&page-id=0%3A1&starting-point-node-id=126%3A19

---

## Setup

```bash
cd backend && cp .env.example .env
# then configure JWT_SECRET

node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# paste the output into JWT_SECRET in .env

./start.sh
# serves UI + API on one port, normally starting at 8000
```

- Swagger: http://localhost:<port>/api/docs
- Runtime logs: `backend/logs/app-YYYY-MM-DD.log`
- Error logs: `backend/logs/error-YYYY-MM-DD.log`
- Uploads: `backend/uploads`
- Upload URL: `/uploads/<filename>`
