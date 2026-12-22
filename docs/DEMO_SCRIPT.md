# CampusDrive — 2–3 Minute Demo Video Script

**0:00 – 0:20 | Intro & Health Endpoint**
- Show the CampusDrive login screen and briefly state: "CampusDrive is a multi-tenant cloud file-sharing platform built for ABES Engineering College clubs with strict 15 MB quotas, 3-version retention, and 10-minute expiring share links."
- Open `/health` in a browser tab showing `{ roll_no, problem: 3, commit }`.

**0:20 – 0:50 | Authentication & Multi-Tenancy**
- Register or log in as Club Owner (`owner@abes.ac.in`).
- Create a workspace (e.g., **Robotics & AI Club**) and point out the auto-generated invite code (`CD-XXXX-XXXX`).
- Switch to a second browser/incognito window, register/log in as Member, join using the invite code, and show the Members page displaying Owner vs Member roles.

**0:50 – 1:35 | Uploads, Validation & 15 MB Quota**
- Drag and drop a valid PDF → show upload progress, instant quota meter update, and AI PDF summary & tags card on the Preview page.
- Attempt uploading a spoofed/unsupported file (e.g., `.exe` or renamed `.txt` as `.pdf`) → show backend rejecting it with HTTP 415.
- Attempt exceeding the 15 MB limit → show exact quota rejection message (`HTTP 413`).

**1:35 – 2:10 | Versioning & Restoration**
- Upload the same filename 4 times → show Version History keeping only the latest 3 versions (v4, v3, v2) and auto-pruning v1 from Supabase Storage.
- Click **Restore** on v2 → show it restored cleanly as v5 while preserving the 3-version cap.

**2:10 – 2:40 | 10-Minute Share Link, Security & Analytics**
- Click **Share (10m)** → show live countdown timer. Open the public URL in incognito (no login) and show direct download from private Supabase Storage.
- Mention SHA-256 hashed tokens and demonstrate `HTTP 404` on invalid token (and `HTTP 410` after expiry/revocation).
- Open **Activity Logs** and **Storage Analytics** to show real-time Recharts graphs.

**2:40 – 2:55 | Wrap-Up**
- Show cross-tenant isolation (a user in Club B cannot view or download Club A's files) and delete a file to confirm immediate quota reclamation.
