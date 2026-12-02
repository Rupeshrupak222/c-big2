const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') })
const nodemailer = require('nodemailer')

function getTransporter() {
  if (process.env.NODE_ENV === 'test') {
    return null
  }

  const smtpHost = process.env.SMTP_HOST
  const smtpPort = Number(process.env.SMTP_PORT || 587)
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS

  if (!smtpHost || !smtpUser || !smtpPass) {
    return null
  }

  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
    tls: {
      rejectUnauthorized: false,
    },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 20000,
  })
}

const smtpHost = process.env.SMTP_HOST
const smtpPort = Number(process.env.SMTP_PORT || 587)
const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465
const smtpUser = process.env.SMTP_USER
const smtpPass = process.env.SMTP_PASS
const smtpFrom = process.env.SMTP_FROM || `"Adyapan CRM" <${smtpUser || 'noreply@adyapan.com'}>`

const isMockMode = process.env.NODE_ENV === 'test' || !smtpHost || !smtpUser || !smtpPass

let transporter = getTransporter()
if (transporter) {
  console.log(`[email-service] SMTP configured: host=${smtpHost}, port=${smtpPort}, user=${smtpUser}`)
} else if (process.env.NODE_ENV === 'test') {
  console.log('[email-service] Test environment detected: running in MOCK mode.')
} else {
  console.log('[email-service] SMTP environment variables are missing. Running in MOCK/LOGGING mode.')
}

// ── HTML escape utility to prevent injection via user-supplied values ─────────
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function getEmailTemplate(studentName, courseName, certificateType, certificateLink) {
  const type = certificateType ? certificateType.trim().toLowerCase() : ''
  const safeName = escapeHtml(studentName)
  const safeCourseName = escapeHtml(courseName)
  const safeCertType = escapeHtml(certificateType)
  const safeLink = encodeURI(certificateLink)
  let subject = `Congratulations! Your ${safeCertType || 'Certificate'} is Ready`
  let bodyHtml = ''

  if (type === 'internship completion' || type === 'internship') {
    subject = `Congratulations on your Internship Completion! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on successfully completing your internship with us!</p>
      <p>It gives us great pleasure to present your Internship Completion Certificate in recognition of your dedication, commitment, and valuable contributions throughout your internship journey. Your enthusiasm for learning and your professional attitude have been truly appreciated by our team.</p>
      <p>We hope this internship has provided you with valuable practical experience, enhanced your technical and professional skills, and contributed positively to your career growth.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your Internship Completion Certificate.</p>
      <p>We sincerely thank you for being a part of SR'S ADYAPAN Pvt. Ltd. and wish you continued success in your academic pursuits and future career. We look forward to seeing you achieve great milestones and hope our paths cross again in the future.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  } else if (type === 'course completion' || type === 'course') {
    subject = `Congratulations on your Course Completion! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on successfully completing your course with us!</p>
      <p>It gives us immense pleasure to present your Course Completion Certificate in recognition of your dedication, perseverance, and successful completion of the program. Your commitment to learning and continuous improvement throughout the course has been truly commendable.</p>
      <p>We hope this course has provided you with valuable knowledge, practical insights, and enhanced skills that will contribute significantly to your academic and professional journey.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your Course Completion Certificate.</p>
      <p>We sincerely thank you for choosing SR'S ADYAPAN Pvt. Ltd. for your learning journey and wish you continued success in your future endeavors. We hope the knowledge and experience gained through this course will help you achieve your career aspirations.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  } else if (type === 'project completion' || type === 'project') {
    subject = `Congratulations on your Project Completion! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on successfully completing your project with us!</p>
      <p>We are delighted to present your Project Completion Certificate in recognition of your hard work, dedication, creativity, and valuable contributions throughout the project duration. Your ability to apply theoretical knowledge to practical implementation has been highly appreciated.</p>
      <p>We hope this project experience has strengthened your technical expertise, problem-solving abilities, and professional skills, preparing you for future academic and career opportunities.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your Project Completion Certificate.</p>
      <p>Thank you for being a part of SR'S ADYAPAN Pvt. Ltd. We wish you great success in all your future projects and professional endeavors and look forward to witnessing your continued achievements.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  } else if (type === 'best performer') {
    subject = `Congratulations on being recognized as the Best Performer! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on being recognized as the Best Performer!</p>
      <p>It is with great pride and appreciation that we present you with the Best Performer Certificate in recognition of your exceptional dedication, outstanding performance, leadership qualities, and consistent commitment to excellence. Your hard work, enthusiasm, and remarkable contributions have distinguished you as a role model and an inspiration to others.</p>
      <p>Your achievements reflect your passion for excellence and your ability to exceed expectations. We are confident that your dedication and determination will continue to lead you toward greater accomplishments in the future.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your Best Performer Certificate.</p>
      <p>We sincerely appreciate your valuable contributions and congratulate you once again on this well-deserved recognition. We wish you continued success and many more achievements in your academic and professional journey.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  } else if (type === 'employee certificate' || type === 'employee') {
    subject = `Congratulations on receiving your Employee Certificate! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on receiving your Employee Certificate!</p>
      <p>It gives us great pleasure to present your Employee Certificate in recognition of your dedication, professionalism, commitment, and valuable contributions to SR'S ADYAPAN Pvt. Ltd. Your hard work, sincerity, and consistent efforts have played an important role in our organization's success, and we truly appreciate your commitment and excellence.</p>
      <p>We hope that your experience with our organization has contributed significantly to your professional growth, enhanced your skills, and provided you with valuable opportunities for learning and development. Your contributions and achievements are highly valued and appreciated.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your Employee Certificate.</p>
      <p>We sincerely thank you for being a valued member of SR'S ADYAPAN Pvt. Ltd. and wish you continued success and growth in your professional journey. We are confident that your dedication and determination will lead you to many more achievements in the future.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  } else {
    // Default fallback
    subject = `Congratulations! Your ${safeCertType || 'Certificate'} is Ready`
    bodyHtml = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Greetings from SR'S ADYAPAN Pvt. Ltd., Hyderabad.</p>
      <p>Congratulations on successfully receiving your ${safeCertType || 'Certificate'}!</p>
      <p>It gives us great pleasure to present your ${safeCertType || 'Certificate'} in recognition of your dedication, commitment, and valuable contributions. We truly appreciate your hard work and consistent efforts.</p>
      <p>Please <a href="${safeLink}" style="color: #0000FF; text-decoration: underline; font-weight: bold;">click here</a> to view and verify your ${safeCertType || 'Certificate'}.</p>
      <p>We sincerely thank you and wish you continued success in your professional journey.</p>
      <p>With best wishes,</p>
      <p><strong>Team Adyapan</strong><br>SR'S ADYAPAN Pvt. Ltd.<br>Hyderabad, Telangana</p>
    `
  }

  return { subject, bodyHtml }
}

