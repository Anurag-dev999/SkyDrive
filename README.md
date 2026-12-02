<div align="center">
  <img src="./public/logo.svg" alt="SkyDrive Logo" width="68" height="68" />
  <h1>SkyDrive</h1>
  <p><strong>A fast, private-first cloud storage vault built with Next.js 16, Tailwind CSS 4, and Supabase.</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-5-3178c6?style=flat-square&logo=typescript" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?style=flat-square&logo=tailwindcss" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/Supabase-Auth%20%7C%20DB%20%7C%20Storage-3ecf8e?style=flat-square&logo=supabase" alt="Supabase" />
    <img src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" alt="MIT License" />
  </p>

  <p>
    <a href="#features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#supabase-setup">Supabase Setup</a> •
    <a href="#quick-start">Quick Start</a> •
    <a href="#troubleshooting">Troubleshooting</a>
  </p>
</div>

---

## Features

| Area | Capabilities |
| :--- | :--- |
| **Hybrid Upload Engine** | Drag-and-drop, empty-state click, or floating action button uploads. Files **<= 20 MB** use standard uploads with timeout protection; files **> 20 MB** automatically switch to chunked resumable uploads via `tus-js-client`. |
| **Private-by-Default Security** | All objects live in a **private** Supabase Storage bucket (`files`). Authenticated access uses Row-Level Security (RLS) scoped to `<user_id>/...` and short-lived signed URLs. |
| **Public Link Sharing** | One-click sharing generates a `/share/[id]` page for any non-trashed file, powered by dedicated anonymous read/download RLS policies. |
| **Smart Organization** | Switch between **Grid** and **List** views, sort by **Name**, **Date**, or **Size** (asc/desc), press `/` anywhere to search, and filter by **My Files**, **Shared**, **Recent** (7 days), **Images**, **Documents**, **Videos**, or **Others**. |
| **Safe Trash & Recovery** | Soft-delete files with an instant **Undo** toast, restore individual items, permanently delete metadata + storage objects, or **Empty Trash** in one action. |
| **Storage & Profile** | Live **5 GB** quota tracking in the sidebar and Account Profile view, plus light/dark mode support. |

---

## Architecture

```mermaid
flowchart LR
    Client["Next.js 16 Client\n(React 19 + AppContext)"] -->|JWT Auth| Auth["Supabase Auth"]
    Client -->|PostgREST + RLS| DB["PostgreSQL\n(profiles, files)"]
    Client -->|"<= 20 MB: Standard\n> 20 MB: TUS Resumable"| Storage["Private Bucket: files"]
    Share["/share/id\n(Anonymous Access)"] -->|Anon RLS Policy| DB
    Share -->|Anon Storage RLS| Storage
```

<details>
<summary><strong>Project Structure</strong> (click to expand)</summary>

```text
├── app/
│   ├── globals.css              # Tailwind CSS 4 theme tokens (light & dark)
│   ├── layout.tsx               # Root layout, fonts, ThemeProvider, Toaster
│   ├── page.tsx                 # Auth gate (AuthPage vs. Dashboard)
│   └── share/[id]/page.tsx      # Public shared-file preview & download page
├── components/
│   ├── auth/                    # AuthPage, LoginForm, SignupForm, ResetForm
│   ├── dashboard/               # Header, Sidebar, FileArea, Grid/List, Preview, Profile
│   └── ui/                      # Radix UI + shadcn/ui primitives
├── context/
│   └── app-context.tsx          # Auth session, file CRUD, uploads, signed URLs
├── lib/
│   ├── file-helpers.ts          # Size formatting, MIME icons, category mapping
│   ├── supabase.ts              # Singleton Supabase client
│   └── types.ts                 # Shared TypeScript interfaces
├── supabase_setup.sql           # Core tables, triggers, indexes, owner RLS & bucket
└── supabase_share_policies.sql  # Anonymous RLS policies for /share/[id]
```

</details>

---

## Supabase Setup

