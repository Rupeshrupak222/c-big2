/**
 * ══════════════════════════════════════════════════════════════════════════════
 * Google Forms → CRM Lead Capture Integration
 * ══════════════════════════════════════════════════════════════════════════════
 *
 * This script runs inside a Google Form. When a form is submitted, it sends
 * the lead data to your CRM webhook endpoint. Failed submissions are stored
 * in a retry queue (a hidden Google Sheet) and retried with exponential backoff.
 *
 * SETUP: See SETUP_GUIDE.md in this folder.
 *
 * Required Script Properties (set via Project Settings → Script Properties):
 *   - CRM_WEBHOOK_URL  : Your CRM webhook endpoint (e.g. https://api.example.com/api/webhooks/google-forms)
 *   - CRM_API_KEY      : The shared secret (GOOGLE_FORMS_WEBHOOK_SECRET from your CRM .env)
 *
 * Optional Script Properties:
 *   - FIELD_NAME        : Question title for the name field (default: auto-detect "name")
 *   - FIELD_PHONE       : Question title for the phone field (default: auto-detect "phone/mobile")
 *   - FIELD_EMAIL       : Question title for the email field (default: auto-detect "email")
 *   - FIELD_COURSE      : Question title for the course field (default: auto-detect "course")
 *
 * Triggers to install:
 *   1. onFormSubmit  →  Form Submit  (sends lead to CRM on each form submission)
 *   2. retryFailed   →  Time-driven  (every 5 minutes, retries failed submissions)
 * ══════════════════════════════════════════════════════════════════════════════
 */

/**
 * Quick Test Function — Click 'Run' to test sending a lead directly to CRM
 */
function testSendToCrm() {
  var webhookUrl = getScriptProperty('CRM_WEBHOOK_URL') || 'https://adyapancrm.in/api/webhooks/google-forms';
  var apiKey = getScriptProperty('CRM_API_KEY') || 'dev-only-google-forms-secret-replace-in-production';
  var testPayload = {
    apiKey: apiKey,
    source: 'google_form',
    formId: 'test_form',
    submissionId: 'test_' + Date.now(),
    submittedAt: new Date().toISOString(),
    lead: {
      name: 'Test Student (Live Verification)',
      phone: '9876543001',
      email: 'test.student@adyapan.com',
      course: 'Adyapan Certified Internship Program'
    }
  };
  var result = sendToCrm(webhookUrl, testPayload);
  Logger.log('CRM Response: ' + JSON.stringify(result));
}

/**
 * Sync all existing responses from this form to CRM.
 * Run this function from the Apps Script editor to backfill previous submissions (e.g. Test5, Poojitha Test).
 */
function syncAllExistingResponses() {
  var form = FormApp.getActiveForm();
  var responses = form.getResponses();
  var webhookUrl = getScriptProperty('CRM_WEBHOOK_URL') || 'https://adyapancrm.in/api/webhooks/google-forms';
  var apiKey = getScriptProperty('CRM_API_KEY') || 'dev-only-google-forms-secret-replace-in-production';

  Logger.log('Found ' + responses.length + ' existing responses. Starting sync...');
  var synced = 0;
  var failed = 0;

  for (var i = 0; i < responses.length; i++) {
    var payload = buildPayload(responses[i], apiKey);
    var result = sendToCrm(webhookUrl, payload);
    if (result.success) {
      synced++;
      Logger.log('Synced [' + (i + 1) + '/' + responses.length + ']: ' + (payload.lead.name || 'Student') + ' (' + payload.lead.email + ')');
    } else {
      failed++;
      Logger.log('Failed [' + (i + 1) + '/' + responses.length + ']: ' + (payload.lead.name || 'Student') + ' - ' + (result.error || 'Unknown error'));
    }
  }
  Logger.log('Sync Complete: ' + synced + ' synced, ' + failed + ' failed.');
}

// ── Configuration ──────────────────────────────────────────────────────────────

// Maximum retry attempts before a submission is marked as permanently failed
var MAX_RETRIES = 5;

// Exponential backoff intervals (in minutes): 1, 5, 15, 60, 240
var BACKOFF_MINUTES = [1, 5, 15, 60, 240];

// Name of the hidden sheet that stores the retry queue
var RETRY_SHEET_NAME = '_CRM_Retry_Queue';

// ── Main: Form Submit Handler ──────────────────────────────────────────────────

