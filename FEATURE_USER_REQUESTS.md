# Feature: User Request System

## Overview
Admin-Interface für User-Anfragen (Bugs, Features, Fragen, Template-Requests) über private Deeplinks. Dateien werden auf dem Backend gespeichert, nicht auf GitHub.

## Architecture

### Flow
```
User klickt "Anfrage senden" (Modal in App)
  ↓
Füllt aus: Typ, Nachricht, Email, optional Datei
  ↓
API Route `/api/requests` (Backend)
  ├─ Speichert optional Datei mit eindeutigem Token
  ├─ Generiert Private Deeplink-URL
  └─ Erstellt GitHub Issue (manuell oder Webhook)
  ↓
GitHub Issue enthält Download-Link mit Token
  ↓
Admin erhält Email-Notification von GitHub
  ↓
Admin öffnet Link → validiert Token → downloaded Datei
```

### Tech Stack
- **Frontend:** Modal-Component + Form mit `type`, `message`, `email`, `attachment`
- **Backend:** API Route in Next.js (`/api/requests` + `/api/templates/[id]/download`)
- **Storage:** Server-Dateisystem (`/opt/reisefloh/uploads/templates`)
- **Security:** Token-basiert (UUID), keine GitHub Credentials needed
- **Notifications:** GitHub Email Settings (Standard)

## Implementation Steps

### Phase 1: Backend (API Routes)

#### 1.1 POST /api/requests
- [ ] Validiere Request (Zod Schema)
  - `type`: "bug" | "feature" | "question" | "template-request"
  - `message`: string (500 chars max)
  - `email`: string (optional)
  - `attachment`: File (optional, max 5MB, .pdf/.xlsx/.xls)
- [ ] Falls Datei vorhanden:
  - [ ] Generiere fileId (UUID) + accessToken (UUID)
  - [ ] Speichere Datei zu: `/opt/reisefloh/uploads/templates/{fileId}/{filename}`
  - [ ] Speichere Metadata JSON mit: originalName, mimeType, sizeKB, uploadedAt, userEmail, accessToken, expiresAt (+30 Tage)
  - [ ] Generiere Download-URL: `https://reisefloh.maydoz.com/api/templates/{fileId}/download?token={accessToken}`
- [ ] Response: `{ success: true, message: "...", downloadUrl?: string }`

#### 1.2 GET /api/templates/[id]/download
- [ ] Token-Validierung (URL param)
- [ ] Lese Metadata JSON
- [ ] Validiere Token (compare mit stored token)
- [ ] Validiere Expiration (30 Tage)
- [ ] Finde & serve Datei
  - [ ] Content-Type richtig setzen
  - [ ] Content-Disposition: attachment
  - [ ] Cache-Control: no-cache
- [ ] Fehlerbehandlung: 401 (kein Token), 403 (falscher Token), 410 (abgelaufen), 404 (nicht gefunden)

#### 1.3 Environment Variables
- [ ] `.env.local` (dev): `UPLOAD_DIR`, `UPLOAD_MAX_SIZE`, `UPLOAD_RETENTION_DAYS`
- [ ] `.env` (server): Gleiche Variablen via `HETZNER_APP_ENV`
- [ ] `NEXT_PUBLIC_APP_URL` für Download-Links in GitHub Issue

#### 1.4 Zod Schema
```typescript
// lib/schemas/request.ts
export const requestSchema = z.object({
  type: z.enum(["bug", "feature", "question", "template-request"]),
  message: z.string().min(10).max(500),
  email: z.string().email().optional(),
  attachment: z.instanceof(File).optional()
    .refine(f => !f || f.size <= 5 * 1024 * 1024, "Max 5MB")
    .refine(f => !f || [".pdf", ".xlsx", ".xls"].includes(path.extname(f.name).toLowerCase()), "Only PDF/Excel")
});
```

### Phase 2: Frontend (UI)

#### 2.1 RequestDialog Component
- [ ] Trigger-Button in:
  - [ ] Footer (components/Nav.tsx zeigt footer in layout.tsx)
  - [ ] Hilfe-Page (components/HelpContent.tsx)
- [ ] Modal mit:
  - [ ] Kategorie Radio: Bug | Feature | Frage | Template-Request
  - [ ] Nachricht TextArea (500 chars, counter)
  - [ ] Email Input (optional, pre-fill if available)
  - [ ] Datei-Upload (optional, drag-drop + file picker, max 5MB)
  - [ ] Submit-Button + Loading State
  - [ ] Error Handling + Toast Feedback

#### 2.2 File Upload Handling
- [ ] Datei-Validierung Frontend-side (size, type)
- [ ] Drag-Drop Zone (optional)
- [ ] File-Picker
- [ ] Progress-Indikator (optional)
- [ ] Error wenn zu groß/falscher Typ

#### 2.3 Integration
- [ ] `components/RequestDialog.tsx` - Modal Component
- [ ] `lib/schemas/request.ts` - Zod Validation
- [ ] Hook: `useRequestDialog()` oder State Management

