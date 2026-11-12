/**
 * ═════════════════════════════════════════════════════════════════════════════
 * ADYAPAN CRM — GOOGLE FORMS DIRECT LEAD CAPTURE SCRIPT
 * ═════════════════════════════════════════════════════════════════════════════
 *
 * This Google Apps Script binds to your Google Form (or connected Google Sheet)
 * and automatically sends every new submission directly to Adyapan CRM via webhook.
 *
 * Leads arrive immediately in the CRM with:
 *   - source: "google_form"
 *   - status: "NEW"
 *   - assignedTo: null (visible immediately to Managers for team assignment)
 *
 * FEATURES:
 *   1. Automatic field detection (Name, Phone/Mobile, Email, Course)
 *   2. Idempotency (sends Google response ID to prevent duplicates)
 *   3. Secret API key authentication (constant-time verification on server)
 *   4. Exponential backoff retry for transient network glitches
 *   5. Execution logs recorded in Google Apps Script console
 *
 * SETUP INSTRUCTIONS:
 *   1. Open your Google Form (or responses Google Sheet).
 *   2. Click the three dots (⋮) in the top-right -> "Script editor" (Extensions -> Apps Script).
 *   3. Replace all existing code with this script.
 *   4. Set your CRM URL and Secret Key in CONFIG below (or in Script Properties).
 *   5. Save the project (Ctrl+S / Cmd+S).
 *   6. Click the Triggers icon (alarm clock on the left sidebar) -> "+ Add Trigger":
 *        - Choose which function to run: onFormSubmit
 *        - Select event source: From form (or From spreadsheet)
 *        - Select event type: On form submit
 *        - Failure notification settings: Notify me daily (or immediately)
 *   7. Click Save and authorize the requested permissions.
 *   8. (Optional) Run `testCrmConnection()` from the editor to verify connectivity!
 * ═════════════════════════════════════════════════════════════════════════════
 */

// ── CONFIGURATION ─────────────────────────────────────────────────────────────
var CONFIG = {
  // Production or Development CRM webhook URL
  CRM_WEBHOOK_URL: 'https://api.adyapancrm.in/api/webhooks/google-forms',

  // Must match GOOGLE_FORMS_WEBHOOK_SECRET in CRM backend .env
  CRM_API_KEY: 'dev-only-google-forms-secret-replace-in-production',

  // Max retries on transient network errors (HTTP 5xx or connection timeout)
  MAX_RETRIES: 3,

  // Initial backoff delay in milliseconds
  INITIAL_BACKOFF_MS: 1000,
};

/**
 * Main Trigger Handler: Called automatically whenever a user submits the form.
 *
 * @param {Object} e - The form submit event object
 */
function onFormSubmit(e) {
  try {
    var payload = buildLeadPayload(e);
    if (!payload) {
      console.warn('[CRM Sync] No payload generated from form submission event.');
      return;
    }

    console.log('[CRM Sync] Sending lead to CRM:', payload.lead.name, payload.lead.phone);
    var response = postLeadWithRetry(payload);
    console.log('[CRM Sync] CRM Response:', response);
  } catch (err) {
    console.error('[CRM Sync] Critical error in onFormSubmit:', err.message, err.stack);
  }
}

/**
 * Parses form response fields into the normalized CRM webhook payload structure.
 * Works whether the script is bound to a Google Form OR a Google Sheet.
 */
