---
title: 'Event Execution & Digital Registrations'
status: 'published'
author:
  name: 'MLSC SVEC Core Team'
  picture: 'https://mlscsvec.com/favicon.ico'
slug: '03-event-execution-and-registrations'
description: 'Go-powered event registration pipeline, Cashfree/UPI checkout, Registrations Hub, Excel exports, QR check-in, and reminder emails.'
publishedAt: '2027-01-01T00:00:00.000Z'
---

# Event Execution & Digital Registrations

MLSC SVEC runs an end-to-end digital event engine powered by the **Go 1.23 microservice** (`backend-go/internal/modules/events` & `payments`), with live registrant management inside the **Registrations Hub** (`/admin/events/registrations`).

---

## 1. Digital Registration & Payment Flow

```mermaid
sequenceDiagram
    actor Student as Student
    participant Web as mlscsvec.com/events/[id]/
    participant Go as backend-go (Cloud Run)
    participant CF as Cashfree PG (2023-08-01)
    participant DB as Cloud Firestore
    participant Mail as Gmail SMTP (MLSC SVEC)
    actor Ops as Event Team (/admin/events)

    Student->>Web: Fills event registration form
    alt Paid Event (Cashfree)
        Web->>Go: POST /v1/payments/event/order
        Go->>CF: POST /orders (sanitized customer_id)
        CF-->>Web: Payment Session ID
        Student->>CF: Completes payment
        CF->>Go: HMAC-SHA256 Webhook / Verify Order
    else Free Event
        Web->>Go: POST /v1/events/{id}/register
    end
    Go->>DB: Stores registrant in `registrations`
    Go->>Mail: Dispatches Google Sans Confirmation Email
    Ops->>Go: Opens /admin/events/registrations or Exports .xlsx/.csv
    Ops->>Go: Marks Check-In + Sends Reminder / Feedback Emails
```

---

## 2. Admin Event Management Tools

| Tool | Route | Capabilities |
|---|---|---|
| **Events Directory** | `/admin/events` | View all events (including full speakers, timeline, highlights & registration stats), create/edit/delete events. |
| **Registrations Hub** | `/admin/events/registrations` | Filter registrants per event, check-in status, attendee drawer, delete duplicate entries, bulk actions. |
| **Formula-Safe Exports** | `GET /v1/admin/events/{id}/export?format=xlsx|csv` | Generates 2-sheet `.xlsx` (or `.csv`) workbooks with Excel formula-injection protection. |
| **Automated Emails** | `/admin/events/[id]` | One-click **Event Reminders** and **Post-Event Feedback** emails sent with `MLSC SVEC` display name in `Google Sans`. |

---

## 3. On-Site Check-In Protocol

1. Open `/admin/events/registrations` (or `/admin/attendance`) on a phone or tablet.
2. Verify attendee **Name, Email, Roll Number**, and **Payment Status** (for paid events).
3. Toggle **Checked In** (calls `PATCH /v1/admin/events/{id}/registrations/{regId}/check-in`).
4. Immediately after the event, export the final checked-in `.xlsx` roster for certificates and reporting, then trigger the **Feedback Email** batch.

> [!TIP]
> Cashfree requires `customer_id` to contain **only** `[a-zA-Z0-9_-]` (max 48 chars). Our Go backend handles this automatically via `sanitizeCustomerID()`. If Cashfree returns a `4xx`, the API logs and returns the exact safe `{ message, code }` error detail.
