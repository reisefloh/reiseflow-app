# Feature: User Request System

## Overview
Admin-Interface für User-Anfragen (Bugs, Features, Fragen) über GitHub Issues.

## Architecture

### Flow
```
User klickt "Anfrage senden" (Modal in App)
  ↓
API Route `/api/submit-request` (Backend)
  ↓
GitHub API → Issue erstellen in reisefloh/reiseflow-app
  ↓
Label: "user-request"
  ↓
Admin erhält Email-Notification
```

### Tech
- **Frontend:** Modal-Component + Form mit `type`, `message`, `email`
- **Backend:** API Route in Next.js (`/api/submit-request`)
- **Storage:** GitHub Issues (native Workflow)
- **Auth:** GitHub Token im `.env` (Server-side)
- **Notifications:** GitHub Email Settings (Standard)

## Implementation Steps

### Phase 1: Backend (API Route)
- [ ] GitHub Token in `.env.local` und Production-Secrets
- [ ] API Route `/api/submit-request` schreiben
  - POST endpoint
  - Body: `{ message, type, email }`
  - GitHub API call → Issue erstellen
  - Label: `user-request`
  - Response: Success/Error

### Phase 2: Frontend (UI)
- [ ] Modal/Dialog Component
  - Trigger-Button (FAB oder Menu)
  - Form Fields: type (Bug/Feature/Frage), message, email
  - Submit + Loading State
- [ ] Error Handling
- [ ] Success Feedback (Toast)

### Phase 3: Admin Setup
- [ ] GitHub Notifications aktivieren (Settings → Notifications)
- [ ] Repo Watch Custom → Issues
- [ ] Gmail Filter für `[user-request]` Labels

## Acceptance Criteria
- ✅ User kann Anfrage aus App absenden
- ✅ Issue wird automatisch in GitHub erstellt
- ✅ Label `user-request` ist vorhanden
- ✅ Admin erhält Email-Notification
- ✅ Fehlgeschlagene Requests werden gehandelt (offline queue in IndexedDB optional)

## Notes
- Token bleibt geheim auf Server (nicht im Frontend)
- 2-3 Anfragen/Woche → keine Skalierungsprobleme
- GitHub Issues dienen als native Versionskontrolle + Konversations-Thread