/**
 * Triggered on every Google Form submission.
 * Extracts the lead data and sends it to the CRM webhook.
 *
 * @param {object} e - Form submit event
 *   e.response   — FormResponse object
 *   e.source     — Form ID
 *   e.authMode   — authorization mode
 */
function onFormSubmit(e) {
  if (!e || !e.response) {
    console.warn('[onFormSubmit] No response object in event — skipping');
    return;
  }

  var webhookUrl = getScriptProperty('CRM_WEBHOOK_URL') || 'https://adyapancrm.in/api/webhooks/google-forms';
  var apiKey = getScriptProperty('CRM_API_KEY') || 'dev-only-google-forms-secret-replace-in-production';

  if (!webhookUrl || !apiKey) {
    console.error('[onFormSubmit] CRM_WEBHOOK_URL or CRM_API_KEY not set in Script Properties');
    queueForRetry(e.response); // Store for later retry once configured
    return;
  }

  var payload = buildPayload(e.response, apiKey);
  console.log('[onFormSubmit] Sending lead to CRM: ' + JSON.stringify(payload));

  var result = sendToCrm(webhookUrl, payload);

  if (result.success) {
    console.log('[onFormSubmit] Success: ' + result.responseBody);

    // If this was a queued retry, mark it as completed
    if (e.retryRow) {
      markRetryCompleted(e.retryRow);
    }
  } else {
    console.error('[onFormSubmit] Failed: ' + result.error);
    // Queue for retry (only if not already a retry itself)
    if (!e.retryRow) {
      queueForRetry(e.response);
    } else {
      // Already a retry — update the row with new attempt info
      updateRetryRow(e.retryRow, result);
    }
  }
}

// ── Build the webhook payload ─────────────────────────────────────────────────

/**
 * Extract form responses and build the CRM webhook payload.
 *
 * @param {FormResponse} formResponse - Google Forms response object
 * @param {string} apiKey - CRM API secret
 * @returns {object} payload for the webhook POST
 */