function buildLeadPayload(e) {
  var formId = 'google_form_default';
  var submissionId = Utilities.getUuid();
  var submittedAt = new Date().toISOString();
  var fields = {};

  // Case A: Event from Google Form trigger (e.response is a FormResponse)
  if (e && e.response && typeof e.response.getItemResponses === 'function') {
    var form = FormApp.getActiveForm();
    if (form) formId = form.getId();

    submissionId = e.response.getId();
    submittedAt = e.response.getTimestamp().toISOString();

    var itemResponses = e.response.getItemResponses();
    for (var i = 0; i < itemResponses.length; i++) {
      var title = itemResponses[i].getItem().getTitle();
      var answer = itemResponses[i].getResponse();
      fields[cleanKey(title)] = Array.isArray(answer) ? answer.join(', ') : String(answer);
    }
  }
  // Case B: Event from Google Sheet linked to the Form (e.namedValues exists)
  else if (e && e.namedValues) {
    var sheet = SpreadsheetApp.getActiveSpreadsheet();
    if (sheet) formId = sheet.getId();

    submittedAt = (e.namedValues['Timestamp'] && e.namedValues['Timestamp'][0])
      ? new Date(e.namedValues['Timestamp'][0]).toISOString()
      : new Date().toISOString();

    submissionId = formId + '_' + new Date(submittedAt).getTime();

    for (var key in e.namedValues) {
      var val = e.namedValues[key];
      fields[cleanKey(key)] = Array.isArray(val) ? val.join(', ') : String(val);
    }
  }
  // Fallback: Manually inspect active form if available
  else if (typeof FormApp !== 'undefined' && FormApp.getActiveForm()) {
    var activeForm = FormApp.getActiveForm();
    formId = activeForm.getId();
    var responses = activeForm.getResponses();
    if (responses.length > 0) {
      var latest = responses[responses.length - 1];
      submissionId = latest.getId();
      submittedAt = latest.getTimestamp().toISOString();
      var items = latest.getItemResponses();
      for (var j = 0; j < items.length; j++) {
        fields[cleanKey(items[j].getItem().getTitle())] = items[j].getResponse();
      }
    }
  }

  // Extract core lead attributes with fuzzy match on question names
  var name = findFieldValue(fields, ['name', 'full name', 'student name', 'candidate name']) || 'Unknown';
  var phone = findFieldValue(fields, ['phone', 'mobile', 'contact', 'whatsapp', 'phone number', 'mobile number']) || '';
  var email = findFieldValue(fields, ['email', 'email address', 'mail']) || null;
  var course = findFieldValue(fields, ['course', 'domain', 'program', 'interested course', 'session type']) || null;

  var submittedByEmail = '';
  try {
    submittedByEmail = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '';
  } catch (userErr) {}

  return {
    apiKey: getEffectiveApiKey(),
    source: 'google_form',
    formId: formId,
    submissionId: submissionId,
    submittedAt: submittedAt,
    submittedBy: submittedByEmail,
    lead: {
      name: name,
      phone: phone,
      email: email,
      course: course,
    },
  };
}

/**
 * Sends the payload to CRM webhook endpoint with exponential backoff retry.
 */
function postLeadWithRetry(payload) {
  var url = getEffectiveWebhookUrl();
  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  var retries = 0;
  var backoff = CONFIG.INITIAL_BACKOFF_MS;

  while (retries <= CONFIG.MAX_RETRIES) {
    try {
      var res = UrlFetchApp.fetch(url, options);
      var code = res.getResponseCode();
      var text = res.getContentText();

      // Success or Client Handled (200 OK / 201 Created / 400 Validation / 409 Duplicate)
      if (code >= 200 && code < 500) {
        return { statusCode: code, body: text };
      }

      console.warn('[CRM Sync] Server responded with code ' + code + '. Retrying in ' + backoff + 'ms...');
    } catch (netErr) {
      console.warn('[CRM Sync] Network error: ' + netErr.message + '. Retrying in ' + backoff + 'ms...');
    }

    retries++;
    if (retries <= CONFIG.MAX_RETRIES) {
      Utilities.sleep(backoff);
      backoff *= 2;
    }
  }

  throw new Error('Failed to deliver lead to CRM after ' + CONFIG.MAX_RETRIES + ' retries.');
}

// ── Helper Utilities ──────────────────────────────────────────────────────────

function cleanKey(str) {
  return String(str || '').toLowerCase().trim();
}

function findFieldValue(fields, patterns) {
  for (var k in fields) {
    for (var i = 0; i < patterns.length; i++) {
      if (k === patterns[i] || k.indexOf(patterns[i]) !== -1) {
        return fields[k];
      }
    }
  }
  return null;
}

function getEffectiveWebhookUrl() {
  var prop = PropertiesService.getScriptProperties().getProperty('CRM_WEBHOOK_URL');
  return prop || CONFIG.CRM_WEBHOOK_URL;
}

function getEffectiveApiKey() {
  var prop = PropertiesService.getScriptProperties().getProperty('CRM_API_KEY');
  return prop || CONFIG.CRM_API_KEY;
}

/**
 * Diagnostic test function: Run this manually inside the Apps Script editor
 * to verify that your webhook URL and API secret communicate with the CRM.
 */
function testCrmConnection() {
  var testPayload = {
    apiKey: getEffectiveApiKey(),
    source: 'google_form',
    formId: 'test_form_diagnostics',
    submissionId: 'test_sub_' + new Date().getTime(),
    submittedAt: new Date().toISOString(),
    lead: {
      name: 'Diagnostic Test Lead',
      phone: '9999988888',
      email: 'testlead@adyapancrm.in',
      course: 'Full Stack Web Development',
    },
  };

  console.log('[Test Connection] Sending test payload to:', getEffectiveWebhookUrl());
  var res = postLeadWithRetry(testPayload);
  console.log('[Test Connection] Result status:', res.statusCode);
  console.log('[Test Connection] Result body:', res.body);
}

