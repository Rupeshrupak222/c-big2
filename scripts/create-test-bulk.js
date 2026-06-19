const ExcelJS = require('exceljs');
const path = require('path');

async function createExcel() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Bulk Certificates');

  worksheet.columns = [
    { header: 'Student Name', key: 'studentName' },
    { header: 'Email', key: 'email' },
    { header: 'Contact Number', key: 'contactNumber' },
    { header: 'Course Name', key: 'courseName' },
    { header: 'Duration', key: 'duration' },
    { header: 'Start Date', key: 'startDate' },
    { header: 'End Date', key: 'endDate' },
    { header: 'Issue Date', key: 'issueDate' },
    { header: 'Certificate Type', key: 'certificateType' },
  ];

  worksheet.addRows([
    {
      studentName: 'Test Student One',
      email: 'test1@adyapan.com',
      contactNumber: '9123456780',
      courseName: 'Java Programming Masterclass',
      duration: '3 Months',
      startDate: '2026-01-01',
      endDate: '2026-03-31',
      issueDate: '2026-04-01',
      certificateType: 'Course Completion',
    },
    {
      studentName: 'Test Student Two',
      email: 'test2@adyapan.com',
      contactNumber: '9123456781',
      courseName: 'React Native Mobile App Development',
      duration: '6 Months',
      startDate: '2026-01-01',
      endDate: '2026-06-30',
      issueDate: '2026-07-01',
      certificateType: 'Internship Completion',
    },
    {
      studentName: '', // Invalid row
      email: 'invalid-email',
      contactNumber: '9123456782',
      courseName: 'UI/UX Design Course',
      duration: '2 Months',
      startDate: 'invalid-date',
      endDate: '2026-02-28',
      issueDate: '2026-03-01',
      certificateType: 'Project Completion',
    }
  ]);

  const filePath = path.resolve(__dirname, '..', 'test-bulk-upload.xlsx');
  await workbook.xlsx.writeFile(filePath);
  console.log('Created test file:', filePath);
}

createExcel().catch(console.error);