function buildPayload(formResponse, apiKey) {
  var responseId = formResponse.getId();
  var timestamp = formResponse.getTimestamp().toISOString();
  var formId = FormApp.getActiveForm().getId();
  var itemResponses = formResponse.getItemResponses();

  // Get field name overrides from Script Properties (if set)
  var nameField = getScriptProperty('FIELD_NAME');
  var phoneField = getScriptProperty('FIELD_PHONE');
  var emailField = getScriptProperty('FIELD_EMAIL');
  var courseField = getScriptProperty('FIELD_COURSE');
  var collegeField = getScriptProperty('FIELD_COLLEGE');
  var referralField = getScriptProperty('FIELD_REFERRAL');

  var lead = {
    name: '',
    email: '',
    phone: '',
    course: '',
    collegeName: '',
    branchDepartment: '',
    yearOfStudy: '',
    whatsappNumber: '',
    referralCode: ''
  };

  // Map form answers to CRM fields
  for (var i = 0; i < itemResponses.length; i++) {
    var item = itemResponses[i];
    var question = item.getItem().getTitle();
    var answer = item.getResponse();

    // Convert answer to string (checkbox/grid questions return arrays)
    if (Array.isArray(answer)) {
      answer = answer.join(', ');
    }
    var val = String(answer || '').trim();
    var qLower = question.toLowerCase().trim();

    // 1. College detection MUST run first so "College Name" never overwrites Student Name
    if (
      matchesField(question, collegeField, [
        'college name',
        'name of college',
        'name of your college',
        'university name',
        'name of university',
        'college',
        'university',
        'institution',
        'institute',
        'campus'
      ])
    ) {
      lead.collegeName = val;
    }
    // 2. Student Name detection (must NOT match college/university/institute/company/father/mother/parent)
    else if (
      matchesField(question, nameField, [
        'student name',
        'candidate name',
        'full name',
        'your name',
        'applicant name',
        'name of the student',
        'name of student',
        'name of candidate'
      ]) ||
      (matchesField(question, nameField, ['name']) &&
        !containsAny(qLower, ['college', 'university', 'institution', 'institute', 'campus', 'father', 'mother', 'parent', 'company', 'cr']))
    ) {
      lead.name = val;
    }
    // 3. WhatsApp detection (isolated so blank WhatsApp doesn't overwrite primary phone)
    else if (qLower.indexOf('whatsapp') !== -1) {
      if (val) {
        lead.whatsappNumber = val;
        if (!lead.phone) lead.phone = val;
      }
    }
    // 4. Phone / Mobile / Contact
    else if (matchesField(question, phoneField, ['phone', 'mobile', 'contact', 'phone number', 'mobile number', 'contact number'])) {
      if (val) {
        lead.phone = val;
      }
    }
    // 4. Email Address (supports personalEmail if both college email and personal email exist)
    else if (matchesField(question, emailField, ['email', 'email address', 'mail', 'e-mail'])) {
      if (!lead.email) {
        lead.email = val;
      } else {
        lead.personalEmail = val;
      }
    }
    // 5. Course / Domain
    else if (matchesField(question, courseField, ['course', 'domain', 'program', 'interested in', 'course interested', 'field', 'stream'])) {
      lead.course = val;
    }
    // 6. Branch / Department
    else if (matchesField(question, null, ['branch', 'department', 'specialization'])) {
      lead.branchDepartment = val;
    }
    // 7. Year of study
    else if (matchesField(question, null, ['year', 'year of study', 'passout', 'passing year'])) {
      lead.yearOfStudy = val;
    }
    // 8. Scholarship / Promo Code (isolated so student discounts never overwrite employee tracking)
    else if (containsAny(qLower, ['scholarship', 'discount', 'coupon', 'promo', '30%'])) {
      lead.scholarshipCode = val;
    }
    // 9. Counselor / Lead Gen / Employee ID (ADP Code tracking)
    else if (
      !containsAny(qLower, ['scholarship', 'discount', 'coupon', 'promo', '30%']) &&
      matchesField(question, referralField, [
        'counselor code',
        'counselor id',
        'counselor',
        'employee code',
        'employee id',
        'emp code',
        'emp id',
        'lead gen code',
        'lead gen id',
        'lead gen',
        'coordinator code',
        'coordinator id',
        'coordinator',
        'campus ambassador',
        'agent code',
        'adp code',
        'adp id',
        'adp',
        'referred by',
        'referral code',
        'referral',
        'ref code'
      ])
    ) {
      lead.referralCode = val;
    }
  }

  // Fallback: If name was not found but student entered a name-like field, prevent empty name
  if (!lead.name && lead.collegeName && !lead.phone) {
    lead.name = lead.collegeName;
  }

  var submittedByEmail = '';
  try {
    submittedByEmail = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '';
  } catch (userErr) {}

  return {
    apiKey: apiKey,
    source: 'google_form',
    formId: formId,
    submissionId: responseId,
    submittedAt: timestamp,
    submittedBy: submittedByEmail,
    lead: lead
  };
}

/**
 * Check if a question title matches a field — by explicit override or keyword.
 */
function matchesField(question, override, keywords) {
  var q = question.toLowerCase().trim();
  if (override && q === override.toLowerCase().trim()) return true;
  for (var i = 0; i < keywords.length; i++) {
    if (q.indexOf(keywords[i]) !== -1) return true;
  }
  return false;
}

/**
 * Check if a string contains any of the specified keywords.
 */
function containsAny(str, keywords) {
  var s = String(str || '').toLowerCase();
  for (var i = 0; i < keywords.length; i++) {
    if (s.indexOf(keywords[i]) !== -1) return true;
  }
  return false;
}

// ── Send to CRM ────────────────────────────────────────────────────────────────

/**
 * POST the payload to the CRM webhook endpoint.
 *
 * @param {string} url - CRM webhook URL
 * @param {object} payload - JSON payload
 * @returns {{ success: boolean, responseBody?: string, error?: string, httpStatus?: number }}
 */
