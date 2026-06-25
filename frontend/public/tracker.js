/**
 * Adyapan Visitor Tracker v2
 * ─────────────────────────────────────────────────────────────────
 * Tracks visitors on adyapan.com, adyapanschool.com, or any site.
 *
 * Add ONE line to the <head> of your website:
 *   <script src="https://api.adyapan.com/tracker.js" async></script>
 *
 * What it captures automatically (no user action needed):
 *   ✓ Every page visited + time spent
 *   ✓ Device type (mobile/tablet/desktop)
 *   ✓ Browser & OS (from User-Agent)
 *   ✓ Country & City (via free IP geolocation)
 *   ✓ IP Address (captured server-side)
 *   ✓ Referrer (where they came from)
 *   ✓ Source website (adyapan.com / adyapanschool.com)
 *   ✓ SPA navigation (React/Next.js single page apps)
 *
 * What it captures when users fill forms:
 *   ✓ Name, Email, Phone — auto-detected from any form on the page
 *   ✓ Linked to the same session so you see full journey in CRM
 * ─────────────────────────────────────────────────────────────────
 */
;(function () {
  'use strict'

  var API_URL = 'https://adyapan.onrender.com/api/public/track'
  var GEO_API  = 'https://ipapi.co/json/'
  var SESSION_KEY  = 'adyapan_vsid'
  var GEO_KEY      = 'adyapan_vgeo'
  var IDENTITY_KEY = 'adyapan_vid'

  // ── Session ID (per browser tab) ───────────────────────────────
  function getSessionId() {
    try {
      var sid = sessionStorage.getItem(SESSION_KEY)
      if (!sid) {
        sid = 'v2_' + Date.now() + '_' + Math.random().toString(36).slice(2, 10)
        sessionStorage.setItem(SESSION_KEY, sid)
      }
      return sid
    } catch (e) {
      return 'v2_' + Date.now() + '_fallback'
    }
  }

  // ── Persistent identity (across sessions, for returning visitors) ─
  function getIdentity() {
    try {
      var raw = localStorage.getItem(IDENTITY_KEY)
      return raw ? JSON.parse(raw) : {}
    } catch (e) { return {} }
  }

  function saveIdentity(data) {
    try {
      var current = getIdentity()
      var merged = {}
      for (var k in current) merged[k] = current[k]
      for (var k in data) if (data[k]) merged[k] = data[k]
      localStorage.setItem(IDENTITY_KEY, JSON.stringify(merged))
    } catch (e) {}
  }

  // ── Geolocation via IP (cached for 24h) ───────────────────────
  var geoCache = null

  function getGeo(callback) {
    // Return cached geo immediately if available
    if (geoCache) { callback(geoCache); return }
    try {
      var cached = sessionStorage.getItem(GEO_KEY)
      if (cached) { geoCache = JSON.parse(cached); callback(geoCache); return }
    } catch (e) {}

    // Fetch from free IP geolocation API
    fetch(GEO_API)
      .then(function (r) { return r.json() })
      .then(function (data) {
        var geo = {
          country: data.country_name || null,
          city: data.city || null,
          region: data.region || null,
          timezone: data.timezone || null,
          ipAddress: data.ip || null,
        }
        geoCache = geo
        try { sessionStorage.setItem(GEO_KEY, JSON.stringify(geo)) } catch (e) {}
        callback(geo)
      })
      .catch(function () { callback({}) })
  }

  // ── Device detection ──────────────────────────────────────────
  function getDeviceType() {
    var ua = navigator.userAgent
    if (/Mobi|Android|iPhone|iPod/i.test(ua)) return 'mobile'
    if (/iPad|Tablet/i.test(ua)) return 'tablet'
    return 'desktop'
  }

  // ── Screen info ───────────────────────────────────────────────
  function getScreenInfo() {
    return {
      screenWidth: window.screen ? window.screen.width : null,
      screenHeight: window.screen ? window.screen.height : null,
      language: navigator.language || null,
    }
  }

  // ── Send tracking event ───────────────────────────────────────
  function sendTrack(payload) {
    var data = JSON.stringify(payload)
    try {
      // sendBeacon is fire-and-forget — perfect for exit events
      if (navigator.sendBeacon) {
        navigator.sendBeacon(API_URL, new Blob([data], { type: 'application/json' }))
      } else {
        fetch(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: data,
          keepalive: true,
        }).catch(function () {})
      }
    } catch (e) { /* never break the site */ }
  }

  // ── Full track with geo ───────────────────────────────────────
  function track(page, referrer, duration, extra) {
    var identity = getIdentity()
    var screen = getScreenInfo()
    var basePayload = {
      sessionId: getSessionId(),
      page: page || window.location.pathname + window.location.search,
      referrer: referrer || document.referrer || '',
      duration: duration || 0,
      deviceType: getDeviceType(),
      sourceWebsite: window.location.hostname.replace(/^www\./, ''),
      // Identity fields from stored data or form captures
      name: (extra && extra.name) || identity.name || null,
      email: (extra && extra.email) || identity.email || null,
      phone: (extra && extra.phone) || identity.phone || null,
      // Screen
      screenWidth: screen.screenWidth,
      screenHeight: screen.screenHeight,
      language: screen.language,
    }

    // Try to send with geo — if geo not ready, send immediately then send again with geo
    if (geoCache) {
      sendTrack(Object.assign({}, basePayload, geoCache))
    } else {
      // Send basic event immediately (don't wait for geo)
      sendTrack(basePayload)
      // Enrich with geo asynchronously for next events
      getGeo(function (geo) {
        if (geo && geo.country) {
          sendTrack(Object.assign({}, basePayload, geo, { duration: 0, _geoEnrich: true }))
        }
      })
    }
  }

  // ── Page tracking state ───────────────────────────────────────
  var pageStart   = Date.now()
  var currentPage = window.location.pathname + window.location.search
  var entryRef    = document.referrer

  // Initial page load
  function onPageLoad() {
    getGeo(function () {}) // pre-fetch geo in background
    track(currentPage, entryRef, 0)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onPageLoad)
  } else {
    onPageLoad()
  }

  // Track time spent when leaving
  window.addEventListener('beforeunload', function () {
    var duration = Math.floor((Date.now() - pageStart) / 1000)
    var identity = getIdentity()
    var geo = geoCache || {}
    sendTrack(Object.assign({
      sessionId: getSessionId(),
      page: currentPage,
      referrer: entryRef,
      duration: duration,
      deviceType: getDeviceType(),
      sourceWebsite: window.location.hostname.replace(/^www\./, ''),
      name: identity.name || null,
      email: identity.email || null,
      phone: identity.phone || null,
    }, geo))
  })

  // ── SPA navigation (React, Next.js, Vue etc.) ─────────────────
  var lastPath = currentPage
  function checkPathChange() {
    var newPath = window.location.pathname + window.location.search
    if (newPath !== lastPath) {
      var duration = Math.floor((Date.now() - pageStart) / 1000)
      // Finalize previous page with duration
      var identity = getIdentity()
      var geo = geoCache || {}
      sendTrack(Object.assign({
        sessionId: getSessionId(),
        page: lastPath,
        referrer: currentPage,
        duration: duration,
        deviceType: getDeviceType(),
        sourceWebsite: window.location.hostname.replace(/^www\./, ''),
        name: identity.name || null,
        email: identity.email || null,
        phone: identity.phone || null,
      }, geo))

      // Track new page
      entryRef    = lastPath
      lastPath    = newPath
      currentPage = newPath
      pageStart   = Date.now()
      track(currentPage, entryRef, 0)
    }
  }

  // Observe DOM changes for SPA routers that don't fire popstate
  var mutationObserver = new MutationObserver(checkPathChange)
  mutationObserver.observe(document, { subtree: true, childList: true })

  // Also hook into history API
  var origPush    = history.pushState
  var origReplace = history.replaceState
  history.pushState = function () {
    origPush.apply(history, arguments)
    setTimeout(checkPathChange, 50)
  }
  history.replaceState = function () {
    origReplace.apply(history, arguments)
    setTimeout(checkPathChange, 50)
  }
  window.addEventListener('popstate', function () { setTimeout(checkPathChange, 50) })

  // ── Form auto-capture ─────────────────────────────────────────
  // Automatically detects name/email/phone from any form submission
  // Works with contact forms, enquiry forms, registration forms etc.

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  var PHONE_RE = /^[\+]?[\d\s\-\(\)]{7,15}$/
  var NAME_FIELDS  = /name|full.?name|your.?name/i
  var EMAIL_FIELDS = /email|e-mail|mail/i
  var PHONE_FIELDS = /phone|mobile|contact|whatsapp|tel/i

  function extractFieldValue(input) {
    return (input.value || '').trim()
  }

  function findIdentityInForm(form) {
    var found = { name: null, email: null, phone: null }
    var inputs = form.querySelectorAll('input, textarea')

    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i]
      var val   = extractFieldValue(input)
      if (!val) continue

      var id    = (input.id || '').toLowerCase()
      var name  = (input.name || '').toLowerCase()
      var ph    = (input.placeholder || '').toLowerCase()
      var type  = (input.type || '').toLowerCase()
      var label = id + ' ' + name + ' ' + ph

      // Email
      if (!found.email && (type === 'email' || EMAIL_FIELDS.test(label)) && EMAIL_RE.test(val)) {
        found.email = val.toLowerCase()
      }
      // Phone
      if (!found.phone && (type === 'tel' || PHONE_FIELDS.test(label)) && PHONE_RE.test(val)) {
        found.phone = val.replace(/\s+/g, '')
      }
      // Name
      if (!found.name && NAME_FIELDS.test(label) && val.length > 1 && val.length < 80) {
        found.name = val
      }
    }

    // Fallback: detect email/phone by value pattern
    for (var i = 0; i < inputs.length; i++) {
      var val = extractFieldValue(inputs[i])
      if (!val) continue
      if (!found.email && EMAIL_RE.test(val)) found.email = val.toLowerCase()
      if (!found.phone && PHONE_RE.test(val)) found.phone = val.replace(/\s+/g, '')
    }

    return found
  }

  function onFormSubmit(e) {
    var form = e.target
    if (!form || form.tagName !== 'FORM') return

    var identity = findIdentityInForm(form)
    var hasData  = identity.name || identity.email || identity.phone

    if (hasData) {
      // Save to persistent storage so future page visits also carry this identity
      saveIdentity(identity)

      // Send enriched track event
      var geo = geoCache || {}
      sendTrack(Object.assign({
        sessionId: getSessionId(),
        page: window.location.pathname + window.location.search,
        referrer: entryRef,
        duration: Math.floor((Date.now() - pageStart) / 1000),
        deviceType: getDeviceType(),
        sourceWebsite: window.location.hostname.replace(/^www\./, ''),
        name: identity.name,
        email: identity.email,
        phone: identity.phone,
        formSubmit: true,
      }, geo))
    }
  }

  // Listen on all current and future forms (event delegation)
  document.addEventListener('submit', onFormSubmit, true)

  // Also capture on input blur for email/phone fields (before form submit)
  document.addEventListener('blur', function (e) {
    var input = e.target
    if (!input || !input.tagName) return
    var val = extractFieldValue(input)
    if (!val) return

    var type  = (input.type || '').toLowerCase()
    var id    = (input.id || '').toLowerCase()
    var name  = (input.name || '').toLowerCase()
    var ph    = (input.placeholder || '').toLowerCase()
    var label = id + ' ' + name + ' ' + ph

    var update = {}
    if ((type === 'email' || EMAIL_FIELDS.test(label)) && EMAIL_RE.test(val)) {
      update.email = val.toLowerCase()
    }
    if ((type === 'tel' || PHONE_FIELDS.test(label)) && PHONE_RE.test(val)) {
      update.phone = val.replace(/\s+/g, '')
    }
    if (NAME_FIELDS.test(label) && val.length > 1 && val.length < 80) {
      update.name = val
    }
    if (update.email || update.phone || update.name) {
      saveIdentity(update)
    }
  }, true)

  // ── Expose global API for manual tracking ─────────────────────
  // Sites can call this from their own form handlers:
  // AdyapanTracker.identify({ name: 'John', email: 'john@x.com', phone: '9999999999' })
  window.AdyapanTracker = {
    identify: function (data) {
      if (!data) return
      saveIdentity(data)
      var geo = geoCache || {}
      sendTrack(Object.assign({
        sessionId: getSessionId(),
        page: window.location.pathname,
        referrer: entryRef,
        duration: 0,
        deviceType: getDeviceType(),
        sourceWebsite: window.location.hostname.replace(/^www\./, ''),
        name: data.name || null,
        email: data.email || null,
        phone: data.phone || null,
      }, geo))
    },
    track: function (page, extra) {
      track(page || window.location.pathname, entryRef, 0, extra)
    },
  }

})()
