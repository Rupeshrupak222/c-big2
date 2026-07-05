const ExcelJS = require('exceljs');
const path = require('path');

async function createLeadsDemo() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Leads Data');

  // Define columns based on the accepted headers
  worksheet.columns = [
    { header: 'Name', key: 'name', width: 25 },
    { header: 'Phone', key: 'phone', width: 15 },
    { header: 'Email', key: 'email', width: 30 },
    { header: 'Course', key: 'course', width: 35 },
    { header: 'TotalAmount', key: 'totalAmount', width: 15 },
    { header: 'PaidAmount', key: 'paidAmount', width: 15 },
    { header: 'PendingAmount', key: 'pendingAmount', width: 15 },
    { header: 'Date', key: 'date', width: 15 },
    { header: 'CourseStartDate', key: 'courseStartDate', width: 18 },
    { header: 'POC', key: 'poc', width: 20 },
  ];

  // Style header row
  worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFF6B00' }
  };
  worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
  worksheet.getRow(1).height = 25;

  // Add sample data rows
  worksheet.addRows([
    {
      name: 'Rahul Sharma',
      phone: '9876543210',
      email: 'rahul.sharma@example.com',
      course: 'Full Stack Web Development',
      totalAmount: 45000,
      paidAmount: 15000,
      pendingAmount: 30000,
      date: '2026-07-01',
      courseStartDate: '2026-07-15',
      poc: 'Veena Kumari'
    },
    {
      name: 'Priya Singh',
      phone: '9876543211',
      email: 'priya.singh@example.com',
      course: 'Data Science & Machine Learning',
      totalAmount: 60000,
      paidAmount: 20000,
      pendingAmount: 40000,
      date: '2026-07-02',
      courseStartDate: '2026-07-20',
      poc: 'Sakshi Gupta'
    },
    {
      name: 'Amit Kumar',
      phone: '9876543212',
      email: 'amit.kumar@example.com',
      course: 'Digital Marketing Masterclass',
      totalAmount: 35000,
      paidAmount: 35000,
      pendingAmount: 0,
      date: '2026-07-03',
      courseStartDate: '2026-07-18',
      poc: 'Rahul Verma'
    },
    {
      name: 'Sneha Reddy',
      phone: '9876543213',
      email: 'sneha.reddy@example.com',
      course: 'Mobile App Development with React Native',
      totalAmount: 50000,
      paidAmount: 10000,
      pendingAmount: 40000,
      date: '2026-07-03',
      courseStartDate: '2026-08-01',
      poc: 'Veena Kumari'
    },
    {
      name: 'Vikram Patel',
      phone: '9876543214',
      email: 'vikram.patel@example.com',
      course: 'UI/UX Design Professional Course',
      totalAmount: 40000,
      paidAmount: 0,
      pendingAmount: 40000,
      date: '2026-07-04',
      courseStartDate: '2026-07-25',
      poc: 'Ankit Mehta'
    },
    {
      name: 'Anjali Desai',
      phone: '9876543215',
      email: 'anjali.desai@example.com',
      course: 'Python Programming & Automation',
      totalAmount: 38000,
      paidAmount: 19000,
      pendingAmount: 19000,
      date: '2026-07-04',
      courseStartDate: '2026-07-22',
      poc: 'Sakshi Gupta'
    },
    {
      name: 'Karan Joshi',
      phone: '9876543216',
      email: 'karan.joshi@example.com',
      course: 'Java Programming Masterclass',
      totalAmount: 42000,
      paidAmount: 21000,
      pendingAmount: 21000,
      date: '2026-07-05',
      courseStartDate: '2026-08-05',
      poc: 'Veena Kumari'
    },
    {
      name: 'Meera Nair',
      phone: '9876543217',
      email: 'meera.nair@example.com',
      course: 'Cloud Computing with AWS',
      totalAmount: 55000,
      paidAmount: 0,
      pendingAmount: 55000,
      date: '2026-07-05',
      courseStartDate: '2026-08-10',
      poc: 'Rahul Verma'
    },
    {
      name: 'Arjun Malhotra',
      phone: '9876543218',
      email: 'arjun.malhotra@example.com',
      course: 'Cybersecurity Fundamentals',
      totalAmount: 48000,
      paidAmount: 12000,
      pendingAmount: 36000,
      date: '2026-07-06',
      courseStartDate: '2026-07-28',
      poc: 'Ankit Mehta'
    },
    {
      name: 'Pooja Iyer',
      phone: '9876543219',
      email: 'pooja.iyer@example.com',
      course: 'Graphic Design & Adobe Creative Suite',
      totalAmount: 32000,
      paidAmount: 16000,
      pendingAmount: 16000,
      date: '2026-07-06',
      courseStartDate: '2026-08-02',
      poc: 'Sakshi Gupta'
    },
  ]);

  // Add borders to all cells
  worksheet.eachRow((row, rowNumber) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        right: { style: 'thin', color: { argb: 'FFD0D0D0' } }
      };
      
      // Center align numbers and dates
      if (rowNumber > 1 && ['totalAmount', 'paidAmount', 'pendingAmount', 'date', 'courseStartDate'].includes(cell._column.key)) {
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      }
    });
  });

  // Add a note sheet
  const notesSheet = workbook.addWorksheet('Important Notes');
  notesSheet.columns = [
    { header: 'Field', key: 'field', width: 25 },
    { header: 'Description', key: 'description', width: 60 },
    { header: 'Accepted Column Names', key: 'alternatives', width: 40 }
  ];

  notesSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  notesSheet.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF10B981' }
  };
  notesSheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
  notesSheet.getRow(1).height = 25;

  notesSheet.addRows([
    { field: '🔴 Name (Required)', description: 'Full name of the student/lead', alternatives: 'Name, StudentName' },
    { field: '🔴 Phone (Required)', description: 'Mobile number (will be cleaned automatically)', alternatives: 'Phone, PhoneNo, Mobile, MobileNo' },
    { field: '🔴 Course (Required)', description: 'Course the student is interested in', alternatives: 'Course, CourseName, CourseDetails' },
    { field: '🟡 Email (Optional)', description: 'Email address (if missing, auto-generated)', alternatives: 'Email, Mail, MailId' },
    { field: '🟡 TotalAmount (Optional)', description: 'Total course fee', alternatives: 'TotalAmount, TotalCourseFee, Total' },
    { field: '🟡 PaidAmount (Optional)', description: 'Amount already paid', alternatives: 'PaidAmount, PreRegistration, Paid' },
    { field: '🟡 PendingAmount (Optional)', description: 'Remaining balance due', alternatives: 'PendingAmount, PostRegistrationDue, Pending' },
    { field: '🟡 Date (Optional)', description: 'Lead capture / registration date', alternatives: 'Date' },
    { field: '🟡 CourseStartDate (Optional)', description: 'When the course begins', alternatives: 'CourseStartDate' },
    { field: '🟡 POC (Optional)', description: 'Point of contact / salesperson name', alternatives: 'POC' },
  ]);

  notesSheet.eachRow((row, rowNumber) => {
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        left: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        bottom: { style: 'thin', color: { argb: 'FFD0D0D0' } },
        right: { style: 'thin', color: { argb: 'FFD0D0D0' } }
      };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });
  });

  // Add key reminders
  notesSheet.addRow({});
  notesSheet.addRow({ field: '📌 KEY REMINDERS:', description: '', alternatives: '' }).font = { bold: true, size: 12 };
  notesSheet.addRow({ field: '', description: '✓ Column names are case-insensitive (Phone, phone, PHONE all work)', alternatives: '' });
  notesSheet.addRow({ field: '', description: '✓ Spaces and special characters in headers are ignored', alternatives: '' });
  notesSheet.addRow({ field: '', description: '✓ At minimum: Name, Phone, and Course are required', alternatives: '' });
  notesSheet.addRow({ field: '', description: '✓ Supported formats: .xlsx, .xls, .csv, .txt, .pdf, images', alternatives: '' });
  notesSheet.addRow({ field: '', description: '✓ After upload, you can assign leads to your team members', alternatives: '' });

  const filePath = path.resolve(__dirname, '..', 'demo-leads-upload.xlsx');
  await workbook.xlsx.writeFile(filePath);
  console.log('✅ Demo leads Excel file created successfully!');
  console.log('📁 Location:', filePath);
  console.log('');
  console.log('📝 This file contains:');
  console.log('   • 10 sample leads with realistic data');
  console.log('   • Formatted headers with color coding');
  console.log('   • A "Notes" sheet explaining all fields');
  console.log('');
  console.log('🚀 Ready to upload in Team Leader → Lead Management!');
}

createLeadsDemo().catch(console.error);
