# Team Task Assignment Plan

This document outlines the breakdown of the ByteFlow Farm Management backend implementation and frontend integration into assignable Jira Epics and Tasks.

## Overview of Epics
1. **Epic 1: Core Architecture & Security** - Foundation of the NestJS application and Role-Based Access Control (RBAC).
2. **Epic 2: Core Farm Entities** - API development for Users, Tasks, and Crops.
3. **Epic 3: Operations & Workforce Management** - API development for Resources, Issues, Attendance, Wages, and Leaves.
4. **Epic 4: Integration & Quality Assurance** - Swagger documentation, Frontend integration, and Testing.

---

## Task Breakdown

| Issue Type | Epic Name | Task Summary | Description | Est. Time | Assignee |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Epic | Core Architecture & Security | NestJS Foundation & RBAC | Bootstrap application and implement shared logic & security | - | Lead Backend Dev |
| Task | Core Architecture & Security | Bootstrap NestJS Project | Initialize project, configure TypeScript, Swagger base setup, and CORS | 1h | Backend Dev 1 |
| Task | Core Architecture & Security | Implement RBAC & Security Guards | Create custom `@Roles` decorator and `RolesGuard` checking `x-role` header | 1.5h | Backend Dev 2 |
| Task | Core Architecture & Security | Build Global Utilities | Implement Global Enums, Response Interceptor, and ValidationExceptionFilter | 1.5h | Backend Dev 1 |
| Epic | Core Farm Entities | APIs for Users, Tasks, Crops | Develop modules with In-Memory Repositories, Services, and Controllers | - | Backend Team |
| Task | Core Farm Entities | Develop Users Module | CRUD operations for Superusers, Supervisors, Farmers, and Workers | 2h | Backend Dev 1 |
| Task | Core Farm Entities | Develop Tasks Module | CRUD for Tasks including assignment, status updates, and priorities | 2h | Backend Dev 2 |
| Task | Core Farm Entities | Develop Crops Module | CRUD for Crop planning, field management, and seasonal tracking | 1.5h | Backend Dev 1 |
| Epic | Operations & Workforce Management | Farm Operations & HR APIs | Develop modules for Resources, Issues, and HR functionalities | - | Backend Team |
| Task | Operations & Workforce Management | Develop Resources Module | Inventory management and low stock detection logic | 1.5h | Backend Dev 2 |
| Task | Operations & Workforce Management | Develop Issues Module | Issue reporting, assignment workflows, and history tracking | 1.5h | Backend Dev 1 |
| Task | Operations & Workforce Management | Develop Attendance Module | Check-in/check-out tracking and monthly summaries | 1.5h | Backend Dev 2 |
| Task | Operations & Workforce Management | Develop Wages Module | Calculate and track wages based on hours worked and daily rates | 1.5h | Backend Dev 1 |
| Task | Operations & Workforce Management | Develop Leaves Module | Application, approval, and rejection workflows for worker leaves | 1.5h | Backend Dev 2 |
| Epic | Integration & Quality Assurance | Docs, Frontend Hookup & Tests | Finalizing API consumption and ensuring code quality | - | Fullstack Team |
| Task | Integration & Quality Assurance | Finalize Swagger API Documentation | Add decorators, request bodies, and response schemas to all endpoints | 2h | Backend Dev 1 |
| Task | Integration & Quality Assurance | Build Frontend API Client | Create reusable fetch utility and service modules for API calls | 1.5h | Frontend Dev |
| Task | Integration & Quality Assurance | Integrate APIs into Frontend | Replace all `localStorage` CRUD operations with live API calls across all UI views | 4h | Frontend Dev |
| Task | Integration & Quality Assurance | Implement Unit and E2E Tests | Write service test suites and E2E flows to ensure 100% core coverage | 3h | QA / Backend Dev 2 |
