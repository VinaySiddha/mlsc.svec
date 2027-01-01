---
title: 'Technical Infrastructure Handover'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-technical-handover'
description: 'Step-by-step ownership transfer for GitHub, Firebase mlsc-30, Cloud Run services, Secret Manager, and Cashfree.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Technical Infrastructure Handover

Failure to transfer cloud ownership and rotate secrets during leadership transitions can lock domains, break admin login (`JWT_SECRET` drift), or cause billing disruptions.

---

## 1. Infrastructure Transfer Matrix

| Component | Outgoing Lead Action | Incoming Lead Verification |
|---|---|---|
| **GitHub Repository (`mlsc.svec`)** | Promote incoming lead to Owner/Maintainer with 2FA enabled | Confirm push access & App Hosting webhook trigger |
| **Firebase Project (`mlsc-30`, `#376409105264`)** | Grant IAM Owner role in Firebase / Google Cloud Console | Verify access to Firestore (`asia-south1`), Auth, Storage, and App Hosting (`mlsc`, `backend-go`) |
| **Google Cloud Secret Manager** | Verify all runtime secrets exist (`JWT_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `GEMINI_API_KEY`, `GOOGLE_API_KEY`, `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`) | Confirm **both** `mlsc` and `backend-go` bind `JWT_SECRET:latest` (no plain-text overrides!) |
| **Primary Super Admin Access** | Transfer/update `super_admin` roles in Firestore `users` & `/admin/users` | Sign in at `https://mlscsvec.com/login/` and open `/admin/operations/logs/` |
| **Domain DNS (`mlscsvec.com`)** | Transfer registrar/DNS admin access | Confirm TLS, `mlscsvec.com`, `www.mlscsvec.com`, and `docs.mlscsvec.com` resolve |
| **Cashfree Merchant Account** | Transfer admin access & rotate API keys if needed | Verify `CASHFREE_MODE=production` matches live keys |
| **Gmail SMTP Sender** | Rotate Gmail App Password (`GMAIL_APP_PASSWORD`) in Secret Manager | Confirm `/v1/operations/health` reports `"mailStatus": "operational"` |

---

## 2. Mandatory Credential Rotation Checklist

After every leadership handover:
- [ ] Generate and update a new `JWT_SECRET` in Secret Manager (invalidates old admin sessions cleanly).
- [ ] Grant Secret Manager access to both `mlsc` and `backend-go`, then trigger rollouts for both.
- [ ] Revoke old local `service-account.json` keys in Google Cloud IAM and generate fresh ones only for active leads.
- [ ] Rotate `GMAIL_APP_PASSWORD` and Cashfree API secret keys.
- [ ] Confirm zero secrets exist in git history, `.env.example`, or Docker images.

---

## 3. Handover Sign-Off Verification

1. Run local checks: `npm run typecheck`, `cd backend-go && go vet ./... && go test -v ./... && go build ./...`.
2. Probe `https://backend-go-376409105264.us-central1.run.app/v1/operations/health` → confirm `dbStatus`, `aiStatus`, and `mailStatus` are all `"operational"`.
3. Sign in at `https://mlscsvec.com/login/` → confirm redirect into `/admin/` (no bounce back to `/login/`).
4. Open `/admin/events/`, `/admin/applications/`, and `/admin/operations/logs/` → confirm live data renders cleanly.
5. Check `https://mlscsvec.com/sitemap.xml` and `https://mlscsvec.com/robots.txt` return `200 OK`.
