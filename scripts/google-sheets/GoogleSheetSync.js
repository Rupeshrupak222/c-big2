/**
 * ═════════════════════════════════════════════════════════════════════════════
 * ADYAPAN CRM — GOOGLE SHEETS DIRECT LEAD SYNC (FOR ALL EMPLOYEES)
 * ═════════════════════════════════════════════════════════════════════════════
 *
 * This script allows ANY Adyapan employee with their company email (@adyapan.com)
 * to sync leads directly from their personal or team Google Sheet into the CRM.
 *
 * FEATURES:
 *   1. Custom Top Menu: [ 🚀 Adyapan CRM ] -> "Sync New Leads to CRM"
 *   2. Automatic Employee Attribution: Detects the logged-in employee's email
 *      and auto-assigns the synced leads directly to that employee in the CRM!
 *   3. Intelligent Header Detection: Automatically finds Name, Phone, Email, Course.
 *   4. CRM Status Tracking: Adds a "CRM Status" column (SYNCED / DUPLICATE / ERROR).
 *   5. Duplicate Prevention: Never sends the same row twice.
 *
 * SETUP INSTRUCTIONS FOR EMPLOYEES (1 MINUTE):
 *   1. Open your Google Sheet where you maintain leads.
 *   2. Click "Extensions" -> "Apps Script" in the top menu.
 *   3. Replace all existing text with this script.
 *   4. Click Save (Ctrl+S / Cmd+S) and refresh your Google Sheet.
 *   5. A new menu "🚀 Adyapan CRM" will appear at the top!
 * ═════════════════════════════════════════════════════════════════════════════
 */

// ── CONFIGURATION ─────────────────────────────────────────────────────────────
var CONFIG = {
  // Production CRM webhook URL (or your staging/tunnel URL)
  CRM_WEBHOOK_URL: 'https://api.adyapan.com/api/webhooks/google-forms',

  // Shared CRM secret key
  CRM_API_KEY: 'dev-only-google-forms-secret-replace-in-production',

  // Name of the status column that the script will create and update
  STATUS_COLUMN_NAME: 'CRM Status',
};

/**
 * Creates custom menu when employee opens the Google Sheet.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Adyapan CRM')
    .addItem('Sync New Leads to CRM', 'syncLeadsToCRM')
    .addSeparator()
    .addItem('Test CRM Connection', 'testConnection')
    .addItem('Enable Auto-Sync (Every Hour)', 'installHourlyTrigger')
    .addToUi();
}

/**
 * Main Sync Function: Reads all unsynced rows and sends them to the CRM.
 */
function syncLeadsToCRM() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  var data = sheet.getDataRange().getValues();

  if (data.length < 2) {
    showAlert('No Leads Found', 'Your sheet needs at least 1 row of lead data below the header.');
    return;
  }

  // Detect current employee email
  var employeeEmail = '';
  try {
    employeeEmail = Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail() || '';
  } catch (e) {}

  var headers = data[0];
  var colMap = detectColumnIndexes(headers);

  if (colMap.phone === -1) {
    showAlert(
      'Missing Phone Column',
      'Could not find a phone number column. Please make sure your header includes "Phone", "Mobile", or "Contact".'
    );
    return;
  }

  // Ensure "CRM Status" column exists in header row
  var statusColIndex = headers.indexOf(CONFIG.STATUS_COLUMN_NAME);
  if (statusColIndex === -1) {
    statusColIndex = headers.length;
    sheet.getRange(1, statusColIndex + 1).setValue(CONFIG.STATUS_COLUMN_NAME).setFontWeight('bold');
  }

  var sheetId = SpreadsheetApp.getActiveSpreadsheet().getId();
  var syncedCount = 0;
  var duplicateCount = 0;
  var errorCount = 0;

  // Process each row (skipping header row 0)
  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    var currentStatus = String(row[statusColIndex] || '').trim();

    // Skip rows that are already successfully synced
    if (currentStatus === 'SYNCED' || currentStatus.indexOf('SYNCED') === 0) {
      continue;
    }

    var name = colMap.name !== -1 ? String(row[colMap.name] || '').trim() : 'Unknown';
    var phone = String(row[colMap.phone] || '').trim();
    var email = colMap.email !== -1 ? String(row[colMap.email] || '').trim() : '';
    var course = colMap.course !== -1 ? String(row[colMap.course] || '').trim() : '';
    var counselor = colMap.counselor !== -1 ? String(row[colMap.counselor] || '').trim() : '';

    // If a Counselor column is present, use that; otherwise fall back to logged-in user email
    var rowCounselor = counselor || employeeEmail || '';

    // Skip completely empty rows
    if (!phone && !name && !email) continue;

    if (!phone) {
      sheet.getRange(r + 1, statusColIndex + 1).setValue('FAILED: Missing phone').setFontColor('#dc2626');
      errorCount++;
      continue;
    }

    var payload = {
      apiKey: CONFIG.CRM_API_KEY,
      source: 'google_sheet',
      formId: sheetId,
      submissionId: sheetId + '_row_' + (r + 1),
      submittedAt: new Date().toISOString(),
      submittedBy: rowCounselor,
      lead: {
        name: name || 'Unknown',
        phone: phone,
        email: email || null,
        course: course || null,
      },
    };

    var result = postToCRM(payload);
    var statusCell = sheet.getRange(r + 1, statusColIndex + 1);

    if (result.success) {
      if (result.duplicate) {
        statusCell.setValue('DUPLICATE').setFontColor('#d97706');
        duplicateCount++;
      } else {
        statusCell.setValue('SYNCED').setFontColor('#16a34a');
        syncedCount++;
      }
    } else {
      statusCell.setValue('FAILED: ' + result.message).setFontColor('#dc2626');
      errorCount++;
    }
  }

  var msg = 'Sync Complete!\n\n' +
    '✅ Synced to CRM: ' + syncedCount + '\n' +
    '⚠️ Duplicates (already in CRM): ' + duplicateCount + '\n' +
    (errorCount > 0 ? ('❌ Errors: ' + errorCount + '\n') : '') +
    (employeeEmail ? ('\nCredited to: ' + employeeEmail) : '');

  showAlert('Adyapan CRM Sync Finished', msg);
}