async function sendCertificateEmail(toEmail, studentName, courseName, certificateType, certificateId, senderName = null, senderEmail = null) {
  const fs = require('fs')
  const appUrl = process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://crm.adyapan.com'
  const baseAppUrl = appUrl.endsWith('/') ? appUrl.slice(0, -1) : appUrl
  const certificateLink = `${baseAppUrl}/verify/${certificateId}`
  const logoUrl = 'https://www.adyapancrm.in/newlogo.png'
  const footerImageUrl = `${baseAppUrl}/email_footer.png`

  const { subject, bodyHtml } = getEmailTemplate(studentName, courseName, certificateType, certificateLink)
  const fromHeader = senderName && senderEmail ? `"${senderName}" <${senderEmail}>` : smtpFrom
  
  const attachments = []
  let footerImageSrc = footerImageUrl

  // Embed the footer image if it exists in the public directory
  try {
    const footerImagePath = path.join(__dirname, '..', '..', 'frontend', 'public', 'email_footer.png')
    if (fs.existsSync(footerImagePath)) {
      attachments.push({
        filename: 'email_footer.png',
        path: footerImagePath,
        cid: 'email_footer',
      })
      footerImageSrc = 'cid:email_footer'
    }
  } catch (err) {
    console.error('[email-service] Error checking/attaching email footer:', err)
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
      <link href="https://fonts.googleapis.com/css2?family=Great+Vibes&family=Outfit:wght@400;600;800&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
          background-color: #f9fafb;
          margin: 0;
          padding: 0;
          -webkit-font-smoothing: antialiased;
        }
        .wrapper {
          width: 100%;
          background-color: #f9fafb;
          padding: 40px 0;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background-color: #ffffff;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
          border: 1px solid #e5e7eb;
        }
        .header {
          background-color: #ffffff;
          padding: 24px;
          text-align: center;
          border-bottom: 1px solid #f3f4f6;
        }
        .content {
          padding: 32px;
          color: #374151;
          line-height: 1.6;
        }
        .content p {
          margin-top: 0;
          margin-bottom: 16px;
          font-size: 16px;
        }
        .footer {
          padding: 24px 32px;
          background-color: #f9fafb;
          border-top: 1px solid #e5e7eb;
          text-align: center;
          font-size: 12px;
          color: #9ca3af;
        }
        .footer a {
          color: #ff6b00;
          text-decoration: none;
        }
      </style>
    </head>
    <body>
      <div class="wrapper">
        <div class="container">
          <div class="header">
            <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
              <tr>
                <td style="vertical-align: middle; padding-right: 10px;">
                  <img src="${logoUrl}" alt="Adyapan" style="width: 36px; height: 36px; display: block; object-fit: contain;" />
                </td>
                <td style="vertical-align: middle; font-size: 22px; font-weight: 800; color: #1f2937; letter-spacing: -0.5px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
                  Adyapan
                </td>
              </tr>
            </table>
          </div>
          <div class="content">
            ${bodyHtml}
            <div style="margin-top: 30px; border-top: 1px solid #f3f4f6; padding-top: 24px;">
              <!-- Interactive Social Media Poster Table -->
              <table border="0" cellpadding="0" cellspacing="0" width="100%" style="background: linear-gradient(135deg, #ff9800 0%, #ff6b00 100%); background-color: #ff6b00; border-radius: 16px; margin: 0 auto; max-width: 530px; padding: 36px 20px; text-align: center; font-family: -apple-system, BlinkMacSystemFont, 'Outfit', 'Inter', 'Segoe UI', Roboto, sans-serif; box-shadow: 0 4px 12px rgba(0,0,0,0.08); border-collapse: collapse;">
                <tr>
                  <td align="center" style="padding-bottom: 12px;">
                    <!-- Circular Orb Logo -->
                    <img src="${footerImageSrc}" alt="Adyapan Logo" width="100" height="100" style="display: block; width: 100px; height: 100px; border-radius: 50%;" />
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 32px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px; padding-bottom: 8px; font-family: 'Outfit', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Adyapan
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size: 15px; color: #ffffff; line-height: 1.6; padding: 0 20px 24px 20px; font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
                    Adyapan is a learning and growth platform that empowers learners to <strong>Learn, Build and Succeed</strong> in their journey.
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 28px;">
                    <!-- White Pill Banner -->
                    <table border="0" cellpadding="0" cellspacing="0" style="background: #ffffff !important; background-image: linear-gradient(#ffffff, #ffffff) !important; background-color: #ffffff !important; border-radius: 30px; padding: 10px 20px; box-shadow: 0 4px 6px rgba(0,0,0,0.03); display: inline-block;">
                      <tr>
                        <td style="color: #ff6b00 !important; font-size: 13px; font-weight: 700; text-align: center; font-family: 'Inter', -apple-system, sans-serif; letter-spacing: 0.1px;">
                          👥 Stay connected for updates, insights and opportunities!
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-bottom: 28px;">
                    <!-- Three Social Columns -->
                    <table border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 440px; margin: 0 auto;">
                      <tr>
                        <!-- LinkedIn -->
                        <td width="32%" align="center" style="vertical-align: top;">
                          <a href="https://www.linkedin.com/company/adyapan-edutech-pvt-ltd/posts/?feedView=all" target="_blank" style="text-decoration: none; display: block;">
                            <img src="https://img.icons8.com/color/96/linkedin.png" width="44" height="44" alt="LinkedIn" style="width: 44px; height: 44px; display: block; margin: 0 auto 8px auto; border: 0;" />
                            <span style="display: block; font-size: 11px; color: #ffffff; line-height: 1.4; font-weight: 600; font-family: 'Inter', -apple-system, sans-serif;">Follow us<br>on <strong>LinkedIn</strong></span>
                          </a>
                        </td>
                        <!-- Divider -->
                        <td width="2%" align="center" style="vertical-align: middle;">
                          <div style="width: 1px; height: 50px; background-color: rgba(255,255,255,0.25); margin: 0 auto;"></div>
                        </td>
                        <!-- Instagram -->
                        <td width="32%" align="center" style="vertical-align: top;">
                          <a href="https://www.instagram.com/adyapan_?igsh=MWw1NGwwNTIwZXU2eQ%3D%3D" target="_blank" style="text-decoration: none; display: block;">
                            <img src="https://img.icons8.com/color/96/instagram-new.png" width="44" height="44" alt="Instagram" style="width: 44px; height: 44px; display: block; margin: 0 auto 8px auto; border: 0;" />
                            <span style="display: block; font-size: 11px; color: #ffffff; line-height: 1.4; font-weight: 600; font-family: 'Inter', -apple-system, sans-serif;">Follow us on<br><strong>Instagram</strong></span>
                          </a>
                        </td>
                        <!-- Divider -->
                        <td width="2%" align="center" style="vertical-align: middle;">
                          <div style="width: 1px; height: 50px; background-color: rgba(255,255,255,0.25); margin: 0 auto;"></div>
                        </td>
                        <!-- YouTube -->
                        <td width="32%" align="center" style="vertical-align: top;">
                          <a href="https://www.youtube.com/@adyapan21" target="_blank" style="text-decoration: none; display: block;">
                            <img src="https://img.icons8.com/color/96/youtube-play.png" width="44" height="44" alt="YouTube" style="width: 44px; height: 44px; display: block; margin: 0 auto 8px auto; border: 0;" />
                            <span style="display: block; font-size: 11px; color: #ffffff; line-height: 1.4; font-weight: 600; font-family: 'Inter', -apple-system, sans-serif;">Follow us on<br><strong>YouTube</strong></span>
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-family: 'Playball', 'Great Vibes', 'Georgia', cursive, serif; font-size: 26px; color: #ffffff; font-style: italic; padding-bottom: 16px;">
                    Learn. Build. Succeed.
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <!-- Website -->
                    <table border="0" cellpadding="0" cellspacing="0" style="margin: 0 auto;">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 6px;">
                          <img src="https://img.icons8.com/ios-glyphs/30/ffffff/globe.png" width="14" height="14" alt="Globe" style="width: 14px; height: 14px; display: block; border: 0;" />
                        </td>
                        <td style="vertical-align: middle;">
                          <a href="https://www.adyapan.com" target="_blank" style="color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; font-family: 'Inter', -apple-system, sans-serif; letter-spacing: 0.5px;">www.adyapan.com</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </div>
          </div>
          <div class="footer">
            &copy; ${new Date().getFullYear()} Adyapan. All rights reserved.<br>
            For verification or questions, visit <a href="${process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://adyapan.com'}">Adyapan Hub</a>.
          </div>
        </div>
      </div>
    </body>
    </html>
  `

  if (isMockMode) {
    console.log('\n=========================================');
    console.log(`[MOCK EMAIL SENT]`);
    console.log(`From:        ${fromHeader}`);
    console.log(`To:          ${toEmail}`);
    console.log(`Subject:     ${subject}`);
    console.log(`Link:        ${certificateLink}`);
    console.log('=========================================\n');
    return { success: true, message: 'Email sent successfully (Mock Mode)' }
  }

  await transporter.sendMail({
    from: fromHeader,
    replyTo: senderEmail || undefined,
    to: toEmail,
    subject: subject,
    html: htmlContent,
    attachments: attachments.length > 0 ? attachments : undefined,
  })

  return { success: true, message: 'Email sent successfully' }
}

// Lead-generation teams receive the campus-ambassador engagement email instead of
// the standard sales-revenue target email.
const LEAD_GEN_TEAM_KEYWORDS = ['azad', 'anurag', 'arijit', 'hemant']

function isLeadGenTeam(teamName) {
  const n = String(teamName || '').toLowerCase()
  return LEAD_GEN_TEAM_KEYWORDS.some((k) => n.includes(k))
}

async function sendTargetEmail(toEmail, name, role, amount, teamName) {
  const formattedAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)
  const appUrl = 'https://adyapancrm.in'
  const logoUrl = `${appUrl}/logoooo.jpeg`
  const bannerUrl = `${appUrl}/mailbanner.jpeg`
  const safeName = escapeHtml(name)

  const leadGen = isLeadGenTeam(teamName)

  let subject
  let bodyContent

  if (leadGen) {
    // ── Lead-gen / campus ambassador engagement email ──
    subject = 'Monthly Lead Gen Target'
    bodyContent = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>Your monthly Lead Generation Target includes the following expectations:</p>
      <ul style="margin:0;padding-left:20px;">
        <li>Onboard 5–10 Campus Ambassadors.</li>
        <li>Create 2 WhatsApp groups daily.</li>
        <li>Each group should have at least 100 participants.</li>
        <li>Generate a minimum of 50 form responses daily.</li>
        <li>Maintain consistent outreach and follow-ups.</li>
        <li>Update all lead generation activities in the CRM.</li>
      </ul>
      <p>Performance will be reviewed based on lead generation, form responses, group activity, and Campus Ambassador engagement.</p>
      <p style="margin-top:20px;">Best Regards,<br>SR's ADYAPAN EDUTECH PVT. LTD</p>
    `
  } else {
    // ── Standard sales revenue target email ──
    subject = `Monthly Sales Target Assigned – ${formattedAmount}`
    bodyContent = `
      <p>Dear <strong>${safeName}</strong>,</p>
      <p>I hope you are doing well.</p>
      <p>Your individual sales target for this month has been assigned. Please focus on maintaining consistent daily activity and achieving your monthly goals.</p>
      <p><strong>Target Summary:-</strong></p>
      <p>Revenue Target: <strong>${formattedAmount}</strong></p>
      <p><strong>Daily Expectations:-</strong></p>
      <ul style="margin:0;padding-left:20px;">
        <li>Make 360 min ( 5hr+ ) of calls daily.</li>
        <li>Complete all scheduled follow-ups.</li>
        <li>Get 2 Sales daily.</li>
        <li>Update every interaction in the CRM.</li>
      </ul>
      <p>Your performance will be reviewed regularly through the CRM dashboard. Consistent effort and timely follow-ups are key to achieving your targets and earning incentives.</p>
      <p>Wishing you all the best for a successful month.</p>
      <p style="margin-top:20px;">Best Regards,<br>SR's ADYAPAN EDUTECH PVT LTD</p>
    `
  }

  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;font-size:15px;line-height:1.7;">
      <div style="text-align:center;padding:16px 0;border-bottom:1px solid #eee;">
        <img src="${logoUrl}" alt="Adyapan" style="width:32px;height:32px;border-radius:50%;vertical-align:middle;" />
        <strong style="font-size:20px;margin-left:8px;vertical-align:middle;color:#222;">Adyapan</strong>
      </div>
      <div style="padding:24px 20px;font-size:15px;">
        ${bodyContent}
      </div>
      <div style="text-align:center;padding:0;">
        <img src="${bannerUrl}" alt="Adyapan" style="width:100%;max-width:600px;display:block;" />
      </div>
      <div style="text-align:center;padding:16px 0;background:#f97316;">
        <a href="https://www.linkedin.com/company/adyapan-edutech-pvt-ltd/posts/?feedView=all" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">LinkedIn</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.instagram.com/adyapan_?igsh=MWw1NGwwNTIwZXU2eQ%3D%3D" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">Instagram</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.youtube.com/@adyapan21" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">YouTube</a>
      </div>
    </div>
  `

  if (isMockMode) {
    console.log(`[email-service] MOCK: Target email to ${toEmail} | ${subject}`)
    return { success: true, mock: true }
  }

  try {
    await transporter.sendMail({
      from: `"Adyapan" <${smtpUser}>`,
      to: toEmail,
      subject,
      html,
    })
    console.log(`[email-service] Target email sent to ${toEmail}`)
    return { success: true }
  } catch (err) {
    console.error(`[email-service] Failed to send target email to ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

