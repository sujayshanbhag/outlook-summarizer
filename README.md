# Outlook Mail Summarizer — Simple (No Login)

A working model that **does not require Microsoft sign-in**. The backend uses **client credentials** to read a configured mailbox.
If Graph access fails, it **falls back to sample emails** so you can see summaries immediately.

## Flow
1) Client calls `GET /api/messages/summarize` (no auth).
2) Server requests an **app-only token** (client credentials) and fetches messages for `USER_EMAIL` from Microsoft Graph.
3) If Graph fails, server loads `sample-emails.json`.
4) Server sends email text to **Azure OpenAI** and returns summaries.

## Setup

### 1) server/.env
```
PORT=5080

TENANT_ID=YOUR_TENANT_ID
CLIENT_ID=YOUR_CLIENT_ID
CLIENT_SECRET=YOUR_CLIENT_SECRET
USER_EMAIL=mailbox@your-domain.com

AZURE_OPENAI_ENDPOINT=YOUR_AOAI_ENDPOINT   # e.g., https://yourname.openai.azure.com
AZURE_OPENAI_API_KEY=YOUR_AOAI_KEY
AZURE_OPENAI_DEPLOYMENT=gpt-4.1-mini-shanbagh
AZURE_OPENAI_API_VERSION=2025-01-01-preview
```

> Use the values you shared earlier: Tenant, Client ID, Client Secret, Azure OpenAI endpoint/key/deployment/version, and set `USER_EMAIL` to the mailbox you want summarized.

### 2) client/.env
```
VITE_API_BASE=http://localhost:5080
```

### 3) Install & Run
```bash
# Terminal 1
cd server
npm i
npm run dev

# Terminal 2
cd client
npm i
npm run dev
```
Open http://localhost:5173 and click **Summarize Emails**.

## Notes
- Requires **Application Permissions** on Graph or an app access policy that grants your app access to the target mailbox. Typical permissions: `Mail.Read` (Application).
- Ensure your Azure AD app is allowed to access user mailboxes (Exchange admin may need to set Application Access Policy).
- This demo redacts logging and enforces sane limits; still treat all data as sensitive.
