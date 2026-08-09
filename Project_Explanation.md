# ByteFlow: Farm Operations & Activity Management Platform

## 1. Project Overview
ByteFlow is a comprehensive digital platform designed to streamline and manage modern agricultural operations. It serves as a centralized hub connecting various stakeholders in the farming ecosystem—Farmers, Workers, and Supervisors. By digitizing farm activities, ByteFlow enhances productivity, improves resource management, and facilitates better decision-making.

The application is a full-stack solution featuring a seamless, single-port deployment model where a unified backend serves both the API and the static frontend.

---

## 2. Core Functionality by Role

The platform is built around four primary user roles, each with tailored functionalities:

### 🧑‍🌾 Farmers (Farm Owners/Managers)
The primary drivers of farm operations. Their tools are focused on planning, monitoring, and financial tracking.
*   **Crop & Activity Planning:** Crop selection, sowing schedules, and timelines.
*   **Resource Management:** Tracking the usage of seeds, fertilizers, equipment, and water.
*   **Financial Tracking:** Comprehensive management of expenses, income, profits, and losses.
*   **Worker Management:** Assigning tasks to workers, tracking attendance, and maintaining labor records.
*   **Alerts & Guidance:** Weather warnings, pest outbreak alerts, and guidance on weed/disease management and pesticide usage.

### 👷 Workers (Field Staff)
The individuals executing the daily manual labor. Their interface is designed for simplicity and task execution.
*   **Task Management:** Viewing daily to-do lists and assigned schedules.
*   **Attendance & Wages:** Marking attendance, requesting leave, and monitoring work hours and payment history (daily, weekly, or task-based).
*   **Issue Reporting:** Reporting field-level issues directly to farmers (e.g., equipment damage, crop issues).

### 👨‍💼 Supervisors (Advisors/Inspectors)
Experts or oversight personnel who ensure smooth operations and provide advisory support.
*   **Advisory & Inspection:** Managing scheduled visits, follow-ups, and field inspections.
*   **Direct Communication:** Integrated chat system for direct messaging with farmers.
*   **Record Management:** Accessing farm and farmer records to provide tailored advice.

### 👑 Superusers (Administrators)
System administrators who manage the platform.
*   **Account Approvals:** Reviewing and approving pending supervisor registrations.
*   **System Oversight:** Managing roles, access, and broad platform operations.

---

## 3. Technical Architecture & Setup

ByteFlow is engineered for simplicity in deployment and execution:
*   **Backend & API:** Powered by NestJS. It handles all business logic, database interactions, and authentication.
*   **Frontend:** A static web application. It is served directly by the NestJS backend, meaning there are no cross-origin (CORS) complexities during production runs.
*   **Single-Port Serving:** Both the frontend application and the backend API (`/api`) are exposed through a single unified port (default `8000`).
*   **API Documentation:** Interactive Swagger documentation is automatically generated and available at `/api/docs`.

### Startup Mechanism (`start.sh`)
The project includes a robust bash script (`start.sh`) that automates the entire startup sequence:
1.  **Dependency Checks:** Verifies that Node.js and npm are installed.
2.  **Port Allocation:** Automatically detects if the preferred port (8000) is busy and falls back to the next available port.
3.  **Bootstrapping:** Installs backend dependencies on the first run.
4.  **Process Management:** Starts the server, tracks its Process ID (PID) in a `.run` directory, and provides a graceful shutdown mechanism (`./start.sh stop`).

## 4. Key Workflows
*   **Worker Linking:** Farmers can connect with independently registered workers, integrating them into their specific farm operations.
*   **Issue Resolution:** Workers submit reports from the field, which appear on the Farmer's dashboard for review and resolution.
*   **Crop Activity Tracking:** Specialized modules (like the Wheat Crop Activity) guide farmers through the lifecycle of specific crops.
