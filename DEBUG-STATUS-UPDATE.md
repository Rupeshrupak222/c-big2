# Debug: Project Status Update Not Showing

## Steps to Debug

### 1. Open Browser Console
- Press **F12** to open DevTools
- Go to **Console** tab

### 2. Update a Project Status
1. Go to Tech Team page
2. Click Edit (pencil) on any project
3. Change status to "Live"
4. Click Save

### 3. Check Console Logs

You should see these logs:

```
📊 Project Overrides Response: { success: true, data: [...] }
✅ Override for Adyapan CRM: status=live, progress=100
📋 Final Overrides: { p-1: { progress: 100, status: 'live' } }
🔄 Applying override to Adyapan CRM: in-progress → live
📦 Merged Projects: [{ name: 'Adyapan CRM', status: 'live', progress: 100 }, ...]
```

### 4. Check What You See

#### ✅ If you see these logs:
- Overrides are being fetched ✅
- Status is being saved correctly ✅
- **Problem is in UI rendering**

#### ❌ If logs show wrong status:
- Check backend database
- Run this SQL:
```sql
SELECT project, progress, status, created_at
FROM tech_work_updates
WHERE update_text LIKE '[PROJECT UPDATE]%'
ORDER BY created_at DESC
LIMIT 10;
```

#### ❌ If no logs appear:
- Backend might not be running
- API call failed
- Check Network tab in DevTools

---

## Quick Fixes

### Fix 1: Clear Browser Cache
1. Press **Ctrl + Shift + Delete**
2. Select "Cached images and files"
3. Click "Clear data"
4. Refresh page (F5)

### Fix 2: Clear localStorage
1. Open DevTools (F12)
2. Go to **Application** tab
3. Click **Local Storage** → `localhost:3000`
4. Right-click → **Clear**
5. Refresh page

### Fix 3: Hard Refresh
- Press **Ctrl + Shift + R** (Windows)
- Or **Cmd + Shift + R** (Mac)

### Fix 4: Restart Backend
```bash
cd backend
# Stop server (Ctrl+C)
npm start
```

---

## Expected Console Output

### When Saving:
```
Saving project: Adyapan CRM
Status: live
Progress: 100
```

### When Loading:
```
📊 Project Overrides Response: {
  success: true,
  data: [
    { project: 'Adyapan CRM', progress: 100, status: 'live' }
  ]
}

✅ Override for Adyapan CRM: status=live, progress=100

📋 Final Overrides: {
  "p-1": { progress: 100, status: "live" }
}

🔄 Applying override to Adyapan CRM: in-progress → live

📦 Merged Projects: [
  { name: "Adyapan CRM", status: "live", progress: 100 }
]
```

---

## Check Database Directly

Run this SQL query:

```sql
-- Check latest updates
SELECT 
  project, 
  status, 
  progress, 
  email,
  created_at,
  update_text
FROM tech_work_updates
WHERE update_text LIKE '[PROJECT UPDATE]%'
ORDER BY created_at DESC
LIMIT 10;
```

Expected result:
```
| project      | status | progress | email                     | created_at          |
|--------------|--------|----------|---------------------------|---------------------|
| Adyapan CRM  | live   | 100      | rupesh@adyapan.com        | 2026-07-14 15:30:00 |
```

---

## If Still Not Working

### Check Network Request
1. Open DevTools → **Network** tab
2. Update a project
3. Look for request to `/messages/save-project-edit`
4. Check:
   - **Request Payload**: Should have `status: "live"`
   - **Response**: Should be `{ success: true }`

### Check If Override is Applied
Add this temporary code in console:

```javascript
// Check what's in localStorage
console.log('Overrides:', JSON.parse(localStorage.getItem('tech_project_overrides')))

// Check all projects
console.log('All projects:', window.mergedProjects)
```

---

## Common Issues

### Issue 1: Status shows as "in-progress" even though you selected "live"
**Cause**: Backend not using status from request
**Fix**: ✅ Already fixed in latest code

### Issue 2: Old status still showing
**Cause**: localStorage cache
**Fix**: Clear localStorage (see Fix 2 above)

### Issue 3: Status updates but doesn't show immediately
**Cause**: UI not refreshing
**Fix**: Add manual refresh or reload page

### Issue 4: Only shows status for one user
**Cause**: Backend filtering by hardcoded email
**Fix**: ✅ Already fixed - removed email filter

---

## Test Checklist

- [ ] Backend server is running
- [ ] Browser console shows logs
- [ ] No errors in console
- [ ] Network request succeeds (200 OK)
- [ ] Database has correct status
- [ ] localStorage has correct overrides
- [ ] mergedProjects has correct status
- [ ] UI displays correct badge

---

## Contact

If still not working after all these steps, provide:
1. Screenshot of console logs
2. Screenshot of Network tab request/response
3. Database query results
4. Browser and version
