/**
 * Sync employee onboarding data to Supabase HR portal
 * Run: node backend/scripts/sync-hr-employees.js
 * 
 * Stores data in:
 *   - User model (name, email, mobile, role, employeeId, designation, joiningDate)
 *   - EmployeeProfile model (department, dob, gender, address, bankDetails, etc.)
 *   - Team model (team assignment for each employee)
 */
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const crypto = require('crypto')

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
})

// Employees sorted alphabetically by name
const EMPLOYEES = [
  { employeeId: 'ADP0417', name: 'Abbu Veena', mobile: '6300745565', emergencyPhone: '9949930827', email: 'veenaveena43153@gmail.com', companyEmail: 'veenaveena43153@gmail.com', gender: 'Female', dob: '2001-10-07', bloodGroup: 'O+', department: 'HR', designation: 'HR Talent Acquisition', teamLeader: 'Nandini', teamName: 'HR', employeeType: 'Intern', joiningDate: '2026-05-14', workLocation: 'Hyderabad', fatherName: 'Abbu Nageshwar rao', motherName: 'Abbu Janakamma', permanentAddress: '1-43, Allapalli, Kothagudem', currentAddress: '1-43, Allapalli, Kothagudem', bankName: 'HDFC', bankAccount: '59102222444468', bankIfsc: 'HDFC0000864' },
  { employeeId: 'ADP0485', name: 'Anshikha Paul', mobile: '7980462904', emergencyPhone: '9831119057', email: 'anshikhapaulofficial@gmail.com', companyEmail: '', gender: 'Female', dob: '2001-10-08', bloodGroup: 'AB+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-06-01', workLocation: 'Shaikpet, Hyderabad', fatherName: 'Tarun Paul', motherName: 'Arundhati Paul', permanentAddress: '11, DUM DUM ROAD, KOLKATA', currentAddress: 'Manikonda, Hyderabad', bankName: 'Bank of Baroda', bankAccount: '34750100009920', bankIfsc: 'BARB0JESSOR' },
  { employeeId: 'ADP0282', name: 'Anuj Yogi', mobile: '9079002921', emergencyPhone: '9784462770', email: 'anujyogi893@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-07-24', bloodGroup: 'B+', department: 'Computer Science', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-04-29', workLocation: 'Hyderabad', fatherName: 'Dinesh kumar', motherName: 'Suman', permanentAddress: 'Parasrampura, Nawalgarh, Rajasthan', currentAddress: 'Gravity boy hostel, Hyderabad', bankName: 'Punjab National Bank', bankAccount: '7293001700008771', bankIfsc: 'PUNB0729300' },
  { employeeId: 'ADP0177', name: 'Ashish Kumar', mobile: '6350208004', emergencyPhone: '6377481757', email: 'ashishjat593@gmail.com', companyEmail: 'adyapan@gmail.com', gender: 'Male', dob: '2004-01-04', bloodGroup: 'O+', department: 'Btech CSE', designation: 'Community Development Intern', teamLeader: 'Naveen', teamName: "Naveen's Team", employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Mahesh Kumar', motherName: 'Suman Devi', permanentAddress: 'Jakhal, Jhunjhunu, Rajasthan', currentAddress: 'SBN Heaven, Raidurg, Hyderabad', bankName: 'State Bank of India', bankAccount: '40995865612', bankIfsc: 'SBIN0032223' },
  { employeeId: 'ADP0241', name: 'Chaitanya Bhagwat Darekar', mobile: '8010048442', emergencyPhone: '9325612340', email: 'darekarchaitanya50@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-02-01', bloodGroup: 'AB+', department: 'B-Tech(CSE)', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-05-05', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Bhagwat Darekar', motherName: 'Kavita Darekar', permanentAddress: 'AT-Chincholirao, Latur, Maharashtra', currentAddress: 'Shaikhpet, Hyderabad', bankName: 'State Bank of India', bankAccount: '41081722073', bankIfsc: 'SBIN0006303' },
  { employeeId: 'ADY0182', name: 'Chello Sailesh Sai', mobile: '7842467679', emergencyPhone: '9949991509', email: 'chellosaileshsai@gmail.com', companyEmail: 'saileshsai@adyapan.com', gender: 'Male', dob: '2004-04-17', bloodGroup: 'B+', department: 'IT', designation: 'Software Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Shaikpet, Hyderabad', fatherName: 'Chello Veerababu', motherName: 'Chello Venkateshwari', permanentAddress: 'Surya nagar, Alwal, Hyderabad', currentAddress: 'Surya nagar, Alwal, Hyderabad', bankName: 'SBI', bankAccount: '44161335899', bankIfsc: 'SBIN0014675' },
  { employeeId: 'ADP0428', name: 'Dinesh Kumar Sharma', mobile: '7986238034', emergencyPhone: '9418068804', email: 'dks241655@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-01-20', bloodGroup: 'A+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Renuka Reddy', teamName: 'Team Renu Reddy', employeeType: 'Intern', joiningDate: '2026-05-25', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Bhagwan Dass', motherName: 'Asha Rani', permanentAddress: 'Village Janauri Mohalla Goal', currentAddress: 'SBN Heaven Rajpurohit Estate', bankName: 'Punjab National Bank', bankAccount: '1190000107211977', bankIfsc: 'PUNB0119000' },
  { employeeId: 'ADP0164', name: 'Emmanuel Francis', mobile: '9188279934', emergencyPhone: '8714489934', email: 'manukur2002@gmail.com', companyEmail: 'francisemmanuel@adyapan.com', gender: 'Male', dob: '2002-09-17', bloodGroup: 'B+ve', department: 'Sales', designation: 'Team Leader', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Tolichowki, Hyderabad', fatherName: 'Francis K T', motherName: 'Kochuthresia K J', permanentAddress: 'Kumbalanghi, Cochin', currentAddress: 'Madhapur, Hyderabad', bankName: 'State Bank of India', bankAccount: '40358606573', bankIfsc: 'SBIN0070605' },
  { employeeId: 'ADP0183', name: 'G Raviteja Reddy', mobile: '7982192750', emergencyPhone: '9810293614', email: 'reddyraviteja157@gmail.com', companyEmail: 'raviteja@adyapan.com', gender: 'Male', dob: '2004-08-30', bloodGroup: 'B+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Pranathi', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Sheikpet, Hyderabad', fatherName: 'G Narayana Rao', motherName: 'G Menaka', permanentAddress: 'Mayur Vihar Phase 3, New Delhi', currentAddress: 'Manikonda, Hyderabad', bankName: 'UCO Bank', bankAccount: '18200110062609', bankIfsc: 'UCBA0001820' },
  { employeeId: 'ADP0184', name: 'Gulshan Kumar', mobile: '7654253873', email: 'gushan76542@gmail.com', companyEmail: 'gulshan@adyapan.com', gender: 'Male', dob: '2005-05-24', bloodGroup: 'O', department: 'IT', designation: 'App Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Tolichowki, Hyderabad', fatherName: 'Rajiv Ranjan Singh', motherName: 'Ranju Devi', permanentAddress: 'Harsiddhi', currentAddress: 'Central boy hostel', bankName: 'State Bank of India', bankAccount: '43044966020', bankIfsc: 'SBIN0013153' },
  { employeeId: 'NIL', name: 'Harimadhav S S', mobile: '6282479542', emergencyPhone: '8848943719', email: 'sanjukuzhivila@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-05-15', bloodGroup: 'A+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-06-11', workLocation: 'Hyderabad', fatherName: 'M Santhosh Kumar', motherName: 'Salini Santhosh', permanentAddress: 'Kuzhivila veedu kurakkanni varkala', currentAddress: 'Hyderabad', bankName: 'Central Bank of India', bankAccount: '3840161222', bankIfsc: 'CBIN0283310' },
  { employeeId: 'ADP0104', name: 'Harry Trikha', mobile: '8968732744', emergencyPhone: '9815519932', email: 'harrytrikha@gmail.com', companyEmail: 'harry@adyapan.com', gender: 'Female', dob: '2004-10-08', bloodGroup: 'A+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Manpreet Kaur', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Mr. Rajnish Trikha', motherName: 'Mrs. Mukti Trikha', permanentAddress: 'Jalandhar City, Punjab', currentAddress: 'Shaikpet, Hyderabad', bankName: 'State Bank of India', bankAccount: '41396823529', bankIfsc: 'SBIN0001288' },
  { employeeId: 'ADP0532', name: 'Ishan Abhinav', mobile: '8002986498', emergencyPhone: '9631097825', email: 'i.abhinav05@gmail.com', companyEmail: '', gender: 'Male', dob: '1998-06-05', bloodGroup: 'B+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Manpreet Kaur', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-06-12', workLocation: 'Hyderabad', fatherName: 'Bhola Nath', motherName: 'Kalyani Sinha', permanentAddress: 'Amarpali, Noida, Ghaziabad', currentAddress: 'Begumpet, Hyderabad', bankName: 'SBI', bankAccount: '41245781524', bankIfsc: 'SBIN0005226' },
  { employeeId: 'ADP0530', name: 'K.Charitha Reddy', mobile: '8688328499', emergencyPhone: '9603709100', email: 'charithareddykothapeta@gmail.com', companyEmail: 'charitha@adyapan.com', gender: 'Female', dob: '2004-08-25', bloodGroup: 'B+', department: 'HR', designation: 'HR Talent Acquisition', teamLeader: 'Nandini', teamName: 'HR', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Hyderabad', fatherName: 'K.Shanker Reddy', motherName: 'K.Amulya Reddy', permanentAddress: '8-3-169/60/423/A Borabanda, Hyderabad', currentAddress: '8-3-169/60/423/A', bankName: 'Central Bank of India', bankAccount: '5423789917', bankIfsc: 'CBIN0281644' },
  { employeeId: 'ADP0101', name: 'Kapish Bagde', mobile: '8007345286', email: 'kapishbagde2005@gmail.com', companyEmail: 'kapish@adyapan.com', gender: 'Male', dob: '2005-04-16', bloodGroup: 'A+', department: 'IT', designation: 'Java Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-02-15', workLocation: 'Hyderabad', fatherName: 'Narendra Bagde', motherName: 'Namrata Bagde', permanentAddress: 'Nandanvan', currentAddress: 'Shaikhpet', bankName: 'Bank of Baroda', bankAccount: '27628100004264', bankIfsc: 'BARB0NANNAG' },
  { employeeId: 'ADP0093', name: 'Komal Jangapalli', mobile: '8237203328', emergencyPhone: '7972639044', email: 'komal.jangapalli@gmail.com', companyEmail: 'komal@adyapan.com', gender: 'Female', dob: '2005-01-07', bloodGroup: 'B+ve', department: 'MBA', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-02-05', workLocation: 'Shaikhpet, Hyderabad', fatherName: 'Venkatesh Jangapalli', motherName: 'Rajitha Jangapalli', permanentAddress: 'Bhadrawati, Chandrapur, Maharashtra', currentAddress: 'Shaikhpet, Hyderabad', bankName: 'State Bank of India', bankAccount: '38777439838', bankIfsc: 'SBIN0004711' },
  { employeeId: 'ADP0069', name: 'Kore Pranathi', mobile: '9177637736', emergencyPhone: '9848995112', email: 'korepranathi0819@gmail.com', companyEmail: 'pranathi@adyapan.com', gender: 'Female', dob: '2004-10-08', bloodGroup: 'A Negative', department: 'Sales', designation: 'Team Leader', teamLeader: 'Kore Pranathi', teamName: 'Team Pranathi', employeeType: 'Full Time', joiningDate: '2026-01-19', workLocation: 'Shaikpet', fatherName: 'Kore Anjaiah', motherName: 'Kore Madhu Latha', permanentAddress: 'RaghavendraNagar, Nacharam, Hyderabad', currentAddress: 'RaghavendraNagar, Nacharam, Hyderabad', bankName: 'Bank of Baroda', bankAccount: '40310100009205', bankIfsc: 'BARB0NACHAR' },
  { employeeId: 'ADP0541', name: 'Kota Dinesh', mobile: '7386092130', emergencyPhone: '8066802838', email: 'kotadinesh205@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-05-03', bloodGroup: 'O+ve', department: 'ECE', designation: 'Community Development Intern', teamLeader: 'Renuka Reddy', teamName: 'Team Renu Reddy', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Kota Jeevan Rao', motherName: 'Kota Aruna Sri', permanentAddress: 'Sakhinetipalli, East Godavri, Andhra Pradesh', currentAddress: 'Hyderabad, Lingampalli', bankName: 'Union Bank', bankAccount: '260010100051223', bankIfsc: 'UBIN0826006' },
  { employeeId: 'ADP0191', name: 'M.Manikanta Lohith', mobile: '9121677329', emergencyPhone: '9294001463', email: 'lohithmamidi666@gmail.com', companyEmail: 'manikantalohith@adyapan.com', gender: 'Male', dob: '2005-04-11', bloodGroup: 'O+', department: 'Computer Science Engineering', designation: 'Community Development Intern', teamLeader: 'Renuka Reddy', teamName: 'Team Renu Reddy', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'M.Ratna Kishore', motherName: 'M.Tarangini', permanentAddress: 'Bhavanipuram, Vijayawada', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Union Bank', bankAccount: '777902010004173', bankIfsc: 'UBIN0577791' },
  { employeeId: 'ADP0105', name: 'Manpreet Kaur', mobile: '8427364900', email: 'manpreetsandhu65661@gmail.com', companyEmail: 'manpreet@adyapan.com', gender: 'Female', dob: '2005-01-18', bloodGroup: 'B Negative', department: 'Sales', designation: 'Team Leader', teamLeader: 'Manpreet Kaur', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Sukhwinder Singh', motherName: 'Jasbir Kaur', permanentAddress: 'Baba Bakala, Amritsar', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Canara Bank', bankAccount: '11011158593', bankIfsc: 'CNRB0006614' },
  { employeeId: 'ADP0168', name: 'Meet Patle', mobile: '9340084114', emergencyPhone: '9179453953', email: 'meetpatle25@gmail.com', companyEmail: 'meetpatle@adyapan.com', gender: 'Male', dob: '2004-06-25', bloodGroup: 'O+', department: 'IT', designation: 'UI Designer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Tekchand Patle', motherName: 'Anita Patle', permanentAddress: 'Sausar', currentAddress: 'Khajaguda, Hyderabad', bankName: 'Central Bank of India', bankAccount: '3166861674', bankIfsc: 'CBIN0283962' },
  { employeeId: 'ADP0192', name: 'MSri Satya Sai Manikanta', mobile: '8309835773', emergencyPhone: '8360535568', email: 'mamidisattisai204@gmail.com', companyEmail: 'sathyamani@adyapan.com', gender: 'Male', dob: '2002-01-07', bloodGroup: 'B+', department: 'IT', designation: 'Cyber Security', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Hyderabad', fatherName: 'Gopi', motherName: 'Naga Kumari', permanentAddress: 'West Godavari, Andhra Pradesh', currentAddress: 'Shaikpet, Manikonda, Hyderabad', bankName: 'Kotak Mahindra Bank', bankAccount: '3747801756', bankIfsc: 'KKBK0007887' },
  { employeeId: 'ADP0165', name: 'Naveen', mobile: '7425851343', emergencyPhone: '9646701343', email: 'navinmahala1256@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-05-17', bloodGroup: 'AB+', department: 'Sales', designation: 'Team Leader', teamLeader: 'Naveen', teamName: "Naveen's Team", employeeType: 'Intern', joiningDate: null, workLocation: 'Hyderabad', fatherName: 'Rajendra Mahala', motherName: 'Anita', permanentAddress: 'Dhadhot Khurd, Rajasthan', currentAddress: 'SBN Heaven, Raidurg', bankName: 'State Bank of India', bankAccount: '00000041387047908', bankIfsc: 'SBIN0050838' },
  { employeeId: 'ADP0190', name: 'Nilesh Arjun Lagad', mobile: '7758857244', emergencyPhone: '9177702765', email: 'lagadnilesh5@gmail.com', companyEmail: 'nileshlagad@adyapan.com', gender: 'Male', dob: '2002-06-01', bloodGroup: 'A+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-04-05', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Arjun', motherName: 'Jayshree', permanentAddress: 'Miraj Road, Ekata Nagar', currentAddress: 'Sangola, Solapur', bankName: 'State Bank of India', bankAccount: '41325571754', bankIfsc: 'SBIN0050838' },
  { employeeId: 'ADP0293', name: 'Nitesh Kumar', mobile: '9376696947', emergencyPhone: '9982340081', email: 'nitesh042005@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-04-06', bloodGroup: 'O+', department: 'Computer Application', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-04-29', workLocation: 'Hyderabad', fatherName: 'Ram Gopal', motherName: 'Sumitra Devi', permanentAddress: 'Parasrampura, Nawalgarh, Rajasthan', currentAddress: 'Al Hamra colony, Hyderabad', bankName: 'State Bank of India', bankAccount: '45106904934', bankIfsc: 'SBIN0032016' },
  { employeeId: 'ADP0502', name: 'P. Mohan Kumar', mobile: '8096337378', emergencyPhone: '8008317850', email: 'pmohankumar2003@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-02-08', bloodGroup: 'O+', department: 'BBA', designation: 'Community Development Intern', teamLeader: 'Renuka Reddy', teamName: 'Team Renu Reddy', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'P. Narasimhulu', motherName: 'P. Dhanalakshmi', permanentAddress: 'Pileru', currentAddress: 'Hyderabad', bankName: 'Bank of Baroda', bankAccount: '33250100013203', bankIfsc: 'BARB0PILERX' },
  { employeeId: 'ADP0103', name: 'Prabhjot Kaur', mobile: '8360725898', email: 'prabhjotkaur0656@gmail.com', companyEmail: 'prabhjotl@adyapan.com', gender: 'Female', dob: '2003-08-08', bloodGroup: 'O Positive', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Manpreet Kaur', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Paramjeet Singh', motherName: 'Preet Kaur', permanentAddress: 'Jalandhar City, Punjab', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Indian Overseas Bank', bankAccount: '3664010000002877', bankIfsc: 'IOBA0003664' },
  { employeeId: 'ADP0091', name: 'Puppala Sanithin', mobile: '8978250540', emergencyPhone: '9000167353', email: 'sainithinp04@gmail.com', companyEmail: 'sainithin@adyapan.com', gender: 'Male', dob: '2004-05-04', bloodGroup: 'O Positive', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Pranathi', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-01-25', workLocation: 'Shaikpet', fatherName: 'Puppala Mallesham', motherName: 'Puppala Sangeetha', permanentAddress: '1-4, Nerella, Dharmapuri, Jagityal', currentAddress: 'Narapally, Hyderabad', bankName: 'SBI', bankAccount: '44990379456', bankIfsc: 'SBIN0021652' },
  { employeeId: 'ADP0167', name: 'Raksha Shinde', mobile: '9175086665', emergencyPhone: '9860106665', email: 'rakshashinde2020@gmail.com', companyEmail: '', gender: 'Female', dob: '2003-08-04', bloodGroup: 'B+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Tolichowki, Hyderabad', fatherName: 'Uttam Shinde', motherName: 'Gayatri Shinde', permanentAddress: '30, Shivaji Nagar, Jalgaon', currentAddress: 'Al Hamara colony, Shaikpet, Hyderabad', bankName: 'Bank of India', bankAccount: '067018210001783', bankIfsc: 'BKID0000670' },
  { employeeId: 'ADP0123', name: 'Rupesh Kumar Rupak', mobile: '8292244709', emergencyPhone: '8340695064', email: 'rupeshrupak609@gmail.com', companyEmail: 'rupeshrupak@adyapan.com', gender: 'Male', dob: '2001-03-21', bloodGroup: 'O+', department: 'IT', designation: 'Team Leader', teamLeader: 'Rupesh Kumar Rupak', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-09', workLocation: 'Hyderabad', fatherName: 'Birendra Kumar Yadav', motherName: 'Ranju Devi', permanentAddress: 'Jamui, Bihar', currentAddress: 'Dmart, Shaikpet', bankName: 'Bank of Baroda', bankAccount: '40218100037081', bankIfsc: 'BARB0JEMUIX' },
  { employeeId: 'ADP0076', name: 'Sakshi', mobile: '8571060691', emergencyPhone: '7988814700', email: 'morsakshi06@gmail.com', companyEmail: 'sakshimor@adyapan.com', gender: 'Female', dob: '2001-08-06', bloodGroup: 'O Positive', department: 'Sales', designation: 'Team Leader', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-01-23', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Jasbir Moar', motherName: 'Sunita', permanentAddress: 'Narwana, Jind, Haryana', currentAddress: 'Al Hamra colony, Shaikpet, Hyderabad', bankName: 'State Bank of India', bankAccount: '41624875174', bankIfsc: 'SBIN0010003' },
  { employeeId: 'ADP0409', name: 'Simhadri Hima Bindu', mobile: '9392973566', emergencyPhone: '8639919179', email: 'himabindhusimhadri074@gmail.com', companyEmail: '', gender: 'Female', dob: '2003-10-09', bloodGroup: 'B', department: 'BCA', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-05-05', workLocation: 'Hyderabad', fatherName: 'Simhadri Ekambara Rao', motherName: 'Simhadri Aruna', permanentAddress: 'Kaikaluru', currentAddress: 'Kaikaluru', bankName: 'Union Bank', bankAccount: '033112010001082', bankIfsc: 'UBIN0803316' },
  { employeeId: 'ADP0137', name: 'Sneha Kasu', mobile: '6302231098', email: 'snehakasu21@gmail.com', companyEmail: 'snehakasu@adyapan.com', gender: 'Female', dob: '2003-09-21', bloodGroup: 'A Positive', department: 'MBA', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Kasu Satyanarayana Murthy', motherName: 'Kasu Meena', permanentAddress: 'Rajahmundry, Andhra Pradesh', currentAddress: 'Kondapur, Hyderabad', bankName: 'HDFC Bank', bankAccount: '50100767544942', bankIfsc: 'HDFC0000215' },
  { employeeId: 'ADP0463', name: 'Venkata Naga Saideep Koutarapu', mobile: '9100526820', emergencyPhone: '8179364178', email: 'sai.deep22aug@gmail.com', companyEmail: '', gender: 'Male', dob: '1999-08-22', bloodGroup: 'B+', department: 'MBA', designation: 'Community Development Intern', teamLeader: 'Pranathi', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-06-01', workLocation: 'Hyderabad', fatherName: 'Sreekanth Koutarapu', motherName: 'Prameela Koutarapu', permanentAddress: 'Ponnur, Guntur, Andhra Pradesh', currentAddress: 'Gachibowli, Hyderabad', bankName: 'Union Bank', bankAccount: '087912010000380', bankIfsc: 'UBIN0808792' },
  { employeeId: 'ADP0202', name: 'Vijay Raj', mobile: '8194976726', emergencyPhone: '7986383495', email: 'vraj23117@gmail.com', companyEmail: 'vijayraj@adyapan.com', gender: 'Male', dob: '2003-09-28', bloodGroup: 'B+', department: 'B.Tech(CSE)', designation: 'Community Development Intern', teamLeader: 'Naveen', teamName: "Naveen's Team", employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Hyderabad', fatherName: 'Kishore Kumar', motherName: 'Lalita Devi', permanentAddress: 'Phagwara, Punjab', currentAddress: 'Toli Chowki, Hyderabad', bankName: 'Jio Payments Bank', bankAccount: '002721711403628', bankIfsc: 'JIOP0000001' },
  { employeeId: 'ADP0203', name: 'Vinay Kumar', mobile: '8558877045', emergencyPhone: '7880591408', email: 'vinayrailkw@gmail.com', companyEmail: 'vinaykumar@adyapan.com', gender: 'Male', dob: '2003-08-14', bloodGroup: 'O+', department: 'IT', designation: 'Software Developer Intern', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Hyderabad', fatherName: 'Vinod Kumar', motherName: 'Dev Muni', permanentAddress: 'Nilmatha, Lucknow, Uttar Pradesh', currentAddress: 'Central Boys PG, Manikonda Road', bankName: 'Union Bank', bankAccount: '675502010011705', bankIfsc: 'UBIN0567558' },
  { employeeId: 'ADP0204', name: 'Yarramsetti Jagadeesh Babu', mobile: '9059116912', emergencyPhone: '9948143938', email: 'jagadeeshbabu659@gmail.com', companyEmail: 'jagadeeshbabu@adyapan.com', gender: 'Male', dob: '2005-02-07', bloodGroup: 'O Negative', department: 'IT', designation: 'Full Stack Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Tolichowki, Hyderabad', fatherName: 'Yarramsetti Satyanarayana', motherName: 'Yarramsetti Govardhana Kumari', permanentAddress: 'Tadepalligudem, West Godavari, Andhra Pradesh', currentAddress: 'Shaikpet, Hyderabad', bankName: 'HDFC', bankAccount: '50100684181670', bankIfsc: 'HDFC0002393' },
]

// Determine if an employee is a team leader
function isTeamLeader(emp) {
  const desig = emp.designation.toLowerCase()
  if (desig.includes('team lead') || desig.includes('team leader')) return true
  // Self-referencing teamLeader field means they lead the team
  const selfName = emp.name.toLowerCase().trim()
  const leaderName = (emp.teamLeader || '').toLowerCase().trim()
  if (leaderName && (selfName === leaderName || selfName.includes(leaderName) || leaderName.includes(selfName))) return true
  return false
}

// Normalize team name for matching
function normalizeTeamKey(teamName) {
  return (teamName || '').toLowerCase().replace(/[^a-z0-9]/g, '')
}

async function upsertUser(emp) {
  const mobile = emp.mobile.replace(/\D/g, '').slice(-10)
  const email = (emp.companyEmail && !['', 'NIL', 'NA', '-----'].includes(emp.companyEmail.trim()))
    ? emp.companyEmail.trim().toLowerCase()
    : emp.email.trim().toLowerCase()

  const role = isTeamLeader(emp) ? 'TEAM_LEADER' : 'SALES_MEMBER'

  let user = await prisma.user.findFirst({
    where: {
      OR: [
        { mobile },
        ...(emp.employeeId && emp.employeeId !== 'NIL' ? [{ employeeId: emp.employeeId }] : []),
        { email },
      ],
    },
  })

  const userData = {
    name: emp.name.trim(),
    email,
    mobile,
    employeeId: emp.employeeId !== 'NIL' ? emp.employeeId : null,
    designation: emp.designation.trim(),
    specialization: emp.department,
    joiningDate: emp.joiningDate ? new Date(emp.joiningDate) : null,
    role,
    isActive: true,
  }

  if (user) {
    user = await prisma.user.update({ where: { id: user.id }, data: userData })
  } else {
    user = await prisma.user.create({ data: userData })
  }
  return user
}

async function upsertProfile(user, emp) {
  const profileExists = await prisma.employeeProfile.findUnique({ where: { userId: user.id } })
  // Use the emergency/parent phone from the Google Form (fathers number).
  // Falls back to null for employees who entered NA/same number in the form.
  const emergencyPhone = emp.emergencyPhone
    ? emp.emergencyPhone.replace(/\D/g, '').slice(-10)
    : null
  const profileData = {
    userId: user.id,
    department: emp.department,
    dateOfBirth: emp.dob ? new Date(emp.dob) : null,
    gender: emp.gender,
    address: `Permanent: ${emp.permanentAddress} | Current: ${emp.currentAddress}`,
    emergencyContactName: `${emp.fatherName} / ${emp.motherName}`,
    emergencyContactPhone: emergencyPhone,
    bankName: emp.bankName,
    bankAccountNumber: emp.bankAccount,
    bankIfsc: emp.bankIfsc,
    notes: `Team: ${emp.teamName} | Team Leader: ${emp.teamLeader} | Type: ${emp.employeeType} | Location: ${emp.workLocation} | Blood Group: ${emp.bloodGroup}`,
    employmentType: emp.employeeType === 'Full Time' ? 'FULL_TIME' : 'INTERN',
    baseSalary: 0,
    updatedAt: new Date(),
  }
  if (profileExists) {
    await prisma.employeeProfile.update({ where: { userId: user.id }, data: profileData })
  } else {
    await prisma.employeeProfile.create({ data: { id: crypto.randomUUID(), ...profileData } })
  }
}

async function syncEmployees() {
  // Sort employees alphabetically
  const sorted = [...EMPLOYEES].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

  console.log(`\n🚀 Syncing ${sorted.length} employees to Supabase...\n`)
  let errors = 0

  // Phase 1: Process team leaders first to create teams
  const leaders = sorted.filter(isTeamLeader)
  const members = sorted.filter(emp => !isTeamLeader(emp))
  const teamMap = new Map() // normalizedTeamName → team record

  console.log(`  📋 Phase 1: Processing ${leaders.length} team leaders...\n`)

  for (const emp of leaders) {
    try {
      const user = await upsertUser(emp)
      // Create or find team for this leader
      let team = await prisma.team.findUnique({ where: { teamLeaderId: user.id } })
      if (team) {
        team = await prisma.team.update({ where: { id: team.id }, data: { name: emp.teamName.trim() } })
      } else {
        team = await prisma.team.create({
          data: { id: crypto.randomUUID(), name: emp.teamName.trim(), teamLeaderId: user.id, updatedAt: new Date() },
        })
      }
      // Assign team to leader
      await prisma.user.update({ where: { id: user.id }, data: { teamId: team.id } })
      teamMap.set(normalizeTeamKey(emp.teamName), team)
      await upsertProfile(user, emp)
      console.log(`  👑 ${emp.name} (${emp.employeeId}) → Team Leader of "${team.name}"`)
    } catch (err) {
      errors++
      console.error(`  ❌ Error for ${emp.name} (${emp.employeeId}): ${err.message}`)
    }
  }

  // Also load any pre-existing teams from DB into teamMap (covers Renuka, HR, etc.)
  const allDbTeams = await prisma.team.findMany({ select: { id: true, name: true } })
  for (const t of allDbTeams) {
    const key = normalizeTeamKey(t.name)
    if (!teamMap.has(key)) teamMap.set(key, t)
  }

  console.log(`\n  📋 Phase 2: Processing ${members.length} team members...\n`)

  for (const emp of members) {
    try {
      const user = await upsertUser(emp)
      // Find team by normalized team name (from this run + pre-existing DB teams)
      const teamKey = normalizeTeamKey(emp.teamName)
      const team = teamMap.get(teamKey)
      if (team) {
        await prisma.user.update({ where: { id: user.id }, data: { teamId: team.id } })
        console.log(`  ✅ ${emp.name} (${emp.employeeId}) → ${team.name}`)
      } else {
        console.warn(`  ⚠️  ${emp.name} (${emp.employeeId}) → No team matched for "${emp.teamName}"`)
      }
      await upsertProfile(user, emp)
    } catch (err) {
      errors++
      console.error(`  ❌ Error for ${emp.name} (${emp.employeeId}): ${err.message}`)
    }
  }

  const [teamCount, employeeCount] = await Promise.all([
    prisma.team.count(),
    prisma.user.count({ where: { role: { in: ['TEAM_LEADER', 'SALES_MEMBER'] } } }),
  ])

  console.log(`\n📊 Summary:`)
  console.log(`   Total employees: ${sorted.length}`)
  console.log(`   Team leaders:    ${leaders.length}`)
  console.log(`   Team members:    ${members.length}`)
  console.log(`   Errors:          ${errors}`)
  console.log(`   DB teams:        ${teamCount}`)
  console.log(`   DB employees:    ${employeeCount}`)
  console.log(`\n✅ Sync complete!\n`)
  await prisma.$disconnect()
}

syncEmployees().catch(async (err) => {
  console.error('Fatal error:', err)
  await prisma.$disconnect()
  process.exit(1)
})
