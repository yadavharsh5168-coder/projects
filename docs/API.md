# CampusDrive REST API Documentation

Base URL: `http://localhost:5000` (local) or your Render backend URL (production).

All protected endpoints require header:
```http
Authorization: Bearer <jwt_token>
```

## Health & Configuration
- `GET /health` — Returns `{ roll_no, problem: 3, commit, status, timestamp, services }`.
- `GET /api/config` — Returns fixed system parameters (`15 MB`, `10 min`, `3 versions`, `PDF/PNG/JPG/DOCX`, `owner/member`).

## Authentication
| Method | Endpoint | Body | Response |
|---|---|---|---|
| `POST` | `/api/auth/register` | `{ name, email, password }` | `201 { token, user }` |
| `POST` | `/api/auth/login` | `{ email, password }` | `200 { token, user }` |
| `GET` | `/api/auth/me` | — | `200 { user }` |
| `PATCH` | `/api/auth/me` | `{ name }` | `200 { user }` |

## Tenants (Club Workspaces)
| Method | Endpoint | Role | Description |
|---|---|---|---|
| `POST` | `/api/tenants` | Any | Create workspace (auto-assigns `owner` + generates invite code) |
| `GET` | `/api/tenants` | Member | List workspaces the user belongs to |
| `GET` | `/api/tenants/:id` | Member | Workspace details + stats (+ active invite if owner) |
| `PATCH` | `/api/tenants/:id` | Owner | Update name, department, or description |
| `DELETE` | `/api/tenants/:id` | Owner | Delete workspace and purge all Supabase Storage objects |
| `POST` | `/api/tenants/join` | Any | Body `{ code }` — joins workspace as `member` |
| `GET` | `/api/tenants/:id/members` | Member | List members and roles |
| `PATCH` | `/api/tenants/:id/members/:userId` | Owner | Body `{ role: "owner" \| "member" }` |
| `DELETE` | `/api/tenants/:id/members/:userId` | Owner/Self | Remove member or leave workspace |
| `GET` | `/api/tenants/:id/invitations` | Owner | List invitation codes |
| `POST` | `/api/tenants/:id/invitations` | Owner | Generate a new invitation code |
| `DELETE` | `/api/tenants/:id/invitations/:inviteId` | Owner | Revoke invitation code |

## Files & Quota
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/files` | `multipart/form-data` with `tenantId` + `file`. Validates ext, MIME, magic bytes, 15 MB row-locked quota, auto-prunes beyond 3 versions, triggers non-blocking PDF AI summary. |
| `GET` | `/api/files?tenantId=&search=&type=&sortBy=&sortOrder=` | Search, filter, and sort workspace files |
| `GET` | `/api/files/:id` | Single file metadata including AI summary & tags |
| `GET` | `/api/files/:id/download?versionId=&mode=inline` | Logs download, returns short-lived signed URL |
| `DELETE` | `/api/files/:id` | Deletes file + all versions immediately and frees quota |
| `GET` | `/api/tenants/:id/usage` | Exact quota, used, remaining, file & version counts |

## Versioning
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/files/:id/versions` | List up to 3 retained versions ordered newest first |
| `POST` | `/api/files/:id/restore/:versionId` | Copies selected version to a new latest version inside a quota-safe transaction |

## Expiring Public Share Links
| Method | Endpoint | Auth | Response |
|---|---|---|---|
| `POST` | `/api/files/:id/share` | Member | `201 { share: { shareUrl, expiresAt, expiresInMinutes: 10 } }` |
| `GET` | `/api/tenants/:id/shares` | Member | List active, expired, and revoked share links |
| `DELETE` | `/api/shares/:shareId` | Creator/Owner | Revoke share link immediately |
| `GET` | `/s/:token` | **Public** | `302` redirect to signed download URL; `404` invalid; `410` expired/revoked |

## Activity & Analytics
- `GET /api/tenants/:id/activity?action=&limit=` — Filterable audit log
- `GET /api/tenants/:id/analytics` — Storage history time-series, file type distribution, 14-day activity chart
