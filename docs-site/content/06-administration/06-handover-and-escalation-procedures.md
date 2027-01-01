---
title: 'Admin Handover & Escalation Procedures'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '06-handover-and-escalation-procedures'
description: 'Incident escalation matrix, emergency response, and annual administrative succession protocols.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Admin Handover & Escalation Procedures

Clear escalation protocols ensure swift resolution for technical outages, safety concerns, and leadership transitions.

---

## 1. Incident Escalation Matrix

```text
┌───────────┬─────────────────────────────────┬───────────────────────────┐
│ Severity  │ Incident Type                   │ Immediate Action Protocol │
├───────────┼─────────────────────────────────┼───────────────────────────┤
│ Level 1   │ Production Website Downtime /   │ On-call Tech Lead alerts  │
│ (Critical)│ Security Breach / Payment Fail  │ President; roll back PR.  │
├───────────┼─────────────────────────────────┼───────────────────────────┤
│ Level 2   │ Code of Conduct Violation /     │ Remove offending messages;│
│ (High)    │ Severe Harassment / Lab Incident│ escalate to Ops Lead & FA.│
├───────────┼─────────────────────────────────┼───────────────────────────┤
│ Level 3   │ Minor UI Bug / User Ticket /    │ Assign to volunteer lead; │
│ (Medium)  │ Certificate Typo                │ resolve within 24 hours.  │
└───────────┴─────────────────────────────────┴───────────────────────────┘
```

---

## 2. Annual Administrative Handover Process

1. **Succession Selection:** In May of each academic year, outgoing leads interview and nominate incoming successors.
2. **Access Transition:** Outgoing administrators guide incoming leads through all portals (`/admin`, Firebase `mlsc-30`, Cloud Run, Secret Manager, Cashfree, and GitHub).
3. **Institutional Audit:** Complete verification of `docs.mlscsvec.com` and `/admin/operations/logs` to confirm all active services, roles, and endpoints are accurately documented.
4. **Credential Rotation:** Rotate `JWT_SECRET`, `GMAIL_APP_PASSWORD`, Cashfree keys, and any local `service-account.json` keys in Google Cloud Secret Manager / IAM (ensure both `mlsc` and `backend-go` stay bound to the same `JWT_SECRET:latest`).