function sendToCrm(url, payload) {
  try {
    var options = {
      method: 'post',
      contentType: 'application/json',
      headers: {
        'bypass-tunnel-reminder': 'true'
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true, // Don't throw on 4xx/5xx — we handle them ourselves
      followRedirects: true,
      timeout: 30000 // 30 second timeout
    };

    var response = UrlFetchApp.fetch(url, options);
    var httpStatus = response.getResponseCode();
    var responseBody = response.getContentText();

    // 200 = duplicate (OK), 201 = created (OK)
    if (httpStatus === 200 || httpStatus === 201) {
      return { success: true, httpStatus: httpStatus, responseBody: responseBody };
    }

    // 4xx errors (except 429) are permanent — don't retry
    if (httpStatus >= 400 && httpStatus < 500 && httpStatus !== 429) {
      return {
        success: false,
        httpStatus: httpStatus,
        error: 'Client error (' + httpStatus + '): ' + responseBody,
        permanent: true
      };
    }

    // 5xx and 429 are temporary — retry
    return {
      success: false,
      httpStatus: httpStatus,
      error: 'Server error (' + httpStatus + '): ' + responseBody,
      permanent: false
    };
  } catch (err) {
    // Network error, timeout, DNS failure — retry
    return {
      success: false,
      error: 'Network error: ' + err.message,
      permanent: false
    };
  }
}

// ── Retry Queue (Persistent Storage via Hidden Google Sheet) ───────────────────

/**
 * Get or create the hidden retry queue sheet.
 * Uses the linked Google Sheet (the form's response spreadsheet) as persistent storage.
 */
function getRetrySheet() {
  try {
    var form = FormApp.getActiveForm();
    if (!form) return null;

    var sheetId = null;
    try {
      sheetId = form.getDestinationId();
    } catch (destErr) {
      // Form currently has no linked response destination
      sheetId = null;
    }

    if (!sheetId) {
      console.warn('[RetryQueue] Form has no linked spreadsheet. Retries skipped until a response destination spreadsheet is linked.');
      return null;
    }

    var ss = SpreadsheetApp.openById(sheetId);
    var sheet = ss.getSheetByName(RETRY_SHEET_NAME);

    if (!sheet) {
      // Create the retry queue sheet with headers
      sheet = ss.insertSheet(RETRY_SHEET_NAME);
      sheet.appendRow([
        'submissionId',    // A: Google Forms response ID
        'formId',          // B: Google Form ID
        'payload',          // C: Full JSON payload (for retry)
        'status',           // D: PENDING | RETRYING | COMPLETED | PERMANENTLY_FAILED
        'attemptCount',    // E: Number of retry attempts
        'lastAttempt',     // F: Timestamp of last attempt
        'lastError',       // G: Error message from last attempt
        'createdAt',       // H: When this row was added
        'nextRetryAt'      // I: When to next retry (ISO timestamp)
      ]);
      sheet.hideSheet(); // Keep it hidden from users
    }

    return sheet;
  } catch (err) {
    console.warn('[RetryQueue] Could not access retry sheet: ' + err.message);
    return null;
  }
}

/**
 * Queue a form response for retry.
 * Stores the payload data persistently in the hidden sheet.
 *
 * @param {FormResponse} formResponse - The Google Forms response object
 */
function queueForRetry(formResponse) {
  var sheet = getRetrySheet();
  if (!sheet) {
    console.error('[RetryQueue] Cannot queue — no retry sheet available');
    return;
  }

  var apiKey = getScriptProperty('CRM_API_KEY');
  var payload = buildPayload(formResponse, apiKey);
  var now = new Date().toISOString();

  // Check if this submission is already queued (avoid duplicates in the queue)
  var existingRow = findRowBySubmissionId(sheet, payload.submissionId);
  if (existingRow) {
    console.log('[RetryQueue] Submission ' + payload.submissionId + ' already queued at row ' + existingRow);
    return;
  }

  sheet.appendRow([
    payload.submissionId,   // A
    payload.formId,          // B
    JSON.stringify(payload), // C
    'PENDING',               // D
    0,                        // E
    '',                       // F
    '',                       // G
    now,                     // H
    now                      // I — retry immediately
  ]);

  console.log('[RetryQueue] Queued submission ' + payload.submissionId + ' for retry');
}

/**
 * Update a retry row after a failed retry attempt.
 */
function updateRetryRow(rowNum, result) {
  var sheet = getRetrySheet();
  if (!sheet || !rowNum) return;

  var payload = JSON.parse(sheet.getRange(rowNum, 3).getValue());
  var attemptCount = Number(sheet.getRange(rowNum, 5).getValue()) + 1;
  var now = new Date();

  sheet.getRange(rowNum, 4).setValue(result.permanent ? 'PERMANENTLY_FAILED' : 'RETRYING');
  sheet.getRange(rowNum, 5).setValue(attemptCount);
  sheet.getRange(rowNum, 6).setValue(now.toISOString());
  sheet.getRange(rowNum, 7).setValue(result.error || 'Unknown error');

  if (result.permanent || attemptCount >= MAX_RETRIES) {
    sheet.getRange(rowNum, 4).setValue('PERMANENTLY_FAILED');
    sheet.getRange(rowNum, 9).setValue('');
    console.error('[RetryQueue] Row ' + rowNum + ' permanently failed after ' + attemptCount + ' attempts: ' + result.error);
  } else {
    // Calculate next retry time using exponential backoff
    var backoffIdx = Math.min(attemptCount - 1, BACKOFF_MINUTES.length - 1);
    var nextRetry = new Date(now.getTime() + BACKOFF_MINUTES[backoffIdx] * 60 * 1000);
    sheet.getRange(rowNum, 9).setValue(nextRetry.toISOString());
    console.log('[RetryQueue] Row ' + rowNum + ' will retry in ' + BACKOFF_MINUTES[backoffIdx] + ' min (attempt ' + attemptCount + '/' + MAX_RETRIES + ')');
  }
}

/**
 * Mark a retry row as completed.
 */
function markRetryCompleted(rowNum) {
  var sheet = getRetrySheet();
  if (!sheet || !rowNum) return;

  sheet.getRange(rowNum, 4).setValue('COMPLETED');
  sheet.getRange(rowNum, 6).setValue(new Date().toISOString());
  sheet.getRange(rowNum, 9).setValue('');

  console.log('[RetryQueue] Row ' + rowNum + ' completed successfully');
}

/**
 * Find a row by submission ID.
 * @returns {number|null} Row number or null if not found
 */
function findRowBySubmissionId(sheet, submissionId) {
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) { // Skip header row
    if (String(data[i][0]) === String(submissionId)) {
      return i + 1; // Sheet rows are 1-indexed
    }
  }
  return null;
}

