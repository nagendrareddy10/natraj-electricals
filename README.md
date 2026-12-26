# Natraj Electricals — Shop Manager (Android & iOS PWA)

Lightweight, installable mobile web app built specifically for **Natraj Electricals** to move motor & submersible pump records off paper and clearly track monthly profits, losses, unsold stock, and shop expenses across up to **10 simultaneous users on Android & iOS**.

## Key Features
- **Works on Android & iOS (No App Store Fees):** Install directly to the home screen from Chrome (Android) or Safari (iPhone/iPad).
- **2 Simple Ways to Enter Data:**
  1. **Big-Button Guided Forms:** `+ Sale`, `+ Purchase`, `+ Expense` with searchable memory of every motor ever bought (even if never sold yet) and live profit/loss warnings before saving.
  2. **Quick Plain-Text Diary Entry:** Type naturally like `"Sold 2 Kirloskar 1HP openwell 6400 UPI"` or `"Bought 5 CRI 1.5HP borewell 8300"` — the app auto-matches existing stock, calculates profit, and saves in 1 tap.
- **End-of-Month Profit & Loss-Reduction Advisor:**
  - True Net Profit (`Sales Revenue − Motor Cost − Shop Expenses`).
  - Ranks which motors, pump categories, and brands give the best margins.
  - Flags below-cost sales, thin-margin deals, and unsold/dead stock locking up cash — with concrete price & restock recommendations.
- **Zero Data Loss:** Multi-sheet Excel (`.xlsx`) export, full `.json` backup/restore, and direct **1-Tap Google Drive Backup** (`Natraj Electricals Backups` folder).
- **Safe for 10 Concurrent Staff:** Append-only transaction ledger + Supabase PostgreSQL schema with Row Level Security (RLS), Owner/Staff roles, and a database-level 10-user cap.

---

## 1. Run Locally
```bash
npm install
npm run dev
```
Open the local URL in your browser (starts in **Instant Local Mode** with sample Natraj Electricals data so you can explore right away; go to **Backup → Clear & Start Fresh** when ready for real entries).

---

## 2. Enable Multi-User Cloud Sync (Up to 10 Staff on Android & iOS)
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase and run the entire contents of `supabase/schema.sql`.
   - Sets up `products`, `transactions`, `expenses`, and `shop_profiles`.
   - Enforces a **maximum of 10 active users**.
   - First user to sign up automatically gets the **Owner** role (can delete entries and manage staff); subsequent users get **Staff** role.
3. Copy `.env.example` to `.env` and fill in your Supabase keys (from **Project Settings → API**):
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   ```

---

## 3. Enable 1-Tap Direct Google Drive Backup (Optional)
1. Go to [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials).
2. Enable the **Google Drive API**.
3. Create an **OAuth Client ID** (type: **Web application**) and add your app URL (e.g. `https://natraj-electricals.vercel.app` and `http://localhost:5173`) under **Authorized JavaScript origins**.
4. Add the Client ID to `.env`:
   ```env
   VITE_GOOGLE_CLIENT_ID=YOUR_CLIENT_ID.apps.googleusercontent.com
   ```
*(Even without this step, **Download Excel (.xlsx)** and **Full Backup (.json)** work out of the box and can be saved directly to Google Drive on any phone.)*

---

## 4. Deploy Free for Your Team (Vercel / Netlify / Cloudflare Pages)
```bash
npm run build
```
Deploy the repo to **Vercel**, **Netlify**, or **Cloudflare Pages** (free tier), set the same `.env` variables in the dashboard, and share the link with your staff:
- **Android (Chrome):** Menu `⋮` → **Add to Home screen**
- **iPhone (Safari):** Share `↑` → **Add to Home Screen**
