# PROJECT FILE READING ORDER

ByteFlow — Farm Operations & Activity Management Platform

---

## Phase 1 — Application Bootstrap

```
1. backend/src/main.ts
   → Entry point, app initialization, CORS, Swagger, global middleware

2. backend/src/app.module.ts
   → Root module importing all feature modules

3. backend/.env
   → Environment configuration (PORT, JWT_SECRET, CORS_ORIGINS)
```

---

## Phase 2 — Core Infrastructure & Common

```
4. backend/src/common/data-store.ts
   → In-memory JSON store with seed data, the actual database layer

5. backend/src/common/data-file.ts
   → File persistence for data store

6. backend/src/common/enums/role.enum.ts
   → All user roles (Superuser, TechnicalAdmin, OperationsAdmin, MasterAdmin, Admin, Supervisor, Farmer, Worker)

7. backend/src/common/enums/task-status.enum.ts
   → Task status and priority enums

8. backend/src/common/enums/crop-status.enum.ts
   → Crop status and season enums

9. backend/src/common/guards/roles.guard.ts
   → Role-based access control guard

10. backend/src/common/decorators/roles.decorator.ts
    → @Roles() decorator for RBAC

11. backend/src/common/middleware/request-logger.middleware.ts
    → Request logging middleware

12. backend/src/common/middleware/rate-limit.middleware.ts
    → Rate limiting middleware

13. backend/src/common/filters/validation-exception.filter.ts
    → Global exception filter

14. backend/src/common/interceptors/response.interceptor.ts
    → Response transformation interceptor

15. backend/src/common/interceptors/api-metrics.interceptor.ts
    → API metrics interceptor

16. backend/src/common/gateways/broadcast.gateway.ts
    → Socket.io gateway for real-time events

17. backend/src/common/logging/file-logger.service.ts
    → File-based logging service
```

---

## Phase 3 — Authentication Module

```
18. backend/src/auth/auth.module.ts
    → Auth module definition

19. backend/src/auth/auth.service.ts
    → Login, register, password reset, token validation

20. backend/src/auth/auth.controller.ts
    → Auth endpoints (login, register, forgot/reset password, me)

21. backend/src/auth/strategies/local.strategy.ts
    → Passport local strategy for login

22. backend/src/auth/strategies/jwt.strategy.ts
    → Passport JWT strategy for token validation

23. backend/src/auth/guards/jwt-auth.guard.ts
    → JWT authentication guard

24. backend/src/auth/jwt.config.ts
    → JWT configuration

25. backend/src/auth/jwt-auth.module.ts
    → JWT module
```

---

## Phase 4 — Users Module (Core Dependency)

```
26. backend/src/users/users.module.ts
    → Users module definition

27. backend/src/users/users.service.ts
    → User CRUD, role-based queries

28. backend/src/users/users.controller.ts
    → User endpoints

29. backend/src/users/users.repository.ts
    → Data access layer

30. backend/src/users/entities/user.entity.ts
    → User entity with all fields

31. backend/src/users/dto/create-user.dto.ts
    → User creation DTO

32. backend/src/users/dto/update-user.dto.ts
    → User update DTO
```

---

## Phase 5 — Farmers Module

```
33. backend/src/farmers/farmers.module.ts

34. backend/src/farmers/farmers.service.ts

35. backend/src/farmers/farmers.controller.ts

36. backend/src/farmers/farmers.repository.ts

37. backend/src/farmers/entities/farmer.entity.ts
```

---

## Phase 6 — Tasks Module

```
38. backend/src/tasks/tasks.module.ts

39. backend/src/tasks/tasks.service.ts

40. backend/src/tasks/tasks.controller.ts

41. backend/src/tasks/tasks.repository.ts

42. backend/src/tasks/entities/task.entity.ts

43. backend/src/tasks/dto/create-task.dto.ts

44. backend/src/tasks/dto/update-task.dto.ts
```

---

## Phase 7 — Crops Module

```
45. backend/src/crops/crops.module.ts

46. backend/src/crops/crops.service.ts

47. backend/src/crops/crops.controller.ts

48. backend/src/crops/crops.repository.ts

49. backend/src/crops/entities/crop.entity.ts

50. backend/src/crops/dto/create-crop.dto.ts

51. backend/src/crops/dto/update-crop.dto.ts
```

---

## Phase 8 — Resources Module

```
52. backend/src/resources/resources.module.ts

53. backend/src/resources/resources.service.ts

54. backend/src/resources/resources.controller.ts

55. backend/src/resources/resources.repository.ts

56. backend/src/resources/entities/resource.entity.ts

57. backend/src/resources/dto/create-resource.dto.ts
```

---

## Phase 9 — Attendance Module

```
58. backend/src/attendance/attendance.module.ts

59. backend/src/attendance/attendance.service.ts

60. backend/src/attendance/attendance.controller.ts

61. backend/src/attendance/attendance.repository.ts

62. backend/src/attendance/entities/attendance.entity.ts

63. backend/src/attendance/dto/create-attendance.dto.ts
```

