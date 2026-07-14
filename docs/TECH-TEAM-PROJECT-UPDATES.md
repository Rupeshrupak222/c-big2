# Tech Team Project Update System

## Overview

The tech team dashboard has a project tracking system where the team leader can update project progress and status. This document explains how it works.

## System Architecture

### 1. Project Sources

Projects displayed on the dashboard come from two sources:

#### A. Hardcoded Default Projects
- Defined in `frontend/app/tech-team/page.tsx` in the `PROJECTS` array
- These are the baseline projects that always appear
- Currently includes:
  - Adyapan App (Android)
  - Adyapan School App (Android)
  - Adyapan School App (iOS)

#### B. Custom Projects
- Created dynamically by team leader using "Add Project" button
- Stored in `tech_projects` database table
- Synced across all users via backend API

### 2. How Updates Work

When a tech leader updates a project:

#### Step 1: Frontend (User Action)
```typescript
// Location: frontend/app/tech-team/page.tsx → saveProjectEdit()
- User clicks edit icon on project card
- Updates progress slider and/or status dropdown
- Clicks save
```

#### Step 2: Backend (Database Update)
```javascript
// Location: backend/routes/message-routes.js → POST /api/messages/save-project-edit

1. Insert update entry into tech_work_updates table:
   - Contains: [PROJECT UPDATE] message with progress and note
   - Used for: Activity feed and history tracking

2. Upsert project into tech_projects table:
   - INSERT if project doesn't exist (built-in projects)
   - UPDATE if project already exists (custom projects)
   - SQL: INSERT ... ON CONFLICT DO UPDATE
```

#### Step 3: Frontend (Display Updates)
```typescript
// Location: frontend/app/tech-team/page.tsx → fetchProjectOverrides()

1. Fetch all [PROJECT UPDATE] entries from backend
2. Match by project name with hardcoded PROJECTS array
3. Create overrides object: { projectId: { progress, status } }
4. Apply overrides to displayed projects
```

### 3. Project Merging Logic

```typescript
// Merge hardcoded + custom projects with overrides
mergedProjects = [...PROJECTS, ...customProjects]
  .map(project => {
    const override = projectOverrides[project.id]
    return override 
      ? { ...project, progress: override.progress, status: override.status }
      : project  // Use default values if no override
  })
```

## Database Tables

### tech_projects
Stores permanent project data:
```sql
- id: text (primary key)
- name: text (unique)
- description: text
- status: text (live, in-progress, planning, completed)
- progress: integer (0-100)
- tech: jsonb (array of technologies)
- url: text (optional project URL)
- created_at: timestamp
```

### tech_work_updates
Stores all project updates and team member work logs:
```sql
- id: serial (primary key)
- email: text (who made the update)
- name: text (person's name)
- update_text: text (the update message)
- project: text (project name)
- status: text (project status)
- work_date: date
- progress: integer (project progress percentage)
- submitted_for_review: boolean
- replies: jsonb (array of comments)
- created_at: timestamp
```

## Key Files

### Frontend
- `frontend/app/tech-team/page.tsx` - Main dashboard component
  - Line 127-131: `PROJECTS` array (hardcoded projects)
  - Line 282-301: `mergedProjects` logic
  - Line 395-422: `fetchProjectOverrides()` function
  - Line 1025-1082: `saveProjectEdit()` function

### Backend
- `backend/routes/message-routes.js`
  - Line 293-349: POST `/api/messages/save-project-edit` endpoint
  - Line 271-290: GET `/api/messages/project-overrides` endpoint
  - Line 363-395: POST `/api/messages/custom-projects` endpoint (add new projects)

## How to Add/Remove Projects

### Remove a Hardcoded Project
1. Remove from `PROJECTS` array in `frontend/app/tech-team/page.tsx`
2. Remove from `PROJECT_ICONS` mapping (if exists)
3. Optionally run cleanup script: `node backend/scripts/remove-specific-projects.js`

### Add a New Hardcoded Project
```typescript
// In frontend/app/tech-team/page.tsx
const PROJECTS: Project[] = [
  // ... existing projects
  { 
    id: 'p-8',  // Unique ID
    name: 'New Project Name',
    description: 'Project description',
    status: 'in-progress',  // live | in-progress | planning
    tech: ['Tech1', 'Tech2'],
    progress: 0,  // 0-100
    url: 'https://example.com'  // optional
  },
]

// Add icon mapping (optional)
const PROJECT_ICONS: Record<string, React.ElementType> = {
  'New Project Name': IconComponent,
}
```

### Add Custom Project (Runtime)
- Team leader clicks "Add Project" button in UI
- Fills in project details
- Project is saved to database and synced to all users

## Troubleshooting

### Project not updating when team leader changes progress
1. Check browser console for API errors
2. Verify backend is running and accessible
3. Check that UPSERT logic is working (should see INSERT/UPDATE in logs)
4. Verify `fetchProjectOverrides()` is being called after save

### Duplicate projects appearing
1. Run cleanup script: `node backend/scripts/cleanup-all-duplicates.js`
2. Check that project names match exactly (case-insensitive comparison)
3. Verify UPSERT query has `ON CONFLICT (name) DO UPDATE`

### Progress shows default value instead of updated value
1. Check if project exists in `tech_projects` table
2. Verify project name matches exactly between frontend and database
3. Check browser localStorage for stale `tech_project_overrides`
4. Click refresh button in UI to re-fetch overrides

## Recent Fixes

### 2026-07-14: Fixed duplicate project creation issue
**Problem:** When team leader updated a project, system created new project instead of updating existing one.

**Root Cause:** Code used simple `UPDATE` query that only worked if project existed in database. Built-in projects weren't in database, so UPDATE did nothing.

**Solution:** Changed to UPSERT pattern:
```javascript
// backend/routes/message-routes.js
INSERT INTO public.tech_projects (id, name, progress, status)
VALUES (${projectId}, ${projectName}, ${newProgress}, ${status})
ON CONFLICT (name) DO UPDATE 
SET progress = EXCLUDED.progress, status = EXCLUDED.status
```

This ensures:
- If project exists → Update it
- If project doesn't exist → Create it
- No more duplicates!
