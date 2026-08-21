# Delete Project - Quick User Guide

## How to Delete a Project

### Step 1: Click the Trash Icon
- Navigate to Tech Team → Projects tab
- Find the project you want to delete
- Click the **Trash icon** (🗑️) next to the Edit icon

> **Note:** Only Tech Leaders and Admins can see the delete button

---

### Step 2: Confirm Deletion (First Modal)
A confirmation dialog will appear:

```
Delete Project
──────────────────────────────────────
⚠️ Are you sure you want to permanently 
delete this project?

Project: [Project Name]

⚠️ This action cannot be undone.

[Cancel]  [Delete]
```

- Click **Cancel** to abort
- Click **Delete** to proceed

---

### Step 3: Verify by Typing Project Name (Second Modal)
A verification dialog will appear:

```
Final Verification
──────────────────────────────────────
To confirm deletion, please type the 
project name exactly in CAPITAL LETTERS:

┌─────────────────────────┐
│ ADYAPAN CRM             │  ← Expected input
└─────────────────────────┘

┌─────────────────────────┐
│ [Type here...]          │  ← Your input
└─────────────────────────┘

❌ Text does not match

[Cancel]  [Delete Project] (disabled)
```

**Requirements:**
- Type the project name EXACTLY as shown
- Use CAPITAL LETTERS only
- No extra spaces

**Example:**
- Project Name: `Adyapan CRM`
- Required Input: `ADYAPAN CRM`
- ❌ Wrong: `adyapan crm` or `Adyapan CRM` or `ADYAPANCRM`
- ✅ Correct: `ADYAPAN CRM`

---

### Step 4: Delete Project
Once you type the correct name:

```
✅ Verification successful

[Cancel]  [Delete Project] (enabled)
```

- Click **Delete Project**
- Wait for the operation to complete (button shows "Deleting...")
- Success message will appear
- Project will be removed from the UI immediately

---

## Important Notes

### ⚠️ Deletion Types

**Built-in Projects** (like Adyapan CRM, Adyapan.com):
- Soft deleted (marked as deleted)
- Can be restored manually if needed
- Project ID starts with `p-`

**Custom Projects** (created by team):
- Hard deleted (permanently removed)
- Cannot be restored
- All related data deleted:
  - Project updates
  - Project history
  - Audit logs remain

---

## Security Features

✅ **Two-step verification** - Prevents accidental deletion
✅ **Name verification** - Must type exact project name
✅ **Role-based access** - Only Tech Leaders and Admins
✅ **Audit logging** - Every deletion is recorded
✅ **Transaction safety** - All-or-nothing deletion
✅ **Loading protection** - Prevents duplicate clicks

---

## Troubleshooting

### Delete button not visible
- **Reason:** You're not a Tech Leader or Admin
- **Solution:** Contact your administrator

### "Text does not match" error
- **Reason:** Project name not typed correctly
- **Solution:** Type exactly in CAPITAL LETTERS as shown

### "Unauthorized" error
- **Reason:** Your session expired or you don't have permission
- **Solution:** Refresh and login again

### "Project not found" error
- **Reason:** Project already deleted or doesn't exist
- **Solution:** Refresh the page

### "Database error" or generic error
- **Reason:** Server issue or network problem
- **Solution:** Try again later or contact support

---

## FAQ

**Q: Can I undo a deletion?**
A: Built-in projects can be manually restored. Custom projects cannot be recovered once deleted.

**Q: Will deleting a project notify the team?**
A: Currently no automatic notifications. This can be added as an enhancement.

**Q: What happens to project data when deleted?**
A: All related project updates and history are removed. Audit logs remain for tracking purposes.

**Q: How long does deletion take?**
A: Usually instant (1-2 seconds). Complex projects may take longer.

**Q: Can I delete multiple projects at once?**
A: No, each project must be deleted individually for security.

**Q: Who can see deletion history?**
A: Tech Leaders and Admins can view audit logs in the database.

---

## Need Help?

Contact your system administrator or tech team leader if you encounter issues.