---

## Phase 10 — Wages Module

```
64. backend/src/wages/wages.module.ts

65. backend/src/wages/wages.service.ts

66. backend/src/wages/wages.controller.ts

67. backend/src/wages/wages.repository.ts

68. backend/src/wages/entities/wage.entity.ts

69. backend/src/wages/dto/create-wage.dto.ts
```

---

## Phase 11 — Leaves Module

```
70. backend/src/leaves/leaves.module.ts

71. backend/src/leaves/leaves.service.ts

72. backend/src/leaves/leaves.controller.ts

73. backend/src/leaves/leaves.repository.ts

74. backend/src/leaves/entities/leave.entity.ts

75. backend/src/leaves/dto/apply-leave.dto.ts
```

---

## Phase 12 — Messages Module

```
76. backend/src/messages/messages.module.ts

77. backend/src/messages/messages.service.ts

78. backend/src/messages/messages.controller.ts

79. backend/src/messages/messages.repository.ts

80. backend/src/messages/entities/message.entity.ts

81. backend/src/messages/dto/create-message.dto.ts
```

---

## Phase 13 — Finance Module

```
82. backend/src/finance/finance.module.ts

83. backend/src/finance/finance.service.ts

84. backend/src/finance/finance.controller.ts

85. backend/src/finance/finance.repository.ts

86. backend/src/finance/entities/finance.entity.ts

87. backend/src/finance/dto/finance.dto.ts
```

---

## Phase 14 — Inspections Module

```
88. backend/src/inspections/inspections.module.ts

89. backend/src/inspections/inspections.service.ts

90. backend/src/inspections/inspections.controller.ts

91. backend/src/inspections/inspections.repository.ts

92. backend/src/inspections/entities/inspection.entity.ts

93. backend/src/inspections/dto/create-inspection.dto.ts
```

---

## Phase 15 — Issues Module

```
94. backend/src/issues/issues.module.ts

95. backend/src/issues/issues.service.ts

96. backend/src/issues/issues.controller.ts

97. backend/src/issues/issues.repository.ts

98. backend/src/issues/entities/issue.entity.ts

99. backend/src/issues/dto/create-issue.dto.ts
```

---

## Phase 16 — Verifications Module

```
100. backend/src/verifications/verifications.module.ts

101. backend/src/verifications/verifications.service.ts

102. backend/src/verifications/verifications.controller.ts

103. backend/src/verifications/verifications.repository.ts

104. backend/src/verifications/entities/verification.entity.ts
```

---

## Phase 17 — Supervisions & Plans Module

```
105. backend/src/supervisions/supervisions.module.ts

106. backend/src/supervisions/supervisions.service.ts

107. backend/src/supervisions/supervisions.controller.ts

108. backend/src/supervisions/supervisions.repository.ts

109. backend/src/supervisions/entities/supervision.entity.ts

110. backend/src/plans/plans.module.ts

111. backend/src/plans/plans.service.ts

112. backend/src/plans/plans.controller.ts

113. backend/src/plans/plans.repository.ts

114. backend/src/plans/entities/plan.entity.ts
```

---

## Phase 18 — Suggestions Module

```
115. backend/src/suggestions/suggestions.module.ts

116. backend/src/suggestions/suggestions.service.ts

117. backend/src/suggestions/suggestions.controller.ts

118. backend/src/suggestions/suggestions.repository.ts

119. backend/src/suggestions/entities/suggestion.entity.ts

120. backend/src/suggestions/dto/create-suggestion.dto.ts
```

---

## Phase 19 — Worker-Farmer Requests Module

```
121. backend/src/worker-farmer-requests/worker-farmer-requests.module.ts

122. backend/src/worker-farmer-requests/worker-farmer-requests.service.ts

123. backend/src/worker-farmer-requests/worker-farmer-requests.controller.ts

124. backend/src/worker-farmer-requests/worker-farmer-requests.repository.ts

125. backend/src/worker-farmer-requests/entities/worker-farmer-request.entity.ts
```

---

## Phase 20 — Worker Payments Module

```
126. backend/src/worker-payments/worker-payments.module.ts

127. backend/src/worker-payments/worker-payments.service.ts

128. backend/src/worker-payments/worker-payments.controller.ts

129. backend/src/worker-payments/worker-payments.repository.ts

130. backend/src/worker-payments/entities/worker-payment.entity.ts
```

---

## Phase 21 — Payments Module

```
131. backend/src/payments/payments.module.ts

132. backend/src/payments/payments.service.ts

133. backend/src/payments/payments.controller.ts

134. backend/src/payments/payments.repository.ts

135. backend/src/payments/entities/payment.entity.ts
```

---

## Phase 22 — Onboarding Module