// ── Retry Trigger (Time-Driven, every 5 minutes) ────────────────────────────────

/**
 * Retry failed submissions that are due for another attempt.
 * This function is called by a time-based trigger (set to every 5 minutes).
 *
 * It scans the retry queue for rows in PENDING or RETRYING status whose
 * nextRetryAt time has passed, and re-sends them to the CRM.
 */
function retryFailed() {
  var sheet = getRetrySheet();
  if (!sheet) return;

  var webhookUrl = getScriptProperty('CRM_WEBHOOK_URL') || 'https://adyapancrm.in/api/webhooks/google-forms';
  var apiKey = getScriptProperty('CRM_API_KEY') || 'dev-only-google-forms-secret-replace-in-production';

  if (!webhookUrl || !apiKey) {
    console.warn('[retryFailed] CRM_WEBHOOK_URL or CRM_API_KEY not configured — skipping retry cycle');
    return;
  }

  var data = sheet.getDataRange().getValues();
  var now = new Date();
  var retriedCount = 0;

  for (var i = 1; i < data.length; i++) {
    var rowNum = i + 1;
    var status = String(data[i][3]); // Column D: status
    var nextRetryStr = data[i][8];   // Column I: nextRetryAt

    if (status !== 'PENDING' && status !== 'RETRYING') continue;
    if (!nextRetryStr) continue;

    var nextRetry = new Date(nextRetryStr);
    if (nextRetry > now) continue; // Not due yet

    // Parse the stored payload
    var payloadJson = data[i][2]; // Column C: payload
    var payload;
    try {
      payload = JSON.parse(payloadJson);
    } catch (e) {
      console.error('[retryFailed] Invalid payload at row ' + rowNum + ': ' + e.message);
      sheet.getRange(rowNum, 4).setValue('PERMANENTLY_FAILED');
      sheet.getRange(rowNum, 7).setValue('Invalid payload JSON');
      continue;
    }

    // Refresh the API key in case it was rotated
    payload.apiKey = apiKey;

    console.log('[retryFailed] Retrying submission ' + payload.submissionId + ' at row ' + rowNum);
    var result = sendToCrm(webhookUrl, payload);

    if (result.success) {
      markRetryCompleted(rowNum);
      retriedCount++;
    } else {
      updateRetryRow(rowNum, result);
      retriedCount++;
    }

    // Limit to 10 retries per trigger run to avoid timeout
    if (retriedCount >= 10) break;
  }

  if (retriedCount > 0) {
    console.log('[retryFailed] Processed ' + retriedCount + ' retries');
  }
}

