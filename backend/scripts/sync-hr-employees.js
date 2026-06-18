/**
 * Sync employee onboarding data to Supabase HR portal
 * Run: node backend/scripts/sync-hr-employees.js
 * 
 * Stores data in:
 *   - User model (name, email, mobile, role, employeeId, designation, joiningDate)
 *   - EmployeeProfile model (department, dob, gender, address, bankDetails, etc.)
 */
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })

const { PrismaClient } = require('@prisma/client')
const crypto = require('crypto')

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
})

const EMPLOYEES = [
  { employeeId: 'ADP0165', name: 'NAVEEN', mobile: '7425851343', email: 'navinmahala1256@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-05-17', bloodGroup: 'AB+', department: 'Sales', designation: 'Community Development Intern', teamLeader: '', teamName: "Naveen's Team", employeeType: 'Intern', joiningDate: null, workLocation: 'Hyderabad', fatherName: 'Rajendra Mahala', motherName: 'Anita', permanentAddress: 'Dhadhot Khurd, Rajasthan', currentAddress: 'Sbn Heaven, Raidurg', bankName: 'State Bank of India', bankAccount: '00000041387047908', bankIfsc: 'SBIN0050838' },
  { employeeId: 'ADP0177', name: 'Ashish Kumar', mobile: '6350208004', email: 'ashishjat593@gmail.com', companyEmail: 'adyapan@gmail.com', gender: 'Male', dob: '2004-01-04', bloodGroup: 'O+', department: 'Btech CSE', designation: 'Community development intern', teamLeader: 'Naveen', teamName: "Naveen's Team", employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Mahesh Kumar', motherName: 'Suman Devi', permanentAddress: 'Jakhal, Jhunjhunu, Rajasthan', currentAddress: 'SBN Heaven, Raidurg, Hyderabad', bankName: 'State Bank of India', bankAccount: '40995865612', bankIfsc: 'SBIN0032223' },
  { employeeId: 'ADP0409', name: 'Simhadri Hima Bindu', mobile: '9392973566', email: 'himabindhusimhadri074@gmail.com', companyEmail: '', gender: 'Female', dob: '2003-10-09', bloodGroup: 'B', department: 'BCA', designation: 'Community development intern', teamLeader: 'Sakshi', teamName: 'Sakshi', employeeType: 'Intern', joiningDate: '2026-05-05', workLocation: 'Hyderabad', fatherName: 'Simhadri Ekambara rao', motherName: 'Simhadri Aruna', permanentAddress: 'kaikaluru', currentAddress: 'kaikaluru', bankName: 'Union Bank', bankAccount: '033112010001082', bankIfsc: 'UBIN0803316' },
  { employeeId: 'ADP0184', name: 'Gulshan Kumar', mobile: '7654253873', email: 'gushan76542@gmail.com', companyEmail: 'gulshan@adyapan.com', gender: 'Male', dob: '2005-05-24', bloodGroup: 'O', department: 'IT', designation: 'App Developer', teamLeader: 'Rupesh Kumar Rupak', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Tolichowki Hyderabad', fatherName: 'Rajiv Ranjan Singh', motherName: 'Ranju Devi', permanentAddress: 'Harsiddhi', currentAddress: 'Central boy hostel', bankName: 'State Bank of India', bankAccount: '43044966020', bankIfsc: 'SBIN0013153' },
  { employeeId: 'ADP0241', name: 'Chaitanya Bhagwat Darekar', mobile: '8010048442', email: 'darekarchaitanya50@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-02-01', bloodGroup: 'AB+', department: 'B-Tech(CSE)', designation: 'Community Development Intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-05-05', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Bhagwat Darekar', motherName: 'Kavita Darekar', permanentAddress: 'AT-Chincholirao, Latur, Maharashtra', currentAddress: 'Shaikhpet, Hyderabad', bankName: 'State bank Of India', bankAccount: '41081722073', bankIfsc: 'SBIN0006303' },
  { employeeId: 'ADP0485', name: 'Anshikha Paul', mobile: '7980462904', email: 'anshikhapaulofficial@gmail.com', companyEmail: '', gender: 'Female', dob: '2001-10-08', bloodGroup: 'AB+', department: 'Sales and Marketing', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-06-01', workLocation: 'Shaikpet, Hyderabad', fatherName: 'Tarun Paul', motherName: 'Arundhati Paul', permanentAddress: '11, DUM DUM ROAD, KOLKATA', currentAddress: 'Manikonda, Hyderabad', bankName: 'Bank of Baroda', bankAccount: '34750100009920', bankIfsc: 'BARB0JESSOR' },
  { employeeId: 'ADP0463', name: 'Venkata Naga Saideep Koutarapu', mobile: '9100526820', email: 'sai.deep22aug@gmail.com', companyEmail: '', gender: 'Male', dob: '1999-08-22', bloodGroup: 'B+', department: 'MBA', designation: 'Community development intern', teamLeader: 'Pranathi', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-06-01', workLocation: 'Hyderabad', fatherName: 'Sreekanth Koutarapu', motherName: 'Prameela Koutarapu', permanentAddress: 'Ponnur, Guntur, Andhra Pradesh', currentAddress: 'Gachibowli, Hyderabad', bankName: 'Union Bank', bankAccount: '087912010000380', bankIfsc: 'UBIN0808792' },
  { employeeId: 'ADP0202', name: 'Vijay Raj', mobile: '8194976726', email: 'vraj23117@gmail.com', companyEmail: 'vijayraj@adyapan.com', gender: 'Male', dob: '2003-09-28', bloodGroup: 'B+', department: 'B.tech(CSE)', designation: 'Community development intern', teamLeader: 'Naveen Mahala', teamName: "Naveen's team", employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Hyderabad', fatherName: 'Kishore Kumar', motherName: 'Lalita Devi', permanentAddress: 'Phagwara, Punjab', currentAddress: 'Toli Chowki, Hyderabad', bankName: 'JIO PAYMENTS BANK', bankAccount: '002721711403628', bankIfsc: 'JIOP0000001' },
  { employeeId: 'ADP0101', name: 'Kapish Bagde', mobile: '8007345286', email: 'kapishbagde2005@gmail.com', companyEmail: 'kapish@adyapan.com', gender: 'Male', dob: '2005-04-16', bloodGroup: 'A+', department: 'IT', designation: 'Java Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-02-15', workLocation: 'Hyderabad', fatherName: 'Narendra Bagde', motherName: 'Namrata Bagde', permanentAddress: 'Nandanvan', currentAddress: 'Shaikhpeth', bankName: 'Bank of Baroda', bankAccount: '27628100004264', bankIfsc: 'BARB0NANNAG' },
  { employeeId: 'ADP0105', name: 'Manpreet Kaur', mobile: '8427364900', email: 'manpreetsandhu65661@gmail.com', companyEmail: 'manpreet@adyapan.com', gender: 'Female', dob: '2005-01-18', bloodGroup: 'B negative', department: 'Sales', designation: 'Team Leader', teamLeader: 'Na', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Sukhwinder Singh', motherName: 'Jasbir Kaur', permanentAddress: 'Baba Bakala, Amritsar', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Canara Bank', bankAccount: '11011158593', bankIfsc: 'CNRB0006614' },
  { employeeId: 'ADP0104', name: 'Harry Trikha', mobile: '8968732744', email: 'harrytrikha@gmail.com', companyEmail: 'harry@adyapan.com', gender: 'Female', dob: '2004-10-08', bloodGroup: 'A+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'NA', teamName: 'NA', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Mr. Rajnish Trikha', motherName: 'Mrs. Mukti Trikha', permanentAddress: 'jalandhar city, punjab', currentAddress: 'Shaikpet, Hyderabad', bankName: 'State Bank Of India', bankAccount: '41396823529', bankIfsc: 'SBIN0001288' },
  { employeeId: 'ADP0541', name: 'KOTA DINESH', mobile: '7386092130', email: 'kotadinesh205@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-05-03', bloodGroup: 'O+ve', department: 'ECE', designation: 'Community development intern', teamLeader: 'Renuka reddy', teamName: 'Renu reddy', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Sattva magnus, Hyderabad', fatherName: 'KOTA JEEVAN RAO', motherName: 'KOTA ARUNA SRI', permanentAddress: 'SAKHINETIPALLI, EAST GODAVRI, ANDHRA PRADESH', currentAddress: 'HYDERABAD, LINGAMPALLI', bankName: 'UNION BANK', bankAccount: '260010100051223', bankIfsc: 'UBIN0826006' },
  { employeeId: 'ADP0203', name: 'Vinay Kumar', mobile: '8558877045', email: 'vinayrailkw@gmail.com', companyEmail: 'vinaykumar@adyapan.com', gender: 'Male', dob: '2003-08-14', bloodGroup: 'O+', department: 'ITT', designation: 'SOFTWARE DEVELOPER INTERN', teamLeader: 'Rupesh', teamName: 'Tech Rupesh', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'HYDERABAD', fatherName: 'Vinod Kumar', motherName: 'Dev Muni', permanentAddress: 'nilmatha, lucknow, Uttar Pradesh', currentAddress: 'central boys pg manikonda road', bankName: 'Union Bank', bankAccount: '675502010011705', bankIfsc: 'UBIN0567558' },
  { employeeId: 'ADP0069', name: 'KORE PRANATHI', mobile: '9177637736', email: 'korepranathi0819@gmail.com', companyEmail: 'pranathi@adyapan.com', gender: 'Female', dob: '2004-10-08', bloodGroup: 'A Negative', department: 'Sales', designation: 'Team Lead', teamLeader: 'KORE PRANATHI', teamName: 'Team Pranathi', employeeType: 'Full Time', joiningDate: '2026-01-19', workLocation: 'Shaikpet', fatherName: 'KORE ANJAIAH', motherName: 'KORE MADHU LATHA', permanentAddress: 'RaghavendraNagar, Nacharam, Hyderabad', currentAddress: 'RaghavendraNagar, Nacharam, Hyderabad', bankName: 'Bank of Baroda', bankAccount: '40310100009205', bankIfsc: 'BARB0NACHAR' },
  { employeeId: 'ADP0093', name: 'Komal Jangapalli', mobile: '8237203328', email: 'komal.jangapalli@gmail.com', companyEmail: 'komal@adyapan.com', gender: 'Female', dob: '2005-01-07', bloodGroup: 'B +ve', department: 'MBA CORE', designation: 'Community development intern', teamLeader: 'Emmanuel', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-02-05', workLocation: 'Shaikhpet Hyderabad', fatherName: 'Venkatesh Jangapalli', motherName: 'Rajitha Jangapalli', permanentAddress: 'Bhadrawati dis Chandrapur Maharashtra', currentAddress: 'Shaikhpet Hyderabad', bankName: 'State Bank of India', bankAccount: '38777439838', bankIfsc: 'SBIN0004711' },
  { employeeId: 'ADP0190', name: 'Nilesh Arjun Lagad', mobile: '7758857244', email: 'lagadnilesh5@gmail.com', companyEmail: 'nileshlagad@adyapan.com', gender: 'Male', dob: '2002-06-01', bloodGroup: 'A+', department: 'Sale Department', designation: 'Community development intern', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-04-05', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Arjun', motherName: 'Jayshree', permanentAddress: 'Miraj Road, Ekata Nagar', currentAddress: 'Sangola, Solapur', bankName: 'State Bank Of India', bankAccount: '41325571754', bankIfsc: 'SBIN0050838' },
  { employeeId: 'ADP0167', name: 'Raksha Shinde', mobile: '9175086665', email: 'rakshashinde2020@gmail.com', companyEmail: '', gender: 'Female', dob: '2003-08-04', bloodGroup: 'B+', department: 'Sales', designation: 'Community development intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Tolichowki Hyderabad', fatherName: 'Uttam Shinde', motherName: 'Gayatri Shinde', permanentAddress: '30, Shivaji Nagar, Jalgaon', currentAddress: 'AL Hamara colony, shaikh peth, Hyderabad', bankName: 'BANK OF INDIA', bankAccount: '067018210001783', bankIfsc: 'BKID0000670' },
  { employeeId: 'ADP0103', name: 'Prabhjot kaur', mobile: '8360725898', email: 'prabhjotkaur0656@gmail.com', companyEmail: 'prabhjotl@adyapan.com', gender: 'Female', dob: '2003-08-08', bloodGroup: 'O positive', department: 'Sales and marketing', designation: 'Community development intern', teamLeader: 'NA', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-02-16', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Paramjeet Singh', motherName: 'Preet kaur', permanentAddress: 'Jalandhar City, Punjab', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Indian overseas Bank', bankAccount: '3664010000002877', bankIfsc: 'IOBA0003664' },
  { employeeId: 'ADP0076', name: 'Sakshi', mobile: '8571060691', email: 'morsakshi06@gmail.com', companyEmail: 'sakshimor@adyapan.com', gender: 'Female', dob: '2001-08-06', bloodGroup: 'O Positive', department: 'Sales', designation: 'Team Leader', teamLeader: 'Sakshi', teamName: 'Team Sakshi', employeeType: 'Intern', joiningDate: '2026-01-23', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'Jasbir Moar', motherName: 'Sunita', permanentAddress: 'Narwana, Jind, Haryana', currentAddress: 'Al Hamra colony shaikpet Hyderabad', bankName: 'State Bank of India', bankAccount: '41624875174', bankIfsc: 'SBIN0010003' },
  { employeeId: 'NIL', name: 'Harimadhav S S', mobile: '6282479542', email: 'sanjukuzhivila@gmail.com', companyEmail: 'NIL', gender: 'Male', dob: '2004-05-15', bloodGroup: 'A+', department: 'Sales', designation: 'Community development intern', teamLeader: 'Emmanuel Francis', teamName: 'Emmanuel', employeeType: 'Intern', joiningDate: '2026-06-11', workLocation: 'Hyderabad', fatherName: 'M Santhosh Kumar', motherName: 'Salini Santhosh', permanentAddress: 'Kuzhivila veedu kurakkanni varkala', currentAddress: 'Hyderabad', bankName: 'Central Bank of India', bankAccount: '3840161222', bankIfsc: 'CBIN0283310' },
  { employeeId: 'ADP0204', name: 'YARRAMSETTI JAGADEESH BABU', mobile: '9059116912', email: 'jagadeeshbabu659@gmail.com', companyEmail: 'jagadeeshbabu@adyapan.com', gender: 'Male', dob: '2005-02-07', bloodGroup: 'O negative', department: 'IT', designation: 'Full Stack Developer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Tolichowiki, Hyderabad', fatherName: 'YARRAMSETTI SATYANARAYANA', motherName: 'YARRAMSETTI GOVARDHANA KUMARI', permanentAddress: 'Tadepalligudem, West godavari, Andhra pradesh', currentAddress: 'Shaikpet, Hyderabad', bankName: 'HDFC', bankAccount: '50100684181670', bankIfsc: 'HDFC0002393' },
  { employeeId: 'ADP0183', name: 'G Raviteja Reddy', mobile: '7982192750', email: 'reddyraviteja157@gmail.com', companyEmail: 'raviteja@adyapan.com', gender: 'Male', dob: '2004-08-30', bloodGroup: 'B+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Pranathi', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Sheikpet, Hyderabad', fatherName: 'G Narayana Rao', motherName: 'G Menaka', permanentAddress: 'Mayur Vihar Phase 3, New Delhi', currentAddress: 'Manikonda, Hyderabad', bankName: 'UCO BANK', bankAccount: '18200110062609', bankIfsc: 'UCBA0001820' },
  { employeeId: 'ADY0182', name: 'Chello Sailesh Sai', mobile: '7842467679', email: 'chellosaileshsai@gmail.com', companyEmail: 'saileshsai@adyapan.com', gender: 'Male', dob: '2004-04-17', bloodGroup: 'B+', department: 'IT', designation: 'Software Developer', teamLeader: 'Rupesh', teamName: 'TEAM RUPESH', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Shaikpet, Hyderabad', fatherName: 'Chello Veerababu', motherName: 'Chello Venkateshwari', permanentAddress: 'Surya nagar, Alwal, Hyderabad', currentAddress: 'Surya nagar, Alwal, Hyderabad', bankName: 'SBI', bankAccount: '44161335899', bankIfsc: 'SBIN0014675' },
  { employeeId: 'ADP0123', name: 'Rupesh Kumar Rupak', mobile: '8292244709', email: 'rupeshrupak609@gmail.com', companyEmail: 'rupeshrupak@adyapan.com', gender: 'Male', dob: '2001-03-21', bloodGroup: 'O+', department: 'IT', designation: 'Software developer', teamLeader: 'Rupesh', teamName: 'Team Rupesh', employeeType: 'Intern', joiningDate: '2026-03-09', workLocation: 'Hyderabad', fatherName: 'Birendra Kumar yadav', motherName: 'Ranju devi', permanentAddress: 'Jamui, Bihar', currentAddress: 'Dmart shakepet', bankName: 'Bank of Baroda', bankAccount: '40218100037081', bankIfsc: 'BARB0JEMUIX' },
  { employeeId: 'ADP0091', name: 'PUPPALA SANITHIN', mobile: '8978250540', email: 'sainithinp04@gmail.com', companyEmail: 'sainithin@adyapan.com', gender: 'Male', dob: '2004-05-04', bloodGroup: 'O Positive', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Pranathi.K', teamName: 'Team Pranathi', employeeType: 'Intern', joiningDate: '2026-01-25', workLocation: 'Shaikpet', fatherName: 'Puppala Mallesham', motherName: 'Puppala Sangeetha', permanentAddress: '1-4, Nerella, Dharmapuri, Jagityal', currentAddress: 'Narapally, Hyderabad', bankName: 'SBI', bankAccount: '44990379456', bankIfsc: 'SBIN0021652' },
  { employeeId: 'ADP0502', name: 'P. Mohan kumar', mobile: '8096337378', email: 'pmohankumar2003@gmail.com', companyEmail: '', gender: 'Male', dob: '2004-02-08', bloodGroup: 'O+ positive', department: 'BBA', designation: 'Community development intern', teamLeader: 'Renuka', teamName: 'Renu reddy', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'P. Narasimhulu', motherName: 'P. Dhanalakshmi', permanentAddress: 'Pileru', currentAddress: 'Hyderabad', bankName: 'Bank Of Baroda', bankAccount: '33250100013203', bankIfsc: 'BARB0PILERX' },
  { employeeId: 'ADP0293', name: 'Nitesh kumar', mobile: '9376696947', email: 'nitesh042005@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-04-06', bloodGroup: 'O+', department: 'Computer Application', designation: 'Community development intern', teamLeader: 'Mrs. Sakshi moar', teamName: 'Team sakshi', employeeType: 'Intern', joiningDate: '2026-04-29', workLocation: 'Hyderabad', fatherName: 'Ram gopal', motherName: 'Sumitra devi', permanentAddress: 'Parasrampura, Nawalgarh, rajasthan', currentAddress: 'Al Hamra colony, Hyderabad', bankName: 'State Bank of India', bankAccount: '45106904934', bankIfsc: 'SBIN0032016' },
  { employeeId: 'ADP0282', name: 'Anuj yogi', mobile: '9079002921', email: 'anujyogi893@gmail.com', companyEmail: '', gender: 'Male', dob: '2005-07-24', bloodGroup: 'B+', department: 'Computer science', designation: 'Community development intern', teamLeader: 'Sakshi mor', teamName: 'Team sakshi', employeeType: 'Intern', joiningDate: '2026-04-29', workLocation: 'Hyderabad', fatherName: 'Dinesh kumar', motherName: 'Suman', permanentAddress: 'Parasrampura, nawalgarh, rajasthan', currentAddress: 'Gravity boy hostel, hyderabad', bankName: 'Punjab National Bank', bankAccount: '7293001700008771', bankIfsc: 'PUNB0729300' },
  { employeeId: 'ADP0532', name: 'Ishan Abhinav', mobile: '8002986498', email: 'i.abhinav05@gmail.com', companyEmail: '', gender: 'Male', dob: '1998-06-05', bloodGroup: 'B+', department: 'Sales', designation: 'Community Development Intern', teamLeader: 'Na', teamName: 'Punjab', employeeType: 'Intern', joiningDate: '2026-06-12', workLocation: 'Hyderabad', fatherName: 'Bhola Nath', motherName: 'Kalyani Sinha', permanentAddress: 'Amarpali, Noida, Ghaziabad', currentAddress: 'Begumpet, Hyderabad', bankName: 'SBI', bankAccount: '41245781524', bankIfsc: 'SBIN0005226' },
  { employeeId: 'ADP0428', name: 'DINESH KUMAR SHARMA', mobile: '7986238034', email: 'dks241655@gmail.com', companyEmail: 'NA', gender: 'Male', dob: '2005-01-20', bloodGroup: 'A+', department: 'SALES DEPARTMENT', designation: 'COMMUNITY DEVELOPMENT INTERN', teamLeader: 'RENUKA REDDY', teamName: 'RENU REDDY', employeeType: 'Intern', joiningDate: '2026-05-25', workLocation: 'Sattva Magnus, Hyderabad', fatherName: 'BHAGWAN DASS', motherName: 'ASHA RANI', permanentAddress: 'village janauri mohalla goal', currentAddress: 'SBN HEAVEN RAJPUROHIT ESTATE', bankName: 'PUNJAB NATIONAL BANK', bankAccount: '1190000107211977', bankIfsc: 'PUNB0119000' },
  { employeeId: 'ADP0191', name: 'M.Manikanta Lohith', mobile: '9121677329', email: 'lohithmamidi666@gmail.com', companyEmail: 'manikantalohith@adyapan.com', gender: 'Male', dob: '2005-04-11', bloodGroup: '0+', department: 'Computer Science Engineering', designation: 'Community Development Intern', teamLeader: 'Renuka', teamName: 'Team Renu Reddy', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'M.Ratna Kishore', motherName: 'M.Tarangini', permanentAddress: 'Bhavanipuram, Vijayawada', currentAddress: 'Shaikpet, Hyderabad', bankName: 'Union bank', bankAccount: '777902010004173', bankIfsc: 'UBIN0577791' },
  { employeeId: 'ADP0530', name: 'k.Charitha Reddy', mobile: '8688328499', email: 'charithareddykothapeta@gmail.com', companyEmail: 'Charitha@adyapan.com', gender: 'Female', dob: '2004-08-25', bloodGroup: 'B+', department: 'HR', designation: 'HR TALENT AQUISITION', teamLeader: 'Nandini', teamName: 'HR', employeeType: 'Intern', joiningDate: '2026-06-10', workLocation: 'Hyderabad', fatherName: 'K.Shanker Reddy', motherName: 'K.Amulya Reddy', permanentAddress: '8-3-169/60/423/A Borabanda, Hyderabad', currentAddress: '8-3-169/60/423/A', bankName: 'Central Bank of India', bankAccount: '5423789917', bankIfsc: 'CBIN0281644' },
  { employeeId: 'ADP0137', name: 'Sneha Kasu', mobile: '6302231098', email: 'snehakasu21@gmail.com', companyEmail: 'snehakasu@adyapan.com', gender: 'Female', dob: '2003-09-21', bloodGroup: 'A Positive', department: 'MBA in Marketing & Operations', designation: 'Community Development Intern', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Kasu Satyanarayana Murthy', motherName: 'Kasu Meena', permanentAddress: 'Rajahmundry, Andhra Pradesh', currentAddress: 'Kondapur, Hyderabad', bankName: 'HDFC BANK', bankAccount: '50100767544942', bankIfsc: 'HDFC0000215' },
  { employeeId: 'ADP0164', name: 'EMMANUEL FRANCIS', mobile: '9188279934', email: 'manukur2002@gmail.com', companyEmail: 'francisemmanuel@adyapan.com', gender: 'Male', dob: '2002-09-17', bloodGroup: 'B+ve', department: 'Sales', designation: 'Community Development Intern (Team Lead)', teamLeader: 'Emmanuel Francis', teamName: 'Team Emmanuel', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Tolichowki, Hyderabad', fatherName: 'Francis K T', motherName: 'Kochuthresia K J', permanentAddress: 'Kumbalanghi, Cochin', currentAddress: 'Madhapur, Hyderabad', bankName: 'STATE BANK OF INDIA', bankAccount: '40358606573', bankIfsc: 'SBIN0070605' },
  { employeeId: 'ADP0168', name: 'Meet Patle', mobile: '9340084114', email: 'meetpatle25@gmail.com', companyEmail: 'meetpatle@adyapan.com', gender: 'Male', dob: '2004-06-25', bloodGroup: 'O+', department: 'IT', designation: 'UI Designer', teamLeader: 'Rupesh', teamName: 'Tech Team', employeeType: 'Intern', joiningDate: '2026-03-30', workLocation: 'Hyderabad', fatherName: 'Tekchand Patle', motherName: 'Anita Patle', permanentAddress: 'Sausar', currentAddress: 'Khajaguda, Hyderabad', bankName: 'CENTRAL BANK OF INDIA', bankAccount: '3166861674', bankIfsc: 'CBINO283962' },
  { employeeId: 'ADP0417', name: 'Abbu Veena', mobile: '6300745565', email: 'veenaveena43153@gmail.com', companyEmail: 'veenaveena43153@gmail.com', gender: 'Female', dob: '2001-10-07', bloodGroup: 'O+', department: 'HR', designation: 'HR TALENT AQUISTION', teamLeader: 'Nandini', teamName: 'HR', employeeType: 'Intern', joiningDate: '2026-05-14', workLocation: 'Hyderabad', fatherName: 'Abbu Nageshwar rao', motherName: 'Abbu Janakamma', permanentAddress: '1-43, Allapalli, Kothagudem', currentAddress: '1-43, Allapalli, Kothagudem', bankName: 'HDFC', bankAccount: '59102222444468', bankIfsc: 'HDFC0000864' },
  { employeeId: 'ADP0192', name: 'MSri Satya Sai Manikanta', mobile: '8309835773', email: 'mamidisattisai204@gmail.com', companyEmail: 'sathyamani@adyapan.com', gender: 'Male', dob: '2002-01-07', bloodGroup: 'B+', department: 'IT', designation: 'Cyber security', teamLeader: 'Rupesh', teamName: 'Team rupesh', employeeType: 'Intern', joiningDate: '2026-03-25', workLocation: 'Hyderabad', fatherName: 'Gopi', motherName: 'Naga Kumari', permanentAddress: 'west godavari, Andhra pradesh', currentAddress: 'sheikh pet, manikonda, HYDERABAD', bankName: 'Kotak mahendar bank', bankAccount: '3747801756', bankIfsc: 'KKBK0007887' },
]


async function syncEmployees() {
  console.log(`\n🚀 Syncing ${EMPLOYEES.length} employees to Supabase...\n`)
  let created = 0, updated = 0, errors = 0

  for (const emp of EMPLOYEES) {
    try {
      const mobile = emp.mobile.replace(/\D/g, '').slice(-10)
      const email = (emp.companyEmail && !['', 'NIL', 'NA', '-----'].includes(emp.companyEmail.trim()))
        ? emp.companyEmail.trim().toLowerCase()
        : emp.email.trim().toLowerCase()

      const isTeamLead = emp.designation.toLowerCase().includes('team lead') || emp.designation.toLowerCase().includes('team leader')
      const role = isTeamLead ? 'TEAM_LEADER' : 'SALES_MEMBER'

      // Try to find existing user by employeeId or email
      let user = await prisma.user.findFirst({
        where: { OR: [{ employeeId: emp.employeeId }, { email }] },
      })

      const userData = {
        name: emp.name.trim(),
        email,
        mobile,
        employeeId: emp.employeeId,
        designation: emp.designation.trim(),
        specialization: emp.department,
        joiningDate: emp.joiningDate ? new Date(emp.joiningDate) : null,
        role,
        isActive: true,
      }

      if (user) {
        user = await prisma.user.update({ where: { id: user.id }, data: userData })
        updated++
      } else {
        user = await prisma.user.create({ data: userData })
        created++
      }

      // Upsert EmployeeProfile with extra details
      const profileExists = await prisma.employeeProfile.findUnique({ where: { userId: user.id } })
      const profileData = {
        userId: user.id,
        department: emp.department,
        dateOfBirth: emp.dob ? new Date(emp.dob) : null,
        gender: emp.gender,
        address: `Permanent: ${emp.permanentAddress} | Current: ${emp.currentAddress}`,
        emergencyContactName: `${emp.fatherName} / ${emp.motherName}`,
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
        await prisma.employeeProfile.create({
          data: { id: crypto.randomUUID(), ...profileData },
        })
      }

      console.log(`  ${user ? '✅ Updated' : '✨ Created'}: ${emp.name} (${emp.employeeId})`)
    } catch (err) {
      errors++
      console.error(`  ❌ Error for ${emp.name} (${emp.employeeId}): ${err.message}`)
    }
  }

  console.log(`\n📊 Summary:`)
  console.log(`   Created: ${created}`)
  console.log(`   Updated: ${updated}`)
  console.log(`   Errors:  ${errors}`)
  console.log(`\n✅ Sync complete!\n`)
  await prisma.$disconnect()
}

syncEmployees().catch(console.error)