```
136. backend/src/onboarding/onboarding.module.ts

137. backend/src/onboarding/onboarding.service.ts

138. backend/src/onboarding/onboarding.controller.ts

139. backend/src/onboarding/guards/farmer-onboarding.guard.ts
    → Guard to check farmer profile completion
```

---

## Phase 23 — Permissions Module

```
140. backend/src/permissions/permissions.module.ts

141. backend/src/permissions/permissions.service.ts

142. backend/src/permissions/permissions.controller.ts

143. backend/src/permissions/permissions.repository.ts

144. backend/src/permissions/entities/permission.entity.ts
```

---

## Phase 24 — Admin Modules

```
145. backend/src/admin/admin.module.ts

146. backend/src/admin/admin.service.ts

147. backend/src/admin/admin.controller.ts

148. backend/src/admin/entities/admin.entity.ts

149. backend/src/technical-admin/technical-admin.module.ts

150. backend/src/technical-admin/technical-admin.service.ts

151. backend/src/technical-admin/technical-admin.controller.ts

152. backend/src/verification-admin/verification-admin.module.ts

153. backend/src/verification-admin/verification-admin.service.ts

154. backend/src/verification-admin/verification-admin.controller.ts
```

---

## Phase 25 — Operations Module

```
155. backend/src/operations/operations.module.ts

156. backend/src/operations/operations.service.ts

157. backend/src/operations/operations.controller.ts
```

---

## Phase 26 — Presence & Security Modules

```
158. backend/src/presence/presence.module.ts

159. backend/src/presence/presence.service.ts

160. backend/src/presence/presence.controller.ts

161. backend/src/security-events/security-events.module.ts

162. backend/src/security-events/security-events.service.ts

163. backend/src/security-events/security-events.controller.ts

164. backend/src/security-events/entities/security-event.entity.ts

165. backend/src/technical-errors/technical-errors.module.ts

166. backend/src/technical-errors/technical-errors.service.ts

167. backend/src/technical-errors/technical-errors.controller.ts

168. backend/src/technical-errors/entities/technical-error.entity.ts
```

---

## Phase 27 — Analytics Module

```
169. backend/src/analytics/analytics.module.ts

170. backend/src/analytics/analytics.service.ts

171. backend/src/analytics/analytics.controller.ts
```

---

## Phase 28 — Agribazaar Module

```
172. backend/src/agribazaar/agribazaar.module.ts

173. backend/src/agribazaar/agribazaar.service.ts

174. backend/src/agribazaar/agribazaar.controller.ts

175. backend/src/agribazaar/agribazaar.repository.ts

176. backend/src/agribazaar/entities/agribazaar.entity.ts
```

---

## Phase 29 — Upload Module

```
177. backend/src/upload/upload.module.ts

178. backend/src/upload/upload.service.ts

179. backend/src/upload/upload.controller.ts
```

---

## Phase 30 — System Monitor Module

```
180. backend/src/system-monitor/system-monitor.module.ts

181. backend/src/system-monitor/system-monitor.service.ts

182. backend/src/system-monitor/system-monitor.controller.ts
```

---

## Phase 31 — Frontend Integration

```
183. frontend/api-client.js
    → Centralized API client (REST + Socket.io)

184. frontend/global/navbar.js
    → Navigation bar component

185. frontend/global/script.js
    → Shared utilities

186. frontend/global/dialog.js
    → Modal dialog component

187. frontend/global/toast.js
    → Toast notifications
```

---

## Reading Completion

After reading all files in order, you will understand:

1. **Application Bootstrap** — How NestJS starts and initializes
2. **Core Infrastructure** — In-memory store, guards, middleware, interceptors
3. **Authentication** — JWT-based auth with local and JWT strategies
4. **Users & Farmers** — Core user management and farmer profiles
5. **Tasks** — Task assignment and tracking workflow
6. **Crops** — Crop planning and management
7. **Resources** — Farm resources tracking
8. **Attendance** — Worker check-in/check-out
9. **Wages** — Wage calculation
10. **Leaves** — Leave management
11. **Messages** — Internal messaging
12. **Finance** — Revenue/expense tracking
13. **Inspections** — Farm inspection workflow
14. **Issues** — Issue reporting system
15. **Verifications** — Supervisor verification
16. **Supervisions** — Supervisor-farmer relationships
17. **Plans** — System supervision plans
18. **Suggestions** — Supervisor recommendations
19. **Worker-Farmer Requests** — Worker-farmer connection
20. **Worker Payments** — Worker payment tracking
21. **Payments** — Payment processing
22. **Onboarding** — Farmer onboarding flow
23. **Permissions** — Role permission management
24. **Admin Modules** — Admin dashboards
25. **Operations** — Operations management
26. **Security** — Audit logging and error tracking
27. **Analytics** — Reporting
28. **Agribazaar** — Agricultural marketplace
29. **Upload** — File upload handling
30. **System Monitor** — Health monitoring
31. **Frontend** — API client and shared components
