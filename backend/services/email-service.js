const nodemailer = require('nodemailer')
const path = require('path')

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

function getEmailTemplate(studentName, courseName, certificateType) {
  const type = certificateType ? certificateType.trim().toLowerCase() : ''
  let subject = `Congratulations! Your ${certificateType || 'Certificate'} is Ready`
  let bodyHtml = ''

  if (type === 'internship completion' || type === 'internship') {
    subject = `Congratulations on your Internship Completion! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Greetings from ADYAPAN.</p>
      <p>We are pleased to share your Internship Certificate in recognition of your successful completion of the internship program with our organization. Your dedication, commitment, and contributions throughout the internship period have been greatly appreciated.</p>
      <p>Please check your Internship Certificate attached to this email. We congratulate you on this achievement and wish you continued success in your academic and professional journey.</p>
      <p>Thank you for being a part of ADYAPAN.</p>
      <p>Best regards,<br><strong>ADYAPAN Team</strong></p>
    `
  } else if (type === 'course completion' || type === 'course') {
    subject = `Congratulations on successfully completing the ${courseName} program! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Greetings from ADYAPAN.</p>
      <p>Congratulations on successfully completing the <strong>${courseName}</strong> program. Your hard work, dedication, and commitment to learning have been commendable.</p>
      <p>Please check your Course Completion Certificate attached to this email. We hope the knowledge and skills gained during this program contribute significantly to your future growth and success.</p>
      <p>We wish you all the best in your future endeavors.</p>
      <p>Best regards,<br><strong>ADYAPAN Team</strong></p>
    `
  } else if (type === 'project completion' || type === 'project') {
    subject = `Congratulations on your Project Completion! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Greetings from ADYAPAN.</p>
      <p>We are delighted to recognize your successful completion of the <strong>${courseName}</strong> project. Your efforts, technical skills, and dedication demonstrated throughout the project have been truly appreciated.</p>
      <p>Please check your Project Completion Certificate attached to this email. We congratulate you on this accomplishment and wish you continued success in your future projects and career.</p>
      <p>Thank you for your valuable contribution.</p>
      <p>Best regards,<br><strong>ADYAPAN Team</strong></p>
    `
  } else if (type === 'best performer') {
    subject = `Congratulations on being recognized as the Best Performer! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Greetings from ADYAPAN.</p>
      <p>Congratulations on being recognized as the Best Performer. This award reflects your exceptional dedication, outstanding performance, leadership qualities, and commitment to excellence.</p>
      <p>Please check your Best Performer Certificate attached to this email. We are proud of your achievements and appreciate your remarkable contribution.</p>
      <p>We wish you continued success and many more accomplishments in the future.</p>
      <p>Best regards,<br><strong>ADYAPAN Team</strong></p>
    `
  } else if (type === 'employee certificate' || type === 'employee') {
    subject = `Congratulations on receiving your Employee Certificate! - ADYAPAN`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Greetings from ADYAPAN.</p>
      <p>We are pleased to present you with this Employee Certificate in recognition of your dedication, commitment, and valuable contributions to our organization. Your professionalism, hard work, and consistent efforts have played an important role in achieving our organizational goals.</p>
      <p>Please check your Employee Certificate attached to this email. We sincerely appreciate your contributions and thank you for being an integral part of our team.</p>
      <p>We wish you continued success, growth, and many more achievements in your professional journey.</p>
      <p>Congratulations and best wishes for your future endeavors.</p>
      <p>Warm regards,<br><strong>ADYAPAN</strong></p>
    `
  } else {
    // Default fallback (e.g. Employee Certificate or generic)
    const displayType = (certificateType || 'Certificate').toLowerCase().includes('certificate')
      ? `<strong>${certificateType || 'Certificate'}</strong>`
      : `<strong>${certificateType}</strong> certificate`
    subject = `Congratulations! Your ${certificateType || 'Certificate'} is Ready`
    bodyHtml = `
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>Congratulations! We are absolutely thrilled to present your official ${displayType} for <strong>${courseName}</strong>.</p>
      <p>Your hard work, dedication, and learning journey have successfully culminated in this achievement. The digital PDF copy of your credential is attached directly to this email.</p>
      <p>Keep up the fantastic work, and we wish you the absolute best in your future career endeavors!</p>
      <p>Warm regards,<br><strong>ADYAPAN Team</strong></p>
    `
  }

  return { subject, bodyHtml }
}

async function sendCertificateEmail(toEmail, studentName, courseName, certificateType, pdfBuffer, fileName, senderName = null, senderEmail = null) {
  const { subject, bodyHtml } = getEmailTemplate(studentName, courseName, certificateType)
  const fromHeader = senderName && senderEmail ? `"${senderName}" <${senderEmail}>` : smtpFrom
  
  const appUrl = process.env.FRONTEND_PUBLIC_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://crm.adyapan.com'
  const baseAppUrl = appUrl.endsWith('/') ? appUrl.slice(0, -1) : appUrl
  const logoUrl = `${baseAppUrl}/newlogo.png`
  
  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${subject}</title>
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
          padding: 32px 32px 16px 32px;
          text-align: center;
          border-bottom: 1px solid #f3f4f6;
        }
        .header h1 {
          margin: 0;
          font-size: 22px;
          font-weight: 800;
          color: #1f2937;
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
            <img src="cid:adyapanlogo" alt="Adyapan" style="width: 56px; height: 56px; display: block; margin: 0 auto 12px auto; object-fit: contain;" />
            <h1>Adyapan</h1>
          </div>
          <div class="content">
            ${bodyHtml}
            
            <div class="details-box">
              <div class="details-row">
                <div class="details-label">Recipient Name:</div>
                <div class="details-value">${studentName}</div>
              </div>
              <div class="details-row">
                <div class="details-label">Program/Course:</div>
                <div class="details-value">${courseName}</div>
              </div>
              <div class="details-row">
                <div class="details-label">Certificate Type:</div>
                <div class="details-value">${certificateType}</div>
              </div>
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
      {
        filename: 'newlogo.png',
        path: path.join(__dirname, '../../frontend/public/newlogo.png'),
        cid: 'adyapanlogo',
      },
    ],
  })

  return { success: true, message: 'Email sent successfully' }
}

module.exports = {
  sendCertificateEmail,
}