Follow these steps in order to provision your database, triggers, security policies, and private storage bucket.

### 1. Create a Project

1. Sign in at [supabase.com](https://supabase.com) and click **New Project**.
2. Select your organization, set a project name and database password, choose a region, and wait for provisioning to complete.

### 2. Run the SQL Setup Scripts

Open **SQL Editor → New query** in your Supabase dashboard and execute both scripts **in this exact order**:

#### Step A — Run [`supabase_setup.sql`](./supabase_setup.sql)

Creates the core schema, triggers, indexes, and private bucket:

| Object | Purpose |
| :--- | :--- |
| **`public.profiles`** | Stores `id`, `email`, `name`, `avatar_url`, `updated_at` (references `auth.users` with `ON DELETE CASCADE`). |
| **`public.files`** | Stores `id`, `user_id`, `file_name`, `file_path`, `file_size`, `mime_type`, `upload_date`, `is_shared`, `share_url`, `is_trashed`, `trashed_date`, `thumbnail_url`. |
| **`handle_new_user()`** | Trigger (`on_auth_user_created`) that auto-creates a `profiles` row whenever a user signs up. |
| **Indexes** | Indexes on `files(user_id)`, `files(is_trashed)`, `files(upload_date desc)`, and a partial index on `files(is_shared) where is_shared = true`. |
| **Bucket `files`** | Creates a **private** storage bucket (`public = false`) with owner-only `SELECT`, `INSERT`, `UPDATE`, and `DELETE` RLS policies scoped to `<user_id>/...`. |

#### Step B — Run [`supabase_share_policies.sql`](./supabase_share_policies.sql)

Open a second **New query** and run [`supabase_share_policies.sql`](./supabase_share_policies.sql) to enable public `/share/[id]` links:

- **`Anon can read shared file metadata`** on `public.files` (`is_shared = true and is_trashed = false`).
- **`Anon can download shared storage objects`** on `storage.objects` for matching shared, non-trashed files.

> Both SQL scripts use `IF NOT EXISTS` and `DROP … IF EXISTS`, so they are safe to re-run anytime.

### 3. Configure Auth & Verify Storage

1. **Authentication → Providers → Email**: Ensure **Email** is enabled. *(Optional: disable **Confirm email** during local development for instant sign-in.)*
2. **Storage**: Confirm the `files` bucket exists and remains **Private**.

### 4. Whitelist Allowed Origins (CORS)

Under **Project Settings → API → Allowed request origins**, add:

- `http://localhost:3000`
- `http://127.0.0.1:3000`
- Your production domain (e.g., `https://skydrive.yourdomain.com`)

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Create a `.env.local` file in the project root (automatically ignored by `.gitignore`):

```env
NEXT_PUBLIC_SUPABASE_URL=[https://your-project-ref.supabase.co](https://your-project-ref.supabase.co)
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> Find both keys in Supabase under **Project Settings → API** (or **Connect**). Restart your dev server after editing `.env.local`.

### 3. Run the App

```bash
# Development
npm run dev

# Production build
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Troubleshooting

| Symptom | Likely Cause | Fix |
| :--- | :--- | :--- |
| `TypeError: Failed to fetch` on login/signup | Missing env vars or unwhitelisted origin | Check `.env.local`, restart `npm run dev`, and add `http://localhost:3000` in **Settings → API → Allowed request origins**. |
| `/share/[id]` shows **File not found** | Share RLS policies not applied or file is trashed | Run [`supabase_share_policies.sql`](./supabase_share_policies.sql) after [`supabase_setup.sql`](./supabase_setup.sql) and verify `is_shared = true`. |
| Thumbnails or downloads fail | Bucket name mismatch or missing storage policies | Ensure the bucket is named `files` (lowercase, Private) and re-run `supabase_setup.sql`. |

---

<div align="center">
  Licensed under the <a href="./LICENSE">MIT License</a> • Built by <a href="https://github.com/Anurag-dev999">Anurag</a>
</div>