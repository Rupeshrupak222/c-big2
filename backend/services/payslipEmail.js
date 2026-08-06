const nodemailer = require('nodemailer');

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function createTransporter() {
  return nodemailer.createTransport({
    host:   process.env.SMTP_HOST || 'smtp.gmail.com',
    port:   parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: false },
  });
}

async function sendPayslipEmail(
  toEmail,
  toName,
  salaryData,
  month,
  year,
  pdfBase64,
  pdfFilename
) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP_USER and SMTP_PASS must be set in environment');
  }

  // Safe fallback for toName
  const safeName = toName || salaryData?.employeeName || 'Employee';

  const monthName = MONTHS[month - 1];
  const fromName  = "SR's Adyapan Edutech";
  const fromEmail = process.env.EMAIL_FROM || process.env.SMTP_USER;
  const fileName  = pdfFilename || `Payslip-${safeName.replace(/\s+/g, '-')}-${monthName}-${year}.pdf`;

  const htmlBody = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Salary Statement - ${monthName} ${year}</title>
</head>
<body style="margin:0;padding:0;background:#f0f2f5;font-family:Arial,Helvetica,sans-serif">
<table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f2f5;padding:24px 0">
<tr><td align="center" style="padding:0 12px">

<table width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 16px rgba(0,0,0,0.08)">

  <!-- HEADER -->
  <tr>
    <td style="background:#ffffff;padding:24px 32px;text-align:center;border-bottom:3px solid #ff6b00">
      <h1 style="margin:0;color:#ff6b00;font-size:20px;font-weight:700;letter-spacing:0.5px">SR'S ADYAPAN EDUTECH PVT LTD</h1>
      <p style="margin:6px 0 0;color:#888888;font-size:11px">adyapan.com &nbsp;|&nbsp; 7569060592</p>
    </td>
  </tr>

  <!-- GREETING -->
  <tr>
    <td style="padding:32px 36px 0 36px">
      <p style="margin:0 0 16px;color:#333333;font-size:14px;line-height:1.6">Dear <strong>${safeName}</strong>,</p>
      <p style="margin:0 0 14px;color:#555555;font-size:13px;line-height:1.8">I hope you are doing well.</p>
      <p style="margin:0 0 14px;color:#555555;font-size:13px;line-height:1.8">Please find attached your <strong>${monthName} ${year} Payslip</strong> for your reference.</p>
      <p style="margin:0 0 28px;color:#555555;font-size:13px;line-height:1.8">Kindly review the payslip. If you have any questions or notice any discrepancy, please feel free to contact the HR department.</p>
    </td>
  </tr>

  <!-- IF ANY QUERY -->
  <tr>
    <td style="padding:20px 36px 0 36px">
      <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f0f4ff;border-radius:10px;border-left:4px solid #4a6cf7">
        <tr>
          <td style="padding:16px 20px">
            <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#333333">If you have any queries</p>
            <p style="margin:0 0 10px;font-size:12px;color:#666666;line-height:1.7">Please contact our HR department for any questions regarding your salary or payslip.</p>
            <table cellpadding="0" cellspacing="0" border="0">
              <tr><td style="padding:2px 0;font-size:12px;color:#555555">&#128222;&nbsp; <strong>7569060592</strong></td></tr>
              <tr><td style="padding:2px 0;font-size:12px;color:#555555">&#9993;&nbsp; <strong>marketing@adyapan.com</strong></td></tr>
            </table>
          </td>
        </tr>
      </table>
    </td>
  </tr>

  <!-- REGARDS -->
  <tr>
    <td style="padding:24px 36px 0 36px">
      <p style="margin:0 0 4px;color:#555555;font-size:13px;line-height:1.8">Thank you.</p>
      <p style="margin:0 0 4px;color:#555555;font-size:13px;line-height:1.8">Regards,</p>
      <p style="margin:0 0 2px;color:#333333;font-size:13px;font-weight:700;line-height:1.8">HR Department</p>
      <p style="margin:0 0 2px;color:#555555;font-size:13px;line-height:1.8">Adyapan Edutech Private Limited</p>
    </td>
  </tr>

  <!-- FOOTER -->
  <tr>
    <td style="background:#1a1a1a;padding:20px 36px;text-align:center">
      <p style="margin:0 0 4px;color:#ffffff;font-size:11px;line-height:1.7">
        This is a system-generated email. Please do not reply to this email directly.
      </p>
      <p style="margin:0;color:#888888;font-size:10px">
        &copy; ${year} SR's Adyapan Edutech Pvt Ltd &nbsp;|&nbsp; adyapan.com
      </p>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body>
</html>`;

  const mailOptions = {
    from:    `"${fromName}" <${fromEmail}>`,
    to:      `"${safeName}" <${toEmail}>`,
    subject: `Salary Statement - ${monthName} ${year} | ${safeName}`,
    html:    htmlBody,
  };

  if (pdfBase64) {
    mailOptions.attachments = [{
      filename:    fileName,
      content:     pdfBase64,
      encoding:    'base64',
      contentType: 'application/pdf',
    }];
  }

  const transporter = createTransporter();
  console.log(`📧 Sending via SMTP to ${toEmail}...`);
  const info = await transporter.sendMail(mailOptions);
  console.log('✅ Email sent:', info.messageId);
}

module.exports = { sendPayslipEmail };
