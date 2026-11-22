# Chat with Supervisor Redux Migration

## Architecture

The chat page now uses a Redux Toolkit `chat` slice registered in the frontend
store and exposed through React Redux's `Provider`. The existing authentication,
toast, and dialog providers remain in place. There was no prior Redux store or
other reducer to replace.

The page reads chat state with `useSelector` and dispatches async thunks with
`useDispatch`. It keeps only the message draft in React state; scrolling and
polling references remain component refs. The logged-in ID and role come from
the existing `useAuth()` context. The API client continues to attach the
existing session credentials; Redux is not persisted to local or session
storage.

Farmer chat information is resolved from the backend using the authenticated
farmer ID. Supervisor navigation passes the selected farmer ID and display
name in the existing route query string; the supervisor's conversation
summary is then resolved from the backend using the authenticated supervisor
ID. The chat page no longer reads or writes `chatWithUserId`,
`chatWithUserName`, or `chatWithPlanTitle` in localStorage. The associated
dashboard and supervision-plan launch points were updated accordingly.

The page retains the existing markup and CSS, back navigation, sender
identification, timestamps, empty-conversation and no-active-supervisor
messages, error display, and automatic scrolling. It refreshes messages on
`messages:change` socket events and every eight seconds. Both the interval and
socket subscription are cleaned up when the page or conversation changes.
Message results are merged by message ID so polling, socket-triggered reads,
and send responses do not render duplicate messages.

## Thunks and backend endpoints

| Thunk | Backend operation |
|---|---|
| `fetchChatInfo` | Farmer: `GET /messages/farmer/:farmerId/supervisor-chat`; supervisor: `GET /messages/supervisor/:supervisorId/conversations`, then select the requested farmer |
| `fetchConversationMessages` | `GET /messages/conversation?user1Id=:userId&user2Id=:peerId` |
| `sendChatMessage` | `POST /messages` with `senderId`, `receiverId`, and `content` |
| `markConversationAsRead` | `PUT /messages/conversation/read?user1Id=:userId&user2Id=:peerId` |

These are existing backend routes. The frontend API client gained a wrapper
for the existing supervisor-conversations route; no backend endpoint was
created or changed.

## Redux state

| Property | Purpose |
|---|---|
| `messages` | Chronologically ordered, unique messages displayed by the page |
| `supervisorId` | Conversation peer ID: supervisor ID in a farmer chat, farmer ID in a supervisor chat |
| `supervisorName` | Other participant's display name in the chat header and incoming message labels |
| `planTitle` | Supervision plan label in the chat header |
| `isLoading` | Initial chat-information and first-message loading indicator |
| `messagesLoaded` | Prevents periodic refreshes from re-showing the initial loading screen |
| `isSending` | Disables the input and send button during a message POST |
| `isMarkingRead` | Tracks an in-flight mark-read request |
| `error` | Error surfaced in the existing chat error area |
| `readError` | Most recent mark-read-specific failure |
| `chatAvailable` | Controls the existing no-active-supervisor state and message composer availability |

Request IDs guard against stale chat-information or conversation responses
overwriting a more recently selected conversation.

## CRUD availability

The backend currently supports:

- **Create:** `POST /messages`.
- **Read:** conversation, chat-information, supervisor conversation-summary,
  and single-message GET routes.
- **Update:** `PUT /messages/:id` exists, but its DTO only supports changing
  `isRead`; it does not support editing message content. Conversation and
  single-message read-marker routes are also available.
- **Delete:** `DELETE /messages/:id` exists.

The chat screen uses create/read/mark-read only. It does not expose edit or
delete controls. Message-content editing is unavailable in the backend
contract; message deletion is supported by the backend but was not added to
the page because it had no existing UI/functionality to preserve.

## Verification

- Frontend production build: passed.
- Mocked-fetch thunk integration check: passed for farmer chat lookup,
  supervisor conversation lookup, conversation fetching, duplicate-message
  suppression, sending, and marking incoming messages read.
- Chat-localStorage scan: no remaining chat-specific storage keys/usages under
  `frontend/src`.
- No live browser/database end-to-end run was performed. The repository's
  existing `backend/test-full-capacity-and-chat.js` script provisions users
  and supervision records in the database, so it was not run against the
  current environment.
- The frontend build reports the existing large-chunk warning. Dependency
  installation also reported two frontend audit findings; no automatic audit
  fixes were applied as part of this migration.
