---
title: 'Admin Responsibilities & Ethical Code'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '01-admin-responsibilities'
description: 'Ethical obligations, confidentiality, audit accountability, and operational discipline for MLSC SVEC administrators.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Admin Responsibilities & Ethical Code

Administrators are the custodians of MLSC SVEC's digital platform, student data, finances, and community trust.

---

## 1. Core Administrative Obligations

1. **Legitimate Operational Use Only:** Elevated privileges across `/admin/`, Firebase `mlsc-30`, and Secret Manager exist strictly for authorized club operations.
2. **Impartiality & Merit:** Evaluate applicants, hackathon teams, PR submissions, and moderation reports purely on documented evidence.
3. **Strict Confidentiality & PII Protection:** Never share student emails, phone numbers, roll numbers, payment UTRs, or interview scores outside authorized club channels.
4. **Verify Before Mutating:** Double-check the **Active Chapter** (`3.0` vs `4.0`) in the sidebar switcher before running bulk status updates, team imports, or mass email dispatches.
5. **Audit via Unified Logs:** Review `/admin/operations/logs` regularly for `error`, `auth`, and `payments` anomalies. Every sensitive action is traceable.
6. **Keep SSoT Updated:** Document any architectural change, new route, schema field, or env variable on `docs.mlscsvec.com` before closing the task.

---

## 2. Prohibited Actions

- Sharing personal login credentials, `session` cookies, or `localStorage.mlsc_admin_token`.
- Storing secrets, `.env` files, or `service-account.json` in public repos, chats, or unencrypted cloud drives.
- Editing production `JWT_SECRET` as a plain-text override in Firebase Console UI instead of Secret Manager.
- Issuing refunds or deleting event/application records without recording context.