async function sendPaymentReminderEmail(toEmail, studentName, amount, courseName) {
  const formattedAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount)
  const appUrl = 'https://adyapancrm.in'
  const logoUrl = `${appUrl}/logoooo.jpeg`
  const bannerUrl = `${appUrl}/mailbanner.jpeg`
  const safeName = escapeHtml(studentName)
  const safeCourse = escapeHtml(courseName)

  const subject = `REMINDER – Pending Payment of ${formattedAmount} | ${safeCourse}`

  const bodyContent = `
    <p>Dear <strong>${safeName}</strong>,</p>
    <p>This is a gentle reminder regarding your pending payment for the course you have enrolled in.</p>
    <p><strong>Payment Details:-</strong></p>
    <ul style="margin:0;padding-left:20px;">
      <li>Course: <strong>${safeCourse}</strong></li>
      <li>Pending Amount: <strong>${formattedAmount}</strong></li>
    </ul>
    <p>We kindly request you to clear the pending dues at the earliest to continue uninterrupted access to your course.</p>
    <p>If you have already made the payment, please ignore this reminder.</p>
    <p style="margin-top:20px;">Best Regards,<br>SR's ADYAPAN EDUTECH PVT LTD</p>
  `

  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;font-size:15px;line-height:1.7;">
      <div style="text-align:center;padding:16px 0;border-bottom:1px solid #eee;">
        <img src="${logoUrl}" alt="Adyapan" style="width:32px;height:32px;border-radius:50%;vertical-align:middle;" />
        <strong style="font-size:20px;margin-left:8px;vertical-align:middle;color:#222;">Adyapan</strong>
      </div>
      <div style="padding:24px 20px;font-size:15px;">
        ${bodyContent}
      </div>
      <div style="text-align:center;padding:0;">
        <img src="${bannerUrl}" alt="Adyapan" style="width:100%;max-width:600px;display:block;" />
      </div>
      <div style="text-align:center;padding:16px 0;background:#f97316;">
        <a href="https://www.linkedin.com/company/adyapan-edutech-pvt-ltd/posts/?feedView=all" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">LinkedIn</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.instagram.com/adyapan_?igsh=MWw1NGwwNTIwZXU2eQ%3D%3D" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">Instagram</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.youtube.com/@adyapan21" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">YouTube</a>
      </div>
    </div>
  `

  if (isMockMode) {
    console.log(`[email-service] MOCK: Reminder email to ${toEmail} | ${subject}`)
    return { success: true, mock: true }
  }

  try {
    await transporter.sendMail({
      from: `"Adyapan" <${smtpUser}>`,
      to: toEmail,
      subject,
      html,
    })
    console.log(`[email-service] Reminder email sent to ${toEmail}`)
    return { success: true }
  } catch (err) {
    console.error(`[email-service] Failed to send reminder to ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

