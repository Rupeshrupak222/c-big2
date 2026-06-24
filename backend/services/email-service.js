const nodemailer = require('nodemailer')

const smtpHost = process.env.SMTP_HOST
const smtpPort = Number(process.env.SMTP_PORT || 587)
const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465
const smtpUser = process.env.SMTP_USER
const smtpPass = process.env.SMTP_PASS
const smtpFrom = process.env.SMTP_FROM || `"Adyapan CRM" <${smtpUser || 'noreply@adyapan.com'}>`

const isMockMode = !smtpHost || !smtpUser || !smtpPass

let transporter = null
if (!isMockMode) {
  console.log(`[email-service] SMTP configured: host=${smtpHost}, port=${smtpPort}, user=${smtpUser}`)
  transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpSecure,
    auth: {
      user: smtpUser,
      pass: smtpPass,
    },
  })
} else {
  console.log('[email-service] SMTP environment variables are missing. Running in MOCK/LOGGING mode.')
}

async function sendCertificateEmail(toEmail, studentName, courseName, certificateType, pdfBuffer, fileName, senderName = null, senderEmail = null) {
  const subject = `Congratulations! Your ${certificateType} Certificate is Ready`
  const fromHeader = senderName && senderEmail ? `"${senderName}" <${senderEmail}>` : smtpFrom
  
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Your Certificate is Ready</title>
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
          background-color: #ff6b00;
          background-image: linear-gradient(135deg, #ff6b00 0%, #ff8c00 100%);
          padding: 32px;
          text-align: center;
          color: #ffffff;
        }
        .header h1 {
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.5px;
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
        .details-box {
          background-color: #f3f4f6;
          border-radius: 12px;
          padding: 20px;
          margin: 24px 0;
          border: 1px solid #e5e7eb;
        }
        .details-row {
          display: flex;
          margin-bottom: 8px;
          font-size: 14px;
        }
        .details-row:last-child {
          margin-bottom: 0;
        }
        .details-label {
          width: 130px;
          font-weight: 600;
          color: #4b5563;
        }
        .details-value {
          flex: 1;
          color: #1f2937;
          font-weight: 500;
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
            <h1>Adyapan Academy</h1>
          </div>
          <div class="content">
            <p>Dear <strong>${studentName}</strong>,</p>
            <p>Congratulations! We are absolutely thrilled to present your official <strong>${certificateType}</strong> certificate for completing the <strong>${courseName}</strong> course.</p>
            <p>Your hard work, dedication, and learning journey have successfully culminated in this achievement. The digital PDF copy of your credential is attached directly to this email.</p>
            
            <div class="details-box">
              <div class="details-row">
                <div class="details-label">Candidate Name:</div>
                <div class="details-value">${studentName}</div>
              </div>
              <div class="details-row">
                <div class="details-label">Course:</div>
                <div class="details-value">${courseName}</div>
              </div>
              <div class="details-row">
                <div class="details-label">Credential:</div>
                <div class="details-value">${certificateType}</div>
              </div>
            </div>
            
            <p>Keep up the fantastic work, and we wish you the absolute best in your future career endeavors!</p>
            <p>Warm regards,<br><strong>Adyapan Academy Team</strong></p>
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
    console.log(`Attachment:  ${fileName} (${pdfBuffer.length} bytes)`);
    console.log('=========================================\n');
    return { success: true, message: 'Email sent successfully (Mock Mode)' }
  }

  await transporter.sendMail({
    from: fromHeader,
    replyTo: senderEmail || undefined,
    to: toEmail,
    subject: subject,
    html: htmlContent,
    attachments: [
      {
        filename: fileName,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  })

  return { success: true, message: 'Email sent successfully' }
}

module.exports = {
  sendCertificateEmail,
}