// ── Utility: View Failed Submissions (for admin debugging) ─────────────────────

/**
 * List all failed submissions in the retry queue.
 * Run this manually from the Apps Script editor to see what failed.
 */
function listFailedSubmissions() {
  var sheet = getRetrySheet();
  if (!sheet) {
    console.log('No retry sheet available');
    return;
  }

  var data = sheet.getDataRange().getValues();
  var failed = [];
  var pending = [];

  for (var i = 1; i < data.length; i++) {
    var row = {
      submissionId: data[i][0],
      formId: data[i][1],
      status: data[i][3],
      attempts: data[i][4],
      lastAttempt: data[i][5],
      lastError: data[i][6],
      createdAt: data[i][7],
      nextRetryAt: data[i][8]
    };

    if (row.status === 'PERMANENTLY_FAILED') {
      failed.push(row);
    } else if (row.status === 'PENDING' || row.status === 'RETRYING') {
      pending.push(row);
    }
  }

  console.log('=== Retry Queue Summary ===');
  console.log('Pending/Retrying: ' + pending.length);
  console.log('Permanently Failed: ' + failed.length);
  console.log('Completed: (not shown)');

  if (pending.length > 0) {
    console.log('\n--- Pending Retries ---');
    pending.forEach(function (r) {
      console.log('  ' + r.submissionId + ' | attempts: ' + r.attempts + ' | next: ' + r.nextRetryAt + ' | error: ' + r.lastError);
    });
  }

  if (failed.length > 0) {
    console.log('\n--- Permanently Failed ---');
    failed.forEach(function (r) {
      console.log('  ' + r.submissionId + ' | attempts: ' + r.attempts + ' | error: ' + r.lastError);
    });
  }
}

/**
 * Manually retry all permanently failed submissions.
 * Run from the Apps Script editor when you've fixed a server issue.
 */
function retryAllFailed() {
  var sheet = getRetrySheet();
  if (!sheet) return;

  var data = sheet.getDataRange().getValues();
  var resetCount = 0;

  for (var i = 1; i < data.length; i++) {
    var rowNum = i + 1;
    var status = String(data[i][3]);

    if (status === 'PERMANENTLY_FAILED') {
      sheet.getRange(rowNum, 4).setValue('PENDING');
      sheet.getRange(rowNum, 5).setValue(0);
      sheet.getRange(rowNum, 9).setValue(new Date().toISOString());
      resetCount++;
    }
  }

  console.log('[retryAllFailed] Reset ' + resetCount + ' permanently failed submissions to PENDING');
}

// ── Utility: Script Properties helper ──────────────────────────────────────────

/**
 * Get a Script Property value.
 * @param {string} key - Property name
 * @returns {string|null}
 */
function getScriptProperty(key) {
  var props = PropertiesService.getScriptProperties();
  var value = props.getProperty(key);
  return value || null;
}

/**
 * Set a Script Property.
 * @param {string} key - Property name
 * @param {string} value - Property value
 */
function setScriptProperty(key, value) {
  PropertiesService.getScriptProperties().setProperty(key, value);
}

// ── One-time setup helper ──────────────────────────────────────────────────────

/**
 * Run this once to configure the script.
 * Sets the CRM webhook URL and API key in Script Properties.
 *
 * Usage: Edit the values below, then run this function from the editor.
 */
/**
 * Automatically installs the form submission trigger so responses send automatically.
 */
function installTriggers() {
  var form = FormApp.getActiveForm();
  var triggers = ScriptApp.getUserTriggers(form);
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'onFormSubmit') {
      console.log('✅ Form submit trigger is already active.');
      return;
    }
  }
  ScriptApp.newTrigger('onFormSubmit')
    .forForm(form)
    .onFormSubmit()
    .create();
  console.log('✅ Form submit trigger created! Every new submission will now automatically send to CRM.');
}

/**
 * Run this once to configure the script and activate automatic submissions.
 */
function setup() {
  // Live production webhook:
  setScriptProperty('CRM_WEBHOOK_URL', 'https://adyapancrm.in/api/webhooks/google-forms');
  setScriptProperty('CRM_API_KEY', 'dev-only-google-forms-secret-replace-in-production');

  // Automatically activate the live submit trigger
  installTriggers();

  console.log('Setup complete! Live trigger active.');
}
