/**
 * Sync employee document links from onboarding CSV to EmployeeDocument table
 * Run: node backend/scripts/sync-hr-documents.js
 *
 * Documents synced per employee (when available):
 *   10th Certificate, 12th Certificate, Last Semester Marksheet,
 *   Passport Photo, Aadhar Card, PAN Card, Driving License, Passport,
 *   Resume, Offer Letter
 */
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') })
const { PrismaClient } = require('@prisma/client')
const crypto = require('crypto')

const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
})

// Helper: extract clean Google Drive URL from form URL
function driveUrl(raw) {
  if (!raw || raw.trim() === '') return null
  const m = raw.match(/[?&]id=([\w-]+)/) || raw.match(/\/d\/([\w-]+)/)
  if (m) return `https://drive.google.com/file/d/${m[1]}/view`
  return raw.trim()
}

// All employee documents extracted from the onboarding CSV
const EMPLOYEE_DOCS = [
  {
    mobile: '7425851343', employeeId: 'ADP0165', name: 'NAVEEN',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1v7e32h_AVLnWLS5-Vu_N8xwrZ51cJ33C'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1DYpok45GWkN0xqK1aikQ-64ocYhfvGQ3'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1iyaEsRLDwc5WLB63f91AcmokF48fOhvK'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1gCklsieqqAe0nyy_TGwGlntBvtaBGSVZ'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=10eREECS83a5Rbfy_BISqlX38c2Jg1b9_'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1huS3CO8q2U4Y2_iIZlnnk8bW6Asx1Wt8'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1m6WyYJ59FuYRSwY9jcbMaDG7kpIbs0bX'),
    },
  },
  {
    mobile: '6350208004', employeeId: 'ADP0177', name: 'Ashish Kumar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1qvpnsqLQj712d3zcXiMzCM5TbmqFgcDy'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1RpOUG_RDduz2o5IRrtMJV-47GL2wBppo'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1dXk82ab0o69fYW4WBNtk0FdUCietqJ0O'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ymvRp0JoieKsvbtzdNxS9CduwBWXy_Jx'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18cmWI19dIp61YVE8WnVSFTpJQuHi6mY5'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1p7VDeEnVVgFOUb4OCu-69n1h-vdYkwAv'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1mSQzsl5cpVtxZdtEFd9fUzue68LaJoGO'),
    },
  },
  {
    mobile: '9392973566', employeeId: 'ADP0409', name: 'Simhadri Hima Bindu',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18IRjtcW0lCQoEhzbLe7H4MjsgONUaBrV'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1z3OuqGARyvz9dsrbHnGII-PtExu7S7g1'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1g_XeWK2fP5cPy9YkjPK8l0Li674me2Y7'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13VYmajFnJPNeK3tZJaDJRbNYNFP5kH8y'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KBDnTe1SZGrfZYq-kgVSXN3654C7RNCm'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1rsgfB4wZrFrkdYSKvKj5piqz5X82xBaA'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1fz5ZuPUUvUOYTztF9IsRPKmSXOJAEUAm'),
    },
  },
  {
    mobile: '7654253873', employeeId: 'ADP0184', name: 'Gulshan Kumar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1d-b3lFSY4Wgfustb6QrWxcte4D7xpuem'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ETI_k0yT_pg8i5wsjd0ff_-Scm0Xb0fe'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1TmRmRGx_xichdovcK1Vdu7DlUC9Kzgrc'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1rTcKGDSFIG9VsJfbBwv5V7beAFmUL8z1'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1mKvccHcYZv3h4-Q64d0wytvhMrstVIZf'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1DvovBST8_Ba3ah6SiP_t5degcAVIS1Qb'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZL2d7rFeHDqBxE_YRJPNT5qSbO8AT-BB'),
    },
  },
  {
    mobile: '8010048442', employeeId: 'ADP0241', name: 'Chaitanya Bhagwat Darekar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ttvgsyUF8CbhwPURdkwDhyo-ZpnZvvGb'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1NwThVurl0tNCbceHkIuyto6aiVpESXMB'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1WP1LZjrliTawf5oxQu19FtzBCEgjNMGm'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1FVprq70853q5FegdgrVT27TGsLKZmJ06'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1mLKWZ58hjASXPMBPZrtYTWIxxwR_gxx6'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1XKMNq_sIymxZTIfRN5lqwaZhKORQ2JFX'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1agFWRp6_MmTyoKd6SKHkPukQnZ_XfDfb'),
    },
  },
  {
    mobile: '7980462904', employeeId: 'ADP0485', name: 'Anshikha Paul',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1jEFDYzYUJSg2aAc7hAtTy7uSPDHqmChX'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1nd5AiL0yHOmn2KJd-MqowM-zOMrA_h9F'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KTk1OeDbncbma2cLNxY0X4WWPKMkpdXX'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1mH2CGy6ZVaoOoYMOLMJiLDQNkr9kW7wU'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1D6eWAxpaotVxyvMgI3UImFdiXNgJxeuc'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Kklbo4gEnJ2LRZZs9ps3GePNp-briieW'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KqeNaFGPjJkeia9fUas54JciXBwUv297'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ocizBZrVNbNLA-rTr2DgmJQzZ_53fb8M'),
    },
  },
  {
    mobile: '9100526820', employeeId: 'ADP0463', name: 'Venkata Naga Saideep Koutarapu',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=17WofRYSC0Kf1eheGoan5Oyk8oTf3KfjS'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1DXtd1dqG6sCBcp8OjWPYT_Xe2Ry7Kkhr'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1oRwMF5U6K1MpimeN2Io9U5voBPAwLcBR'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=10hbamx2DBCTk6SoD_VsdGfPDGnxPAhwk'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1HsV9ZQeF8owAZzN8qrTQDCgXnOh6ybuw'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1IfxMUSgBuZBSsG2T-Wc-jBKBtEdIIRxI'),
      'Driving License':         driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1g-xzj8Goy5Zi8Cs4fMmc2FVVEAIzj5M_'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13uj9fWKoBVzi718F-JGL-b1SvI06QSTX'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1tpqzBCYl2DujtpxvajZG8yZvgZutMJGc'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=10kPvUP-eisMgzKE-m2sEfYR-4mb-hOt4'),
    },
  },
  {
    mobile: '8194976726', employeeId: 'ADP0202', name: 'Vijay Raj',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1mYdFWK1blAGGXqXKElkFOz4WqL1sWgBQ'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1zNqhBIdfdNZ8bEnV4UHIfRH8ftV07Fuv'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13b-a-DoCKMcDqIaT1x7ZMLRICoU3WDcw'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1DesWYWvOOZXlIAjM5Z5i5xq1TgCuGs-W'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=16-L3YGB1xRlAQyh-Xw2keehXkTlUnsT4'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=19hCDTWlSu0tcU7yuCMooO26tg8EKgFFm'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=111WRwHrue0v54xmJo_a_5B0gXJI-6jOS'),
    },
  },
  {
    mobile: '8007345286', employeeId: 'ADP0101', name: 'Kapish Bagde',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1SXgf6hiKAlGEGR0gwJAHSvMTuKtvUE3x'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1RA0BZaxxLZP4BPBVks_0TOt4MitcNVQo'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=15wbDl1LPB4bDuz5YR_AMtpZ_ccxAfhy5'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1udU6Y9SuxuA6jjUABEvAATOV40Qc1bpX'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ITzdu_Vr4XK1WWYFOPe--el9GzR47Exs'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1q-tLS_3SO1U-RBQa3N7SlVn1WjKQ9OEL'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1c9ARk-vK0o0CRL4AesFCWcLdFStJ0dUI'),
    },
  },
  {
    mobile: '8427364900', employeeId: 'ADP0105', name: 'Manpreet Kaur',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1xSC4_afKuz_vJp0MijQ5_fHWAXOmCZ7D'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Vf4n6oaxCA_mQshCWRR5jnRs9eP-5lIN'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ytlu99qbBoD7_xifdhCi7DCS5_cZrinW'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1niE2OB7oHCtphLQOflittGsS2qIUSyAH'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1wop2sDGSqpifwHNjAl9PPjNuPiks7j7r'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-0iYRwk-H3euvuzScpMIKcnguK7LL9m9'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1hhcPl0u7l0TidT_hw_FOccSYuxe4gQp2'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ONR_mw9mE7n4z6RMmN2IzHnVASB1IsG3'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CuuuMRaJtm93XKvrOTg2YeckTl1r4H5B'),
    },
  },
  {
    mobile: '8968732744', employeeId: 'ADP0104', name: 'Harry Trikha',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1lBxGxrFeuTPxEazOBLfFTsivy_bykgqy'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1vo7ZSeuRXTTOsXxxYppf6Pd6-fWfasgP'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1jxnoazpi5CSXvmB_wC3hT39SPeKnn2EP'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1hId91EwNJ-s7m2Z2Jfm0o_42HYTRryi8'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1MpJbSw3CLVCk2BPEMjKmakup1kdWUepk'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1JTgAwW9x49ROIhdRoptqTkJzXGb0rEz7'),
      'Driving License':         driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Sx_NT_XG-UKUyYWtthBmSlKn5VjrUAHq'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1eEpvL_04ANbOgQq1YgtoIPUB9skmhhig'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1L-Mn2y953FxLIidmTnxBfi84QOkVqih4'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Tikuqgv7M5MnzsDMY5IVdkKD2ylZGDPr'),
    },
  },
  {
    mobile: '7386092130', employeeId: 'ADP0541', name: 'KOTA DINESH',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Fy5DrU1_3Xk8FjzpYG4jlzxG0YdW21HV'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1IMWgbCN8LLrptMk2ZQk2a78ih0Y0iaeB'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1LJK6kDi_sZH1HUdmsFfZowqWN1zacGow'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1kTyUZFsFJ6n1sB854aN9BJGdhCDesdKC'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1DEQHbdFFTJAJTeokSaNwwtQhXT4qvg9g'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=108LZ_BhrK-57SkH8KbxmlFdfzlfFHLyM'),
      'Driving License':         driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=113jEztvm57X7gLycjp0zZQDjxNIARUcE'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1E05vOQZMA4IlKa0V6oyPVx3j_EoU44Rf'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Bn0H-Jt6Nsbhb2SwgTJAAQzxC3XcDpDQ'),
    },
  },
  {
    mobile: '8558877045', employeeId: 'ADP0203', name: 'Vinay Kumar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1s0C8x9gklFL7b_3VuaC8b5Oiuc6pkBf8'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1fxNdFrQePbPtDR2Xy2iM2rFTp2H0oibD'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=16eN9SwvzOFbjEF3g1Oj08faqghdEd596'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1zXKryfqejrlq5KBDfr5MOVUm-au8TQBe'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1IxQYlbkCnuDZIPRjuM-ldJFecAkfSueJ'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CD-UsFTQ7NoXaOWGZoPfgfQmRh_PJI7d'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1SgwJrdudQhp4gPuMiZ7TJLZMZxB02PRo'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=10zteKPAMVh61BJogHOicI-kIGSPBOIIP'),
    },
  },
  {
    mobile: '9177637736', employeeId: 'ADP0069', name: 'KORE PRANATHI',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=14sSdCEIH1ds2Papm63MIRIO0ExZpU-hX'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1HkzkPZ_m3u6yMgnStmrPyoeuV2kOcpQg'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1nmGfaIF4_iADZdOrCtAlsbYKqOufidZO'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13JkuVTryISUjIjTQdKNhKryCPFCe844-'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1kMOa9AR689hPcBXe-JQ7gQTd2AfjcRVy'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KadqOFqEFcgLcsDq5vhrpBGobdMNeY_t'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CDf1UHyUF-j14mOQIeb_AvGlyjljbK0V'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KcjYcHbhi6yM8udOneVh7ATxuF90glW3'),
    },
  },
  {
    mobile: '8237203328', employeeId: 'ADP0093', name: 'Komal Jangapalli',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1JYpNGupu-PSBMr0HS9mU1C2R7ouhA8qH'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ARljm6ckmxlhAwT_Vz-2D7H_557mWpjM'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=14rtS27sNS5ab08NqRNXBBI0OUFR-CYy0'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1fiS7rxK6CMpNrLCyjKVrD7OjpdvWpYdv'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1S_5Tja8tGMNv5zxfe0tg3g5gL42RYFfC'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1O_TSJHaJynZSHZpFeMtAmz3-jiG9hz0a'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Ak2-oOElSASOdbA6prgLddSrNeK6DttJ'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1SPVDNH6r2SNgxkaiJmtGa5ON-4a5luNK'),
    },
  },
  {
    mobile: '7758857244', employeeId: 'ADP0190', name: 'Nilesh Arjun Lagad',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1_FlZ6eVJRjoqmZhtWAN1L7JBj1N7lfJY'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1yvHWZk2iZKQW1jAfYVrXYJsS2_dcaN0p'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1QSH1IKBV01ksQk_5BRDbjH4zjHFzgiyn'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1FyxyYWDxPMBRcfExtDZGSkW5rNRbTCO1'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ShVYyWbYxQtoDi7m_RzoEMoGrW-5f4jZ'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1i9AoGwVGU41G3A4T7srwyyFBL0xGIvmi'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=173_jkTFPluTxMqbfQCxBfJbapYJ2_1A1'),
    },
  },
  {
    mobile: '9175086665', employeeId: 'ADP0167', name: 'Raksha Shinde',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1gw9QUmCX8PPjXy00YM9X_oPBFTxeHq9K'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13t-T6igCgjGuvcTG9hlj5Ps13oDHHo-b'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=160oI2mcxSnRDzTrVK-iGbWW4aO5sGtwi'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1INuYMIaOh5IJpA62joY_rmOk2pgXDclL'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1oFSkL88mtnTCGg9fKS0aRD_5qZsG6yPd'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1JvLrYRYmeRG6Z_QKnP9W_b-7dXHhZMcw'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-AR1VUyxiWvKD8J0lpPj-fOChXz-FkHH'),
    },
  },
  {
    mobile: '8360725898', employeeId: 'ADP0103', name: 'Prabhjot kaur',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1sdp61vrJQVrA8MaGrKfkgkoyNXQQWmjZ'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1bpI9UEsYB7aMIJpGxZ0NZhG_3XTuUtjF'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZiM4QMWjhpLUYsho0Lu97q9qPSJ6iRqN'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1W14aQAe5oUsWobxzk4uUiz1RApuXXqEu'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1yVjYmC3CySy49wIlu8Bwa4p6Cl3E8xqi'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ocfQ2aYoGMJ4bbG3dYsb_F1UOKbaNqKE'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1o5gNp_TA5oRHAsWd6OrpCN3U1RrPY0d7'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18cfQkEuUzEfasSgvQ9mp6AXrR-Ji7fGB'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1p6MtaZ44nb8cHnnWqo6Nrbq3rP8Xafuf'),
    },
  },
  {
    mobile: '8571060691', employeeId: 'ADP0076', name: 'Sakshi',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZfbErz8xTvVRuvLxRJbaxi8UHvOUug-l'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=15MybC0eevQMAivcNe5wEfM6HwuE6oOgL'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1UVNLAMYp4fD_OrLcsl29M1hXVkM7mPcd'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1fFJqYUFYnODBwvAbqJ0IYafNO_9_0j6B'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1qboXr6DcGbjvjx66cxlqKp0df3LuoecD'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1x2RKxP-NBT2z4SefAYaoyf0XXUdz2dFR'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1xOcDUqq1zR4vxgQ1Mdgh0CfA26zMDTz9'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1lkFSrdR6gHr85ozHUUbfzv-MXXF-QEPD'),
    },
  },
  {
    mobile: '6282479542', employeeId: 'NIL', name: 'Harimadhav S S',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1yzAlhncsgQLvo8nRBGCeGvguZ1sJkC7o'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=10DYyzKm2ogEkDWpyE5DKynNGiW3iFvfH'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=179QPkQ_-RgHiVLkLpWnONpwSLiVyDN61'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1JeZ00uMp7VshQiqkcL8_LmVElI9fAs6E'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1okToBtGf6j4lGUTZv7yuENrAyR0wo-dS'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1IH11LCyospXsOOzHpxfPR9yXPcYjRV0y'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1U5OAs3fG1dmwlSt6fqJGz2TQ4kTTw3xI'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1o1tUfaDYLbIlq1ylZXe7tIRsbx2fd_EU'),
    },
  },
  {
    mobile: '9059116912', employeeId: 'ADP0204', name: 'YARRAMSETTI JAGADEESH BABU',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1_l5iOS9gw0VPNhPOsjALEsrS3Tl9pzb3'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1dNyLGIAjhMzwe3q6ReCmDur7iuvSSrtu'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1chViqMk7hV6arbBTda1rfj4pmBFfUXz8'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18o9KbACGZgtaeTm1VjfAXVpLyGO3Uzle'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1oIlop38nsDnOoNXpCavfn7Aj-EQKlNG9'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=149xKKvOQWdFsue58zdbEwsUgJmH7neyK'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1VdGy305tK8h56yAHTTqF4Yxi19eapBpQ'),
    },
  },
  {
    mobile: '7982192750', employeeId: 'ADP0183', name: 'G Raviteja Reddy',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1OQfodAV3iMldnEiQjhi1Uwtv_EB3hKBN'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=15hxou57_keP6ScMhwdpXJxq_rMQr7ZN5'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18qig6ojHo8sQmmNsKHrV2Xo-z2aeX1fr'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KYfTyYRJaQUw0Rserg5DnLMrnmmAgF9w'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1oan3Fgt4JLJjjPlz1DaICbPPARZckXOu'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1EDtF2w9p009JHjJar3n2yPThEFPTPifM'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CfGxi1cXOL0blf0ZfplPh11-RLrwMB5H'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-lPc_mFWpEhRuWZ0XSS2-PoBWLrbxRVl'),
    },
  },
  {
    mobile: '7842467679', employeeId: 'ADY0182', name: 'Chello Sailesh Sai',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Ky2f2ZPSRGpxlb5CWViwPlkPhACExHxT'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1dXG5lrgsBLDbJDHyWLO9rjFRuyUHEMcr'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1lTEdmbCA9UPO-ZjaLoKijfMHdOTyDg9E'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1kUUhHuMn4qC-R2NxB4SUeOq3OAZBmu_R'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KKtcGRQcCMuXlkGLE6pDmBjNLkyrtafk'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Z9SauNDkxLdEykLa-zkFYf3h39VW7aI4'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13JwumUg3veChw0XUKBlbyGuc7QUsXE8x'),
    },
  },
  {
    mobile: '8292244709', employeeId: 'ADP0123', name: 'Rupesh Kumar Rupak',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1yeTqQ9rk0vRmeynsbUhbNfbxQAs-xa6m'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1adXSNGftjPFQ6ztEpUTuO5cOO9OFM_H6'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1O_23A11HvUshDwdAIvuge1InxGjqs8Nj'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1gFC0cqrcrP3aMdiD-qB4MWVD-U9cgNC5'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1XVHRsNzXDKgLvB-bldY-FFwaN4i2eO6H'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1i9upLTdTbxMQfuhveqgr-qf6B_o3hLaS'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=107GMTzXUeCAVcC1msdslkyAUnoE2vFvF'),
    },
  },
  {
    mobile: '8978250540', employeeId: 'ADP0091', name: 'PUPPALA SANITHIN',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-dR_lW-Z4JqVs4ntZRC5v0CqAny1FRH9'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-Ey8-f_nltGl_zWqkkny2CccA7vUC9Df'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1S6rxbZv_-ioQhdeevpja72yVu7GVba8O'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1eiklLvEed_HOIhTej3jsDqDGhmMacn3j'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1NSKLsEvvHqrr7Ru8RDdJPyYFCAcsx9y1'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1vFJtHlhyZICRB4gIZ2AXNrlOaYy2YzCq'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18qUBk_x8QXh6LMTE-nIk8NWt1Le2TMsW'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1XSvmVSdacEs47pWEAEDZx_lYe3u8urqb'),
    },
  },
  {
    mobile: '8096337378', employeeId: 'ADP0502', name: 'P. Mohan kumar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1G_5TkluP9E9AeCZUbetV40W4OJZLvavh'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1RN21wfQe0uwyt0LvOwy3OSHMasY4EcuR'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=13HZUD4nM4Dl5997CbAv5tv4ipcgqfYrY'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1PIPgsN_37d8YH-IJNBpsgg5cQIQ-qOK7'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1UU494Q8O4-yetQrr7eoxRiS8bujUTfdS'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1OcwKTEHl9XsYdYLdPXhBWSQ7kwNXq-5Z'),
      'Driving License':         driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=19V5CATHgDQpu1Y6acP1nTX6vefNi4ql4'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=14XP1O-BMDUZfzRvPIE0tAAaKRtMkU7pI'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1BFSvkw9J7Zkw5yOG0HT5ey9kYjHgjn91'),
    },
  },
  {
    mobile: '9376696947', employeeId: 'ADP0293', name: 'Nitesh kumar',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Bh_HHd3MCw3tIKyQ9g9o41UYOpuK5mnW'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1u4locz_dakRYEYerj1WB-zOJxkiQDH5r'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1GQUL-lQhuHkD0De3fYi-5QyLisufbUHP'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1bpTwitptVT8s5NZFLMjUeOYzpkdphCC9'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CcrhT3t2kUm2lcFMQMY-xClSZVtiNegc'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1fe18pHSlIY1zzbQaPMrat5ga5MKxKyvO'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=14jJX5K-B9Zqx-OrWEa4otGWO-DqM8qQL'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1rfLfed8gZQB-F0RLeEsv81IqgOvEzX-j'),
    },
  },
  {
    mobile: '9079002921', employeeId: 'ADP0282', name: 'Anuj yogi',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Mn-atUres-v5vt_dTNgdr3PB0AXevik-'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1RDP1C8fGuB-3DxiYZ6CVyrVNBmqdfzGs'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1zoxdX3zYw0pW7wjkw1J4OvO-y83v8IHw'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1WKub-7A6gfwAtj1nwRdjlORg_OEN7hjQ'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1EfP__8yjIlQp9gIonEwv3ADZ8EH7u5AN'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1PFRs-xT4wudscLCNQFULoF5nJdtYkcgC'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1i5UwoXHl08X0JrAMS4hQ3lf-c2Way1UZ'),
    },
  },
  {
    mobile: '8002986498', employeeId: 'ADP0532', name: 'Ishan Abhinav',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1on9uStloX-opfT1l4G79RiWJX7_JifOI'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1M-95inKvO3HNFXg-hjr-xY6qXwYOCYzF'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1_tcPeyW6jjvNI95ZBCfFghAAqvxrV99v'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1IS0cTormXJXAwSfE8aMlBhk5MgRpF1y2'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1H1hSG_XWONTXPcyGQSGNwSygstZzxe2T'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1KuW57DG7Jxz1QB7jOFu2gLb207A8p1pQ'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1VPHjuH2QgR7qiV_eRucThyK6QYq5dWqq'),
    },
  },
  {
    mobile: '7986238034', employeeId: 'ADP0428', name: 'DINESH KUMAR SHARMA',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1X3rM8OuzyVm3PQLNw2Uy6OWgFM0rtEtP'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1w1Zc5IXE0qbYXpIOrzoHB0DYPhEDA0zu'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1UexpdraQ2jX1N42KxNm7mqG1LfZAQ0KA'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1XA5Cj2Zd2eK4ihF1Fodbt9acpOjbGz8J'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1wdoezkZlmt71Qaw1h171fKdTSDiZPVJ0'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1cWsmDPIjHqCYqRIYEPEUlJ5A_Ow6t7Zp'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=19zDvEsNgnvOpQD9tWra5Uo3tWQFdnUUx'),
    },
  },
  {
    mobile: '9121677329', employeeId: 'ADP0191', name: 'M.Manikanta Lohith',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1AVgmjvGFn4N1QXN3faZly0Vfdl4cTqF_'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1hcmgs3CFu8Lc_azbEnagNBTuWjrFwxQS'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1OGwgRFISkl6XwwwnHkh1idKks9sQdVF-'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-molUlaXrvBJFUqG1lkht0Dw5K-ekX6t'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1pqvBbbC-JBJmrvDdCa0QUZmSE186j0Md'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1h5x6Dgj9lgIph5M8ao4XgWURjCxtE36p'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1jasoP14fHec9vKkow459MuuFqdzG8E-f'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1AFnUba1mpUZsAR13FtGwLd7dhgCq4Fqf'),
    },
  },
  {
    mobile: '8688328499', employeeId: 'ADP0530', name: 'k.Charitha Reddy',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZC1qLn6kWZM2oOE_WJD2kz4UTYgC1xtj'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=12fNvpU6lE6UNlJxt5-sNwFzqcfGt5oKZ'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1sV1Vm77gaT5zXMGNONEQpcvjESIQyFpM'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1HzVB9DSG7jOmlTYWDWyjsU7z1yohj11T'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1obDAA-fyIdvp_4k0BN6EMe88vLXaK67e'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CIbZttcyko76piUoC3q21W0iNj1xHchA'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1uHsRrxZvgE5KLLAAtlaRAEm2Qgc1Lrlr'),
    },
  },
  {
    mobile: '6302231098', employeeId: 'ADP0137', name: 'Sneha Kasu',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1oqBh5wF2KK_MLfuhHgLE9-ejJJBoA8v2'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Wq2z9S5WuYtXzAvCf40tmbaOcOhzYJaG'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1JbThpcqlUfzSxWxnxCHCE2gqj3rUJElL'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1pymVlUT5TlBlBsSprwIYZusd_tjs-AZV'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Lgs9y02_ncbOkl7RkXKFg6GtU2nUkSi0'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1yXiCPMvhwNoMxdocRz_Zvmcdn_tYetrK'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ojhfIf6iff3Wl1VvY35To23kWYAiKqso'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1o19VMJJywVpmS247imZKqtlXyYQvaCQB'),
    },
  },
  {
    mobile: '9188279934', employeeId: 'ADP0164', name: 'EMMANUEL FRANCIS',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1I45Hrzq1oeLsKytmhzUB48Cfs1lNgQLn'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Woz7wCRvjEN3r7LqZ2e3gaD33HiZMIJb'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=16yPW4X_GLFIQKl6rjWW8PRq4jLaVUsS_'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1AtuFYfXTlZ67AFRu59chFTnzWpvnWi9N'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1XRZxVFMz-N5y4Lpb1gAGDjEjWQbm_zC6'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1u8mIlK-yJOS5q2rQMmRvnY6iXT-cKaPH'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1wpPp3iruhIqAjY9FLMmvvpiruhIqaJGX'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZypNZ-tMN81mLGvqX3FFzhQkyL2DIdES'),
    },
  },
  {
    mobile: '9340084114', employeeId: 'ADP0168', name: 'Meet Patle',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1CH1sLNURA0UjwhmV18E_J8kaMqkfagZN'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ZsRPAANFPi7Xpyqq0v53t7P66_x36ZsX'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1GwJ0FGKFGDBv6CCKEnfGfWNtKTTlgQSS'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1-oNx0EBOIgaZxoinhu71UU8h-6mNAN_L'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1nX6kS24Sj_d6KDeru3jj0e43wVWOqQQn'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1g2IAlLrGxkZGUtsD8h_OFC0uI3n7uoK4'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1GlpOXdgDcBUFcKpiFM6Ogw1sS6OyCcxe'),
    },
  },
  {
    mobile: '6300745565', employeeId: 'ADP0417', name: 'Abbu Veena',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18p89AeVuS0CjyGnlh0W0jatCOoJJPCkw'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1cjVDKXK2NExJ3bjb07bJB4V96aYbV6n_'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18JJ2CxBLufOlAQBUh5WvpPtLgzCT4Gmm'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1SYIxTSwQuojcE6qZFVs6v0BeSk3-eltm'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1ed87cuy3wVzwHag4M3CY1rvMD3xE_pcZ'),
      'PAN Card':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1K_6hV40HONENfwHi48y_DVdR7mg9uWF6'),
      'Passport':                driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Ov8OD28mO_FMApD1-ScyA1dnHPnY2hTQ'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1TQ5atJVxTwPlvHQXcbo-JOKYIKKHaTWH'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1bsOO-LOhJ0_DhNIx9zLZB7Lmg9-DlkGg'),
    },
  },
  {
    mobile: '8309835773', employeeId: 'ADP0192', name: 'MSri Satya Sai Manikanta',
    docs: {
      '10th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=18wVzX6BF2La2xJfH8OjuCjpHZZLxwI9T'),
      '12th Certificate':        driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1Zzqidav-7BCYS9ItDRDjkeYgGP4Zj_Vt'),
      'Last Semester Marksheet': driveUrl('https://drive.google.com/file/d/1-VzQ6uAc6IgvhDDBJYVRQgdDcivh4qLe/view?usp=sharing'),
      'Passport Photo':          driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1wx9F1oRBUAYhCS0faMfk8SA3T_TVox6v'),
      'Aadhar Card':             driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1b_BtR5ttrvSCNYLqyYuivOK4IsYy-a8A'),
      'Resume':                  driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1t9kNYEb48L2L-CO17UNuBjkKZQfasaOs'),
      'Offer Letter':            driveUrl('https://drive.google.com/u/0/open?usp=forms_web&id=1qfUNyRkUm8sz0LYwCZYC8t5O_5wEXz8f'),
    },
  },
]

