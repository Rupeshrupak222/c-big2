# Visitor Tracking Setup Guide

## ✅ What's Already Done

1. **Backend API** — `POST /api/public/track` accepts visitor data (CORS enabled for all domains)
2. **Database** — `VisitorLog` table created in Supabase with all indexes
3. **Admin Portal** — Full visitors page at `/admin/visitors` with stats, filters, and details
4. **Auto-tracking in CRM** — Every page navigation in the CRM is now automatically tracked

---

## 🚀 How to Test (Local)

### Test 1: CRM auto-tracking

1. Open **http://localhost:3000**
2. Navigate around the CRM (Dashboard → Employees → Sales → etc.)
3. Go to **http://localhost:3000/admin/visitors**
4. You should see your session tracked with all the pages you visited

### Test 2: Manual API call

Run this in a terminal:

```bash
curl -X POST http://localhost:4000/api/public/track \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"test-123","page":"/test-page","name":"Manual Test"}'
```

Or PowerShell:
```powershell
Invoke-RestMethod -Uri "http://localhost:4000/api/public/track" -Method POST `
  -ContentType "application/json" `
  -Body '{"sessionId":"test-123","page":"/test-page"}'
```

Then check `/admin/visitors` — you'll see the test entry.

---

## 🌐 Track adyapanschool.com (or any external site)

### Option 1: Hosted script (recommended for production)

1. **Deploy your CRM backend** to production (e.g., AWS, Vercel, etc.)
2. The tracking script is already served at: `https://your-crm-domain.com/tracker.js`
3. Edit `/frontend/public/tracker.js` and change line 14:
   ```js
   var API_URL = 'https://your-actual-backend.com/api/public/track'
   ```
4. Add this ONE line to the `<head>` of **adyapanschool.com**:
   ```html
   <script src="https://your-crm-domain.com/tracker.js" async></script>
   ```

That's it. Every page view on adyapanschool.com will now be tracked.

### Option 2: Inline script (faster, no extra request)

Copy the **entire contents** of `/frontend/public/tracker.js`, update the `API_URL`, and paste directly into the `<head>` of adyapanschool.com wrapped in `<script>` tags.

---

## 📊 What Gets Tracked

### Automatic data:
- Session ID (unique per browser session)
- Page URL
- Referrer (previous page or external site)
- Time spent on page (in seconds)
- Device type (mobile/tablet/desktop)
- User-Agent (browser, OS auto-parsed by backend)
- IP address (captured by backend)
- Country & city (you can add GeoIP lookup later)

### Optional data (if you collect it):
- Name (e.g., logged-in user)
- Email
- Phone

**To track authenticated users**, modify the tracking call in your login flow to include:

```ts
trackPageView({
  sessionId: 'existing-session-id',
  page: '/dashboard',
  name: user.name,
  email: user.email,
})
```

---

## 🔧 Configuration

### Backend CORS

The `/api/public/track` endpoint already allows **all origins** (`Access-Control-Allow-Origin: *`) so any website can call it.

If you want to restrict it to specific domains, edit `backend/server.js` line ~2245:

```js
'Access-Control-Allow-Origin': 'https://adyapanschool.com', // instead of '*'
```

### Session Duration

Sessions use `sessionStorage` by default — expires when the browser tab closes.

To track across multiple visits (returning visitors), change to `localStorage` in:
- `/frontend/lib/use-visitor-tracking.ts` line 18
- `/frontend/public/tracker.js` line 23

Replace `sessionStorage` with `localStorage`.

---

## 📈 Privacy & GDPR

- **No cookies** — uses sessionStorage only
- **No PII by default** — only tracks anonymous page views
- IP addresses are stored but not displayed in the UI
- Add a "Do Not Track" check if needed:

```js
if (navigator.doNotTrack === '1') return; // skip tracking
```

---

## 🐛 Troubleshooting

### "No visitors showing up"

1. Check browser console for errors
2. Verify backend is running: `curl http://localhost:4000/api/health`
3. Check Supabase directly:
   ```sql
   SELECT * FROM "VisitorLog" ORDER BY "createdAt" DESC LIMIT 10;
   ```

### "CORS error from adyapanschool.com"

The `/api/public/track` endpoint allows all origins. If you still see CORS errors:
1. Verify the `API_URL` in `tracker.js` is correct
2. Check browser console for the exact error
3. Ensure your backend is publicly accessible (not localhost)

### "Tracking in development but not production"

Make sure:
1. `DATABASE_URL` is set in production `.env`
2. Backend API is deployed and reachable
3. `API_URL` in `tracker.js` points to production backend (not `localhost`)

---

## 🎯 Next Steps

Want more advanced tracking?

- **Geographic location** — Add a GeoIP service (MaxMind, ipapi.co)
- **User identification** — Link sessions to logged-in users
- **Conversion tracking** — Track specific events (signups, purchases)
- **Heatmaps** — Track clicks and scrolling
- **Real-time dashboard** — WebSocket updates for live visitor count

Let me know what you need!