// ── 10-Day Sales Target Email (Sales team only — lead-gen teams are excluded) ──
async function sendSalesTenDayTargetEmail(toEmail, name, teamName) {
  return _sendNDayTargetEmail(toEmail, name, teamName, 10)
}

// ── 15-Day Sales Target Email (Sales team only — lead-gen teams are excluded) ──
async function sendSalesFifteenDayTargetEmail(toEmail, name, teamName) {
  return _sendNDayTargetEmail(toEmail, name, teamName, 15)
}

// ── Shared N-Day Sales Target Email helper ────────────────────────────────────
async function _sendNDayTargetEmail(toEmail, name, teamName, days) {
  // Skip entirely for lead-gen teams
  if (isLeadGenTeam(teamName)) {
    console.log(`[email-service] Skipping ${days}-day target email for lead-gen team member: ${toEmail}`)
    return { success: true, skipped: true }
  }

  const appUrl = 'https://adyapancrm.in'
  const logoUrl = `${appUrl}/logoooo.jpeg`
  const bannerUrl = `${appUrl}/mailbanner.jpeg`
  const safeName = escapeHtml(name)

  const subject = `For next ${days}-days Sales Target for this month`

  const bodyContent = `
    <p>Dear <strong>${safeName}</strong>,</p>
    <p>I hope you are doing well.</p>
    <p>Your individual sales target for the next <strong>${days} days</strong> has been assigned. Please focus on maintaining consistent daily activity, completing all follow-ups, and achieving the assigned sales goals.</p>
    <p><strong>Daily Expectations:</strong></p>
    <ul style="margin:0;padding-left:20px;">
      <li>Make <strong>360 minutes (5+ hours)</strong> of calls daily.</li>
      <li>Complete all scheduled follow-ups on time.</li>
      <li>Achieve <strong>2 sales daily</strong>.</li>
      <li>Update every interaction and follow-up in the CRM.</li>
      <li>Maintain consistent activity throughout the <strong>${days}-day period</strong>.</li>
    </ul>
    <p style="margin-top:12px;">Your performance will be reviewed regularly through the CRM dashboard. Consistent effort, timely follow-ups, and achievement of the assigned targets will be considered for performance evaluation and incentives.</p>
    <p>Wishing you all the best for a successful <strong>${days}-day target period</strong>.</p>
    <p style="margin-top:20px;">Best Regards,<br>SR's ADYAPAN EDUTECH PVT LTD</p>
  `

  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#333;font-size:15px;line-height:1.7;">
      <div style="text-align:center;padding:16px 0;border-bottom:1px solid #eee;">
        <img src="${logoUrl}" alt="Adyapan" style="width:32px;height:32px;border-radius:50%;vertical-align:middle;" />
        <strong style="font-size:20px;margin-left:8px;vertical-align:middle;color:#222;">Adyapan</strong>
      </div>
      <div style="padding:24px 20px;font-size:15px;">
        ${bodyContent}
      </div>
      <div style="text-align:center;padding:0;">
        <img src="${bannerUrl}" alt="Adyapan" style="width:100%;max-width:600px;display:block;" />
      </div>
      <div style="text-align:center;padding:16px 0;background:#f97316;">
        <a href="https://www.linkedin.com/company/adyapan-edutech-pvt-ltd/posts/?feedView=all" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">LinkedIn</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.instagram.com/adyapan_?igsh=MWw1NGwwNTIwZXU2eQ%3D%3D" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">Instagram</a>
        <span style="color:rgba(255,255,255,0.5);">|</span>
        <a href="https://www.youtube.com/@adyapan21" style="color:#fff;text-decoration:none;margin:0 12px;font-size:14px;font-weight:bold;">YouTube</a>
      </div>
    </div>
  `

  if (isMockMode) {
    console.log(`[email-service] MOCK: ${days}-day target email to ${toEmail} | ${subject}`)
    return { success: true, mock: true }
  }

  try {
    await transporter.sendMail({
      from: `"Adyapan" <${smtpUser}>`,
      to: toEmail,
      subject,
      html,
    })
    console.log(`[email-service] ${days}-day target email sent to ${toEmail}`)
    return { success: true }
  } catch (err) {
    console.error(`[email-service] Failed to send ${days}-day target email to ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

// ── Intern Welcome & Credentials Dispatch Email ──────────────────────────────
async function sendInternWelcomeEmail({
  toEmail,
  internName,
  internCode,
  loginEmail,
  temporaryPassword,
  expiresAt,
  validityDays = 17,
  teamLeaderName = null,
  collegeName = null,
  internRole = 'SALES',
  portalUrl = null,
}) {
  if (!toEmail) {
    return { success: false, error: 'Recipient email is missing' }
  }

  const appUrl = (portalUrl || process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  const loginUrl = `${appUrl}/login`
  const logoUrl = `${appUrl}/logoooo.jpeg`
  const safeName = escapeHtml(internName || 'Intern')
  const safeToEmail = escapeHtml(toEmail)
  const safeLoginEmail = escapeHtml(loginEmail)
  const safeTempPass = escapeHtml(temporaryPassword)
  const safeCode = escapeHtml(internCode)
  const safeCollege = collegeName ? escapeHtml(collegeName) : null
  const safeTL = teamLeaderName ? escapeHtml(teamLeaderName) : null
  const isLeadGen = String(internRole || '').toUpperCase().includes('LEAD_GEN') || String(internRole || '').toLowerCase().includes('lead gen')
  const trackTitle = isLeadGen ? 'Lead Generation' : 'Sales'
  const onboardingSubtitle = isLeadGen ? 'Lead Generation Internship Onboarding' : 'Inside Sales Internship Onboarding'
  const roleLabel = isLeadGen ? 'Lead Gen Intern' : 'Sales Intern'
  const tlLabel = isLeadGen ? 'Lead Gen Team Leader:' : 'Sales Team Leader:'
  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '17 days from today'

  const subject = `Welcome to Adyapan – Your ${trackTitle} Internship Credentials (${safeCode})`

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
      <div style="max-width:600px;margin:24px auto;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 12px rgba(0,0,0,0.06);">
        <!-- Header -->
        <div style="background:linear-gradient(135deg, #ff9800 0%, #ff6b00 100%);padding:28px 24px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Adyapan Edutech</h1>
          <p style="margin:6px 0 0 0;color:#fff3e0;font-size:13px;font-weight:500;">${onboardingSubtitle}</p>
        </div>

        <!-- Body -->
        <div style="padding:28px 24px;font-size:15px;line-height:1.65;color:#374151;">
          <p style="margin-top:0;">Dear <strong>${safeName}</strong>,</p>
          <p>Congratulations and welcome to <strong>SR'S ADYAPAN EDUTECH PVT. LTD.</strong>! We are excited to have you join our team as a ${roleLabel}${safeCollege ? ` from <strong>${safeCollege}</strong>` : ''}.</p>
          <p>Your access credentials have been provisioned in the reusable intern pool under slot <strong>${safeCode}</strong> for a <strong>${validityDays}-day</strong> evaluation period (valid until <strong>${formattedExpiry}</strong>).</p>

          <!-- Credentials Card -->
          <div style="background-color:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:20px;margin:24px 0;">
            <p style="margin:0 0 14px 0;font-size:13px;font-weight:700;color:#9a3412;text-transform:uppercase;letter-spacing:0.5px;">
              Your Login Credentials:
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr>
                <td style="padding:6px 0;color:#78350f;width:150px;">Portal URL:</td>
                <td style="padding:6px 0;">
                  <a href="${loginUrl}" style="color:#ff6b00;text-decoration:underline;font-weight:600;">${loginUrl}</a>
                </td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#78350f;">Initial Login Email:</td>
                <td style="padding:6px 0;font-family:Consolas,monospace;font-weight:bold;color:#1e293b;">${safeLoginEmail}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#78350f;">Temporary Password:</td>
                <td style="padding:6px 0;">
                  <span style="font-family:Consolas,monospace;font-weight:bold;background:#fee2e2;color:#991b1b;padding:3px 8px;border-radius:6px;border:1px dashed #f87171;">${safeTempPass}</span>
                </td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#78350f;">Assigned Slot:</td>
                <td style="padding:6px 0;font-weight:600;color:#1e293b;">${safeCode}</td>
              </tr>
              ${safeTL ? `
              <tr>
                <td style="padding:6px 0;color:#78350f;">${tlLabel}</td>
                <td style="padding:6px 0;font-weight:600;color:#1e293b;">${safeTL}</td>
              </tr>
              ` : ''}
              <tr>
                <td style="padding:6px 0;color:#78350f;">Access Window:</td>
                <td style="padding:6px 0;color:#1e293b;">${validityDays} Days (Expires ${formattedExpiry})</td>
              </tr>
            </table>
          </div>

          <!-- Instructions -->
          <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:20px;">
            <p style="margin:0 0 10px 0;font-weight:700;font-size:14px;color:#1e293b;">Important First-Time Login Steps:</p>
            <ol style="margin:0;padding-left:20px;font-size:13.5px;color:#475569;line-height:1.6;">
              <li style="margin-bottom:6px;">Go to the <a href="${loginUrl}" style="color:#ff6b00;text-decoration:none;font-weight:600;">Adyapan Portal</a> and click on the <strong>Employee</strong> login tab.</li>
              <li style="margin-bottom:6px;">Enter your <strong>Initial Login Email</strong> and <strong>Temporary Password</strong>.</li>
              <li style="margin-bottom:6px;">You will be prompted to create your new personal password immediately.</li>
              <li><strong>Notice:</strong> Your login ID permanently remains <code>${safeLoginEmail}</code> for all future logins.</li>
            </ol>
          </div>

          <div style="text-align:center;margin:28px 0;">
            <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg, #ff9800 0%, #ff6b00 100%);color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 32px;border-radius:10px;box-shadow:0 4px 10px rgba(255,107,0,0.25);">
              Sign in to Employee Portal &rarr;
            </a>
          </div>

          <p style="margin-bottom:4px;">If you have any questions or require assistance during your internship, please reach out to your Team Leader or HR department.</p>
          <p style="margin-top:20px;color:#64748b;font-size:13.5px;">
            Best regards,<br>
            <strong>Adyapan Team</strong><br>
            SR'S ADYAPAN EDUTECH PVT. LTD.<br>
            Hyderabad, Telangana
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color:#f9fafb;border-top:1px solid #e5e7eb;padding:18px 24px;text-align:center;font-size:12px;color:#9ca3af;">
          &copy; ${new Date().getFullYear()} SR'S ADYAPAN EDUTECH PVT. LTD. All rights reserved.<br>
          This is an automated message containing confidential login credentials. Do not share.
        </div>
      </div>
    </body>
    </html>
  `

  const activeTransporter = transporter || getTransporter()
  const activeUser = process.env.SMTP_USER || smtpUser
  const activeFrom = process.env.SMTP_FROM || smtpFrom || `"Adyapan CRM" <${activeUser}>`

  if (!activeTransporter) {
    console.log('\n=========================================')
    console.log('[MOCK EMAIL] Intern Welcome Credentials Dispatched')
    console.log(`To:          ${toEmail}`)
    console.log(`Code:        ${internCode}`)
    console.log(`Login Email: ${loginEmail}`)
    console.log(`Password:    ${temporaryPassword}`)
    console.log(`Expires:     ${formattedExpiry}`)
    console.log('=========================================\n')
    return { success: true, mock: true, message: 'Welcome email logged in mock mode (SMTP credentials not configured)' }
  }

  try {
    await activeTransporter.sendMail({
      from: activeFrom,
      to: toEmail,
      subject,
      html,
    })
    console.log(`[email-service] Intern welcome email sent successfully to ${toEmail} (${internCode})`)
    return { success: true, message: `Email delivered to ${toEmail}` }
  } catch (err) {
    console.error(`[email-service] Failed to send welcome email to ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

// ── Employee Promotion & Onboarding Credentials Email ────────────────────────
async function sendEmployeeConversionWelcomeEmail({
  toEmail,
  personalEmail = null,
  employeeName,
  employeeId,
  loginEmail,
  temporaryPassword,
  designation = 'Inside Sales Specialist',
  department = 'Sales',
  internCode = null,
  portalUrl = null,
}) {
  if (!toEmail) {
    return { success: false, error: 'Recipient email is missing' }
  }

  const appUrl = (portalUrl || process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
  const loginUrl = `${appUrl}/login`
  const safeName = escapeHtml(employeeName || 'Team Member')
  const safeEmpId = escapeHtml(employeeId || 'Pending')
  const safeLoginEmail = escapeHtml(loginEmail)
  const safeTempPass = escapeHtml(temporaryPassword)
  const safeDesignation = escapeHtml(designation)
  const safeDepartment = escapeHtml(department)
  const safeInternCode = internCode ? escapeHtml(internCode) : null

  const subject = `Congratulations ${safeName}! Welcome to Adyapan as Full-Time Employee (${safeEmpId})`

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
    </head>
    <body style="margin:0;padding:0;background-color:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1f2937;">
      <div style="max-width:600px;margin:24px auto;background-color:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e5e7eb;box-shadow:0 4px 12px rgba(0,0,0,0.06);">
        <!-- Header -->
        <div style="background:linear-gradient(135deg, #10b981 0%, #059669 100%);padding:28px 24px;text-align:center;">
          <h1 style="margin:0;color:#ffffff;font-size:24px;font-weight:800;letter-spacing:-0.5px;">Adyapan Edutech</h1>
          <p style="margin:6px 0 0 0;color:#d1fae5;font-size:13px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Official Appointment & Employee Onboarding</p>
        </div>

        <!-- Body -->
        <div style="padding:28px 24px;font-size:15px;line-height:1.65;color:#374151;">
          <p style="margin-top:0;">Dear <strong>${safeName}</strong>,</p>
          <p>Congratulations! We are delighted to formally welcome you as a permanent full-time employee at <strong>SR'S ADYAPAN EDUTECH PVT. LTD.</strong> following the successful completion of your internship${safeInternCode ? ` under slot <strong>${safeInternCode}</strong>` : ''}.</p>
          
          <p>Your permanent employee account has been activated with the following role and corporate credentials:</p>

          <!-- Credentials Card -->
          <div style="background-color:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;padding:20px;margin:24px 0;">
            <p style="margin:0 0 14px 0;font-size:13px;font-weight:700;color:#065f46;text-transform:uppercase;letter-spacing:0.5px;">
              Your Official Employee Account Details:
            </p>
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr>
                <td style="padding:6px 0;color:#065f46;width:150px;">Employee ID:</td>
                <td style="padding:6px 0;font-weight:bold;color:#1e293b;">${safeEmpId}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#065f46;">Designation:</td>
                <td style="padding:6px 0;font-weight:600;color:#1e293b;">${safeDesignation}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#065f46;">Department:</td>
                <td style="padding:6px 0;color:#1e293b;">${safeDepartment}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#065f46;">Official Login Email:</td>
                <td style="padding:6px 0;font-family:Consolas,monospace;font-weight:bold;color:#1e293b;">${safeLoginEmail}</td>
              </tr>
              <tr>
                <td style="padding:6px 0;color:#065f46;">Temporary Password:</td>
                <td style="padding:6px 0;">
                  <span style="font-family:Consolas,monospace;font-weight:bold;background:#fee2e2;color:#991b1b;padding:3px 8px;border-radius:6px;border:1px dashed #f87171;">${safeTempPass}</span>
                </td>
              </tr>
            </table>
          </div>

          <!-- Login Instructions -->
          <div style="background-color:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px;margin-bottom:20px;">
            <p style="margin:0 0 10px 0;font-weight:700;font-size:14px;color:#1e293b;">Getting Started:</p>
            <ol style="margin:0;padding-left:20px;font-size:13.5px;color:#475569;line-height:1.6;">
              <li style="margin-bottom:6px;">Go to the <a href="${loginUrl}" style="color:#059669;text-decoration:none;font-weight:600;">Adyapan Employee Portal</a>.</li>
              <li style="margin-bottom:6px;">Sign in using your <strong>Official Login Email</strong> and <strong>Temporary Password</strong>.</li>
              <li style="margin-bottom:6px;">Create your personal secure password when prompted.</li>
              <li>Your previous internship leads and records have been seamlessly linked to your new employee account.</li>
            </ol>
          </div>

          <div style="text-align:center;margin:28px 0;">
            <a href="${loginUrl}" style="display:inline-block;background:linear-gradient(135deg, #10b981 0%, #059669 100%);color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;padding:12px 32px;border-radius:10px;box-shadow:0 4px 10px rgba(16,185,129,0.25);">
              Access Employee Portal &rarr;
            </a>
          </div>

          <p style="margin-bottom:4px;">We wish you tremendous success in your career journey with Adyapan!</p>
          <p style="margin-top:20px;color:#64748b;font-size:13.5px;">
            Warm regards,<br>
            <strong>Management & HR Team</strong><br>
            SR'S ADYAPAN EDUTECH PVT. LTD.<br>
            Hyderabad, Telangana
          </p>
        </div>

        <!-- Footer -->
        <div style="background-color:#f9fafb;border-top:1px solid #e5e7eb;padding:18px 24px;text-align:center;font-size:12px;color:#9ca3af;">
          &copy; ${new Date().getFullYear()} SR'S ADYAPAN EDUTECH PVT. LTD. All rights reserved.<br>
          Confidential appointment information intended exclusively for the named recipient.
        </div>
      </div>
    </body>
    </html>
  `

  const activeTransporter = transporter || getTransporter()
  const activeUser = process.env.SMTP_USER || smtpUser
  const activeFrom = process.env.SMTP_FROM || smtpFrom || `"Adyapan HR" <${activeUser}>`

  if (!activeTransporter) {
    console.log('\n=========================================')
    console.log('[MOCK EMAIL] Employee Conversion Welcome Dispatched')
    console.log(`To:          ${toEmail}`)
    console.log(`Name:        ${employeeName}`)
    console.log(`Employee ID: ${employeeId}`)
    console.log(`Login Email: ${loginEmail}`)
    console.log(`Password:    ${temporaryPassword}`)
    console.log('=========================================\n')
    return { success: true, mock: true, message: 'Welcome email logged in mock mode (SMTP credentials not configured)' }
  }

  try {
    const recipients = [toEmail]
    if (personalEmail && personalEmail !== toEmail) {
      recipients.push(personalEmail)
    }
    await activeTransporter.sendMail({
      from: activeFrom,
      to: recipients.join(', '),
      subject,
      html,
    })
    console.log(`[email-service] Employee conversion email sent successfully to ${toEmail} (${employeeId})`)
    return { success: true, message: `Email delivered to ${toEmail}` }
  } catch (err) {
    console.error(`[email-service] Failed to send conversion email to ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

/**
 * Generic non-blocking CRM workflow notification email helper.
 * Respects ENABLE_CRM_EMAIL_ALERTS and logs safely when SMTP is not configured.
 */
async function sendCrmNotificationEmail({ toEmail, recipientName, subject, heading, message, actionUrl, actionLabel }) {
  if (!toEmail || String(process.env.ENABLE_CRM_EMAIL_ALERTS || '').toLowerCase() !== 'true') {
    return { success: true, skipped: true }
  }
  const safeName = escapeHtml(recipientName || 'Team Member')
  const safeHeading = escapeHtml(heading || subject || 'CRM Notification')
  const safeMessage = escapeHtml(message || '')
  const safeActionUrl = actionUrl ? encodeURI(String(actionUrl)) : null
  const safeActionLabel = escapeHtml(actionLabel || 'Open CRM')
  const html = `
    <div style="max-width:600px;margin:0 auto;font-family:Arial,sans-serif;color:#222;line-height:1.6;">
      <div style="padding:18px 20px;border-bottom:2px solid #f97316;">
        <strong style="font-size:18px;color:#f97316;">Adyapan CRM</strong>
      </div>
      <div style="padding:24px 20px;">
        <h2 style="margin:0 0 12px;font-size:18px;">${safeHeading}</h2>
        <p>Hi <strong>${safeName}</strong>,</p>
        <p>${safeMessage}</p>
        ${safeActionUrl ? `<p style="margin-top:20px;"><a href="${safeActionUrl}" style="display:inline-block;padding:10px 18px;background:#f97316;color:#fff;text-decoration:none;border-radius:8px;font-weight:bold;">${safeActionLabel}</a></p>` : ''}
      </div>
    </div>
  `
  if (isMockMode) {
    console.log(`[email-service] MOCK CRM alert -> ${toEmail} | ${subject || heading}`)
    return { success: true, mock: true }
  }
  try {
    await transporter.sendMail({
      from: smtpFrom,
      to: toEmail,
      subject: subject || heading || 'Adyapan CRM Alert',
      html,
    })
    return { success: true }
  } catch (err) {
    console.error(`[email-service] CRM alert failed for ${toEmail}:`, err.message)
    return { success: false, error: err.message }
  }
}

module.exports = {
  sendCertificateEmail,
  sendTargetEmail,
  sendSalesTenDayTargetEmail,
  sendSalesFifteenDayTargetEmail,
  sendPaymentReminderEmail,
  sendInternWelcomeEmail,
  sendEmployeeConversionWelcomeEmail,
  sendCrmNotificationEmail,
}