### Phase 3: GitHub Issue Integration

#### 3.1 Issue Body Template
```markdown
## User Request: [{TYPE}] {FIRST_50_CHARS_OF_MESSAGE}

**Category:** {type}
**User Email:** {email}
**Submitted:** {ISO_TIMESTAMP}

---

### Message:
> {full_message}

{IF_ATTACHMENT}
### 📎 Attachment:
📄 {filename} ({sizeKB} KB)
🔗 [Download](https://reisefloh.maydoz.com/api/templates/{id}/download?token={token})
*Expires: 30 days from upload*
{/IF_ATTACHMENT}

---
*Dieser Request wurde automatisch erstellt via Reisefloh-App*
```

#### 3.2 GitHub Issue Creation
**Option A (MVP):** Admin erstellt Issue manuell
- [ ] Dokumentiere Flow: User sieht Success-Message mit Issue-Creation-Hinweis
- [ ] Admin macht: Öffne GitHub Issues + create manuell (später automatisierbar)

**Option B (Later):** GitHub App Webhook
- [ ] (Für Phase 2: Integration mit GitHub API + Personal Access Token)

### Phase 4: Admin Setup (GitHub Notifications)

- [ ] GitHub Account → Settings → Notifications → Email aktivieren
- [ ] Repo Watch → Custom → Issues ✓
- [ ] (Optional) Gmail Filter für `[user-request]` Labels

## Acceptance Criteria

- ✅ User kann über Modal Anfrage mit Nachricht senden
- ✅ Optional: User kann kleine Datei (.pdf, .xlsx, max 5MB) anhängen
- ✅ Datei wird auf Server gespeichert (nicht Base64 im Issue)
- ✅ Deeplink mit Token generiert (gültig 30 Tage)
- ✅ Datei ist nur via Token erreichbar (nicht öffentlich)
- ✅ GitHub Issue wird erstellt (manuell oder automatisch)
- ✅ Issue enthält Download-Link mit Token
- ✅ Admin erhält Email-Notification von GitHub
- ✅ Datei-Zugriff ist loggbar (optional: wer, wann, welche Datei)
- ✅ Alte Dateien werden gelöscht (nach 30 Tagen)

## Notes

- **Token-Sicherheit:** Tokens sind UUIDs, nicht sequenziell, zufällig → praktisch unmöglich zu bruteforce
- **File-Storage:** `/opt/reisefloh/uploads/templates` ist persistent auf Hetzner (via Docker volume)
- **Offline:** Requests können offline in IndexedDB gepuffert werden (Phase 2)
- **GitHub Token:** NICHT benötigt! Nur für spätere Automatisierung
- **Skalierung:** 2-3 Requests/Woche = keine Performance-Probleme
- **Future:** GitHub API Integration, Issue-Auto-Creation, Admin-Dashboard für Datei-Verwaltung

## File Structure

```
app/
├── api/
│   ├── requests/
│   │   └── route.ts                  ← POST /api/requests
│   │
│   └── templates/
│       └── [id]/
│           └── download/
│               └── route.ts          ← GET /api/templates/[id]/download
│
components/
├── RequestDialog.tsx                 ← Modal + Form
├── Nav.tsx                           ← Footer Link (modify)
└── HelpContent.tsx                   ← Hilfe-Page Link (modify)

lib/
└── schemas/
    └── request.ts                    ← Zod Schema

(optional) app/admin/
└── requests/
    └── page.ts                       ← Later: Admin Dashboard

uploads/
└── templates/
    ├── {uuid-1}/
    │   ├── metadata.json
    │   └── hessen-reisekosten.xlsx
    └── {uuid-2}/
        └── ...
```

## Environment Variables

```bash
# .env.local (development)
UPLOAD_DIR=./uploads/templates
UPLOAD_MAX_SIZE=5242880              # 5MB in bytes
UPLOAD_RETENTION_DAYS=30
NEXT_PUBLIC_APP_URL=http://localhost:3000

# .env (production via HETZNER_APP_ENV)
UPLOAD_DIR=/app/uploads/templates
UPLOAD_MAX_SIZE=5242880
UPLOAD_RETENTION_DAYS=30
NEXT_PUBLIC_APP_URL=https://reisefloh.maydoz.com
```

## Testing

- [ ] File upload: 50KB PDF → download works
- [ ] File upload: 500KB Excel → download works
- [ ] File upload: 10MB PDF → rejected (too large)
- [ ] Token expiration: 30 days + 1 day → 410 Gone
- [ ] Invalid token → 403 Forbidden
- [ ] Form validation: Empty message → error
- [ ] Form validation: Invalid email → error
- [ ] Success toast after submission
- [ ] Error toast on failure
- [ ] Offline scenario: Message queued in IndexedDB (Phase 2)

## Related

- Deployment: `deploy/README.md`
- Product: `PRODUCT.md`
- Design: `DESIGN.md`