/**
 * Sends one lead payload to the CRM backend webhook.
 */
function postToCRM(payload) {
  var options = {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true,
  };

  try {
    var response = UrlFetchApp.fetch(CONFIG.CRM_WEBHOOK_URL, options);
    var code = response.getResponseCode();
    var text = response.getContentText();
    var json = {};
    try { json = JSON.parse(text); } catch (e) {}

    if (code === 201 || (code === 200 && json.success)) {
      return { success: true, duplicate: Boolean(json.duplicate), message: json.message };
    }

    return { success: false, message: json.message || ('HTTP ' + code) };
  } catch (err) {
    return { success: false, message: err.message };
  }
}

/**
 * Automatically maps spreadsheet column headers to standard fields.
 */
function detectColumnIndexes(headers) {
  var map = { name: -1, phone: -1, email: -1, course: -1, counselor: -1 };

  for (var i = 0; i < headers.length; i++) {
    var h = String(headers[i] || '').toLowerCase().trim();

    if (map.name === -1 && matchesKeyword(h, ['name', 'full name', 'student name', 'candidate name', 'student'])) {
      map.name = i;
    } else if (map.phone === -1 && matchesKeyword(h, ['phone', 'mobile', 'contact', 'whatsapp', 'mobile number', 'phone number'])) {
      map.phone = i;
    } else if (map.email === -1 && matchesKeyword(h, ['email', 'email address', 'mail', 'e-mail'])) {
      map.email = i;
    } else if (map.course === -1 && matchesKeyword(h, ['course', 'domain', 'program', 'interested course', 'session'])) {
      map.course = i;
    } else if (map.counselor === -1 && matchesKeyword(h, ['counselor', 'executive', 'employee', 'assigned to', 'agent', 'counsellor', 'caller', 'rep', 'submitted by'])) {
      map.counselor = i;
    }
  }

  return map;
}

function matchesKeyword(header, list) {
  for (var k = 0; k < list.length; k++) {
    if (header === list[k] || header.indexOf(list[k]) !== -1) return true;
  }
  return false;
}

/**
 * Test function to verify connection from Google Sheets to CRM.
 */
function testConnection() {
  var email = Session.getActiveUser().getEmail() || 'employee@adyapan.com';
  var testPayload = {
    apiKey: CONFIG.CRM_API_KEY,
    source: 'google_sheet',
    formId: 'test_sheet_connection',
    submissionId: 'test_conn_' + Date.now(),
    submittedAt: new Date().toISOString(),
    submittedBy: email,
    lead: {
      name: 'Diagnostic Connection Test',
      phone: '9999911111',
      email: 'test@adyapancrm.in',
      course: 'Full Stack Web Development',
    },
  };

  var res = postToCRM(testPayload);
  if (res.success) {
    showAlert('Success', '✅ CRM Connection is working perfectly!\nLogged-in user: ' + email);
  } else {
    showAlert('Connection Error', '❌ Failed to reach CRM:\n' + res.message);
  }
}

/**
 * Optional: Installs an automatic hourly trigger to sync leads in the background.
 */
function installHourlyTrigger() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'syncLeadsToCRM') {
      showAlert('Already Active', 'The hourly automatic sync trigger is already installed on this sheet.');
      return;
    }
  }

  ScriptApp.newTrigger('syncLeadsToCRM')
    .timeBased()
    .everyHours(1)
    .create();

  showAlert('Auto-Sync Enabled', '✅ Automatic hourly sync has been enabled. New rows will sync to the CRM every hour!');
}

function showAlert(title, message) {
  try {
    SpreadsheetApp.getUi().alert(title, message, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    console.log(title + ': ' + message);
  }
}