// Document type → category for EmployeeDocument.documentType field
const DOC_TYPE_MAP = {
  '10th Certificate':        'EDUCATION',
  '12th Certificate':        'EDUCATION',
  'Last Semester Marksheet': 'EDUCATION',
  'Passport Photo':          'IDENTITY',
  'Aadhar Card':             'IDENTITY',
  'PAN Card':                'IDENTITY',
  'Driving License':         'IDENTITY',
  'Passport':                'IDENTITY',
  'Resume':                  'RESUME',
  'Offer Letter':            'OFFER_LETTER',
}

// Convert a Google Drive view URL to a direct thumbnail/image URL for use as avatar
function driveImageUrl(viewUrl) {
  if (!viewUrl) return null
  const m = viewUrl.match(/\/d\/([\w-]+)\//)
  if (m) return `https://drive.google.com/thumbnail?id=${m[1]}&sz=w400`
  return viewUrl
}

async function syncDocuments() {
  console.log(`\n🚀 Syncing documents for ${EMPLOYEE_DOCS.length} employees...\n`)
  let created = 0, updated = 0, skipped = 0, errors = 0, avatarUpdated = 0

  for (const emp of EMPLOYEE_DOCS) {
    // Find the user by mobile (last 10 digits) or employeeId
    const mobile = emp.mobile.replace(/\D/g, '').slice(-10)
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { mobile },
          ...(emp.employeeId && emp.employeeId !== 'NIL' ? [{ employeeId: emp.employeeId }] : []),
        ],
      },
    })

    if (!user) {
      console.warn(`  ⚠️  User not found: ${emp.name} (${emp.employeeId} / ${mobile}) — skipped`)
      skipped++
      continue
    }

    // Fetch existing docs for this user to enable upsert by name
    const existingDocs = await prisma.employeeDocument.findMany({ where: { userId: user.id } })
    const existingByName = new Map(existingDocs.map(d => [d.name, d]))

    for (const [docName, fileUrl] of Object.entries(emp.docs)) {
      if (!fileUrl) continue

      try {
        const documentType = DOC_TYPE_MAP[docName] || 'OTHER'
        const now = new Date()

        const existing = existingByName.get(docName)
        if (existing) {
          await prisma.employeeDocument.update({
            where: { id: existing.id },
            data: { fileUrl, documentType, status: 'ACTIVE', updatedAt: now },
          })
          updated++
        } else {
          await prisma.employeeDocument.create({
            data: {
              id: crypto.randomUUID(),
              userId: user.id,
              name: docName,
              documentType,
              fileUrl,
              status: 'ACTIVE',
              createdAt: now,
              updatedAt: now,
            },
          })
          created++
        }

        // If this is the Passport Photo, also update the user's avatarUrl (profile pic)
        if (docName === 'Passport Photo') {
          const avatarUrl = driveImageUrl(fileUrl)
          try {
            await prisma.$executeRawUnsafe(
              `UPDATE "User" SET "avatarUrl" = $1, "updatedAt" = NOW() WHERE id = $2`,
              avatarUrl,
              user.id
            )
            avatarUpdated++
            console.log(`  🖼️  Avatar updated for ${emp.name}`)
          } catch (avatarErr) {
            console.error(`  ❌ Avatar update failed for ${emp.name}: ${avatarErr.message}`)
          }
        }
      } catch (err) {
        errors++
        console.error(`  ❌ Error saving "${docName}" for ${emp.name}: ${err.message}`)
      }
    }

    console.log(`  ✅ ${emp.name} (${emp.employeeId}) — ${Object.keys(emp.docs).length} docs synced`)
  }

  console.log(`\n📊 Summary:`)
  console.log(`   Documents Created:  ${created}`)
  console.log(`   Documents Updated:  ${updated}`)
  console.log(`   Avatars Updated:    ${avatarUpdated}`)
  console.log(`   Employees Skipped:  ${skipped}`)
  console.log(`   Errors:             ${errors}`)
  console.log(`\n✅ Document sync + avatar update complete!\n`)
  await prisma.$disconnect()
}

syncDocuments().catch(async (err) => {
  console.error('Fatal error:', err)
  await prisma.$disconnect()
  process.exit(1)
})
