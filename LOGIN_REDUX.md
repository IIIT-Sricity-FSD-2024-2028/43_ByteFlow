# Login and forgot password: Redux

One form at `/login` for Farmer, Worker and Supervisor. The old role-based addresses
redirect to it. The backend returns the role and `features/auth/destinations.js` picks
the dashboard. Customer Care agents use the same form, because they have no other one.
Admins use the shield button.

Code: `frontend/src/features/auth/`. State: `state.auth`.

## Repository: User (1 x 4 = 4 CRUD reducers, all saved by the backend)

| CRUD | Reducer | Backend (controller) | Started by |
|---|---|---|---|
| Create | `createAccount` | `POST /auth/register` (Auth) | `registerAccount` thunk |
| Read | `readAccount` | `POST /auth/login` (Auth) | `login` thunk |
| Update | `updateAccount` | `GET /auth/me`, profile updates | `fetchCurrentUser` thunk, settings pages |
| Delete | `deleteAccount` | `DELETE /users/me` (Users) | `deleteMyAccount` thunk |

Other slices: `login` (form, errors), `passwordReset` (steps, errors), `clock` (developer test date).

## Login

```
form -> validation.js -> dispatch(login) -> api.js -> AuthController -> AuthService
     -> UsersRepository -> token and role -> readAccount -> useSelector -> redirect by role
```

## Forgot password

1. `requestResetCode` calls `POST /auth/forgot-password`.
2. The code goes to the account's email. With no SMTP settings in development it is
   printed in the backend terminal. It is never in the API response.
3. `submitNewPassword` calls `POST /auth/reset-password`.
4. A code works once, for 15 minutes, with 5 attempts and one send per minute.

For real email set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in
`backend/.env`, then restart the backend. An account without an email cannot receive a code.

## Rules

- No localStorage or sessionStorage for these roles. A refresh needs a new login.
- Passwords and codes are refs, never store values.
- Leaving a form clears its slice. Changing account empties the whole store.
- Inside these dashboards navigate with `useNavigate` or `goTo()`. A
  `window.location` change reloads the page and signs the user out.

Only login, registration submit, account deletion, forgot password and the session are
converted here. The other data on the three dashboards is converted separately.
