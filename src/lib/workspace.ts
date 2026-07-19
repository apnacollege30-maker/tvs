import { CandidateFormData } from '../types';

/**
 * Base64URL encoder helper for Gmail API
 */
function base64urlEncode(str: string): string {
  // Convert string to UTF-8 array, then encode
  const utf8Encoder = new TextEncoder();
  const bytes = utf8Encoder.encode(str);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * Google Sheets API: Create a new spreadsheet for recruitment
 */
export async function createRecruitmentSheet(accessToken: string): Promise<{ id: string; url: string }> {
  try {
    const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        properties: {
          title: `TVS Freshers Recruitment Database - Brakes India`,
        },
        sheets: [
          {
            properties: {
              title: 'Applicants',
              gridProperties: {
                frozenRowCount: 1,
                columnCount: 40,
              },
            },
          },
        ],
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to create Google Sheet');
    }

    const data = await response.json();
    const spreadsheetId = data.spreadsheetId;
    const spreadsheetUrl = data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
    const sheetId = data.sheets[0]?.properties?.sheetId || 0;

    // Apply headers, formatting, and filters
    await setupSheetHeadersAndFormatting(accessToken, spreadsheetId, sheetId);

    return { id: spreadsheetId, url: spreadsheetUrl };
  } catch (error: any) {
    console.error('Error creating recruitment sheet:', error);
    throw error;
  }
}

/**
 * Google Sheets API: Format and write the header row
 */
async function setupSheetHeadersAndFormatting(
  accessToken: string,
  spreadsheetId: string,
  sheetId: number
): Promise<void> {
  const headers = [
    'Timestamp',
    'Full Name',
    "Father's Name",
    'Date of Birth',
    'Age',
    'Gender',
    'Mobile Number',
    'WhatsApp Number',
    'Email Address',
    'State',
    'District',
    'Mandal / Taluk',
    'Village / Town / City',
    'Street / House Number',
    'Nearby Landmark',
    'PIN Code',
    'Highest Qualification',
    'Branch / Specialization',
    'College Name',
    'University',
    'Year of Passing',
    'Percentage / CGPA',
    'Is Fresher?',
    'Previous Company',
    'Experience (Years)',
    'Current Salary',
    'Expected Salary',
    'Preferred Work Location',
    'Can Join Immediately?',
    'Resume File Name',
    'Additional Comments',
    'Declaration Accepted',
    'Application Status',
    'Interview Time'
  ];

  const rowValues = headers.map(header => ({
    userEnteredValue: { stringValue: header }
  }));

  const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        // 1. Write the header values
        {
          updateCells: {
            rows: [{ values: rowValues }],
            fields: 'userEnteredValue',
            start: {
              sheetId: sheetId,
              rowIndex: 0,
              columnIndex: 0
            }
          }
        },
        // 2. Bold the header text and add professional background color (Corporate Navy Blue)
        {
          repeatCell: {
            range: {
              sheetId: sheetId,
              startRowIndex: 0,
              endRowIndex: 1,
              startColumnIndex: 0,
              endColumnIndex: headers.length
            },
            cell: {
              userEnteredFormat: {
                textFormat: {
                  bold: true,
                  foregroundColor: { red: 1.0, green: 1.0, blue: 1.0 },
                  fontSize: 10,
                  fontFamily: 'Inter'
                },
                backgroundColor: { red: 0.08, green: 0.18, blue: 0.36 }, // #142E5C (TVS Corporate Blue)
                horizontalAlignment: 'CENTER'
              }
            },
            fields: 'userEnteredFormat(textFormat,backgroundColor,horizontalAlignment)'
          }
        },
        // 3. Set a basic filter for sorting & querying candidates
        {
          setBasicFilter: {
            filter: {
              range: {
                sheetId: sheetId,
                startRowIndex: 0,
                endRowIndex: 5000,
                startColumnIndex: 0,
                endColumnIndex: headers.length
              }
            }
          }
        },
        // 4. Set appropriate column widths for better visual look
        {
          autoResizeDimensions: {
            dimensions: {
              sheetId: sheetId,
              dimension: 'COLUMNS',
              startIndex: 0,
              endIndex: headers.length
            }
          }
        }
      ]
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || 'Failed to apply sheet formatting');
  }
}

/**
 * Google Sheets API: Append applicant data as a new row
 */
export async function appendCandidateToSheet(
  accessToken: string,
  spreadsheetId: string,
  candidate: CandidateFormData
): Promise<void> {
  try {
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const rowData = [
      timestamp,
      candidate.fullName,
      candidate.fatherName,
      candidate.dob,
      candidate.age,
      candidate.gender,
      `+91 ${candidate.mobileNumber}`,
      `+91 ${candidate.mobileNumber}`, // WhatsApp number fallback
      candidate.email,
      candidate.state,
      candidate.district,
      candidate.mandal,
      'N/A', // Village removed from form
      'N/A', // Street removed from form
      candidate.landmark,
      '000000', // PIN Code removed from form
      candidate.highestQualification,
      candidate.branch,
      candidate.collegeName,
      candidate.university,
      candidate.yearOfPassing,
      candidate.percentageCgpa,
      candidate.isFresher,
      candidate.previousCompany || 'N/A',
      candidate.experienceYears || '0',
      candidate.currentSalary || 'N/A',
      candidate.expectedSalary || 'N/A',
      candidate.preferredLocation,
      candidate.canJoinImmediately,
      candidate.resumeName || 'Attached',
      'None', // Additional comments removed from form
      'Yes', // Declaration is implicitly true upon submission now
      'Received', // Initial application status
      '' // Interview Time placeholder
    ];

    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Applicants!A:A:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [rowData]
        }),
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to append applicant record to Google Sheets');
    }
  } catch (error: any) {
    console.error('Error appending candidate to sheet:', error);
    throw error;
  }
}

/**
 * Google Sheets API: Read candidate records from the spreadsheet
 */
export async function readCandidatesFromSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<any[]> {
  try {
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Applicants!A2:AH1000`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to read from spreadsheet');
    }

    const data = await response.json();
    if (!data.values || data.values.length === 0) {
      return [];
    }

    return data.values.map((row: any[], index: number) => ({
      rowIndex: index + 2, // 1-indexed, headers are row 1
      timestamp: row[0] || '',
      fullName: row[1] || '',
      fatherName: row[2] || '',
      dob: row[3] || '',
      age: parseInt(row[4]) || 0,
      gender: row[5] || '',
      mobileNumber: row[6] || '',
      whatsappNumber: row[7] || '',
      email: row[8] || '',
      state: row[9] || '',
      district: row[10] || '',
      mandal: row[11] || '',
      village: row[12] || '',
      street: row[13] || '',
      landmark: row[14] || '',
      pinCode: row[15] || '',
      highestQualification: row[16] || '',
      branch: row[17] || '',
      collegeName: row[18] || '',
      university: row[19] || '',
      yearOfPassing: row[20] || '',
      percentageCgpa: row[21] || '',
      isFresher: row[22] || '',
      previousCompany: row[23] || '',
      experienceYears: row[24] || '',
      currentSalary: row[25] || '',
      expectedSalary: row[26] || '',
      preferredLocation: row[27] || '',
      canJoinImmediately: row[28] || '',
      resumeName: row[29] || '',
      additionalComments: row[30] || '',
      declaredTrue: row[31] === 'Yes',
      status: row[32] || 'Received',
      interviewDate: row[33] || ''
    }));
  } catch (error: any) {
    console.error('Error reading candidates:', error);
    return [];
  }
}

/**
 * Google Sheets API: Update candidate status and interview date
 */
export async function updateCandidateStatusInSheet(
  accessToken: string,
  spreadsheetId: string,
  rowIndex: number,
  status: string,
  interviewTime: string = ''
): Promise<void> {
  try {
    const response = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Applicants!AG${rowIndex}:AH${rowIndex}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [[status, interviewTime]]
        }),
      }
    );

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to update applicant status');
    }
  } catch (error: any) {
    console.error('Error updating status:', error);
    throw error;
  }
}

/**
 * Google Docs API: Create and write the professional recruitment manual
 */
export async function createRecruitmentManual(accessToken: string): Promise<{ id: string; url: string }> {
  try {
    const response = await fetch('https://docs.googleapis.com/v1/documents', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'TVS Freshers Recruitment Process',
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to create Google Doc');
    }

    const doc = await response.json();
    const documentId = doc.documentId;
    const documentUrl = `https://docs.google.com/document/d/${documentId}/edit`;

    // Populate the document with beautiful, formatted corporate recruitment guidelines
    await populateRecruitmentDoc(accessToken, documentId);

    return { id: documentId, url: documentUrl };
  } catch (error: any) {
    console.error('Error creating recruitment manual:', error);
    throw error;
  }
}

/**
 * Populate document with rich formatting
 */
async function populateRecruitmentDoc(accessToken: string, documentId: string): Promise<void> {
  const contentText = `BRAKES INDIA PRIVATE LIMITED (TVS BRAKE MANUFACTURING)
MTH Road, Padi, Chennai, Tamil Nadu – 600050
Landmark: Near Lucas TVS Bus Stop
Working Hours: Monday to Saturday (8:00 AM – 6:30 PM), Sunday Closed

TVS FRESHERS RECRUITMENT MANUAL & STANDARD OPERATING PROCEDURES (SOP)

1. EXECUTIVE SUMMARY & COMPANY BACKGROUND
Brakes India Private Limited is the largest manufacturer of braking systems in India. Founded in 1962 as a joint venture, Brakes India has emerged as a powerhouse of precision manufacturing under the umbrella of the TVS Group. Operating from our state-of-the-art facility in Padi, Chennai, Brakes India adheres to world-class manufacturing excellence.
This document serves as the Standard Operating Procedure (SOP) for the TVS Freshers Recruitment System. This system is designed to streamline the high-volume intake of engineering, technical, and general stream freshers into various production, quality assurance, assembly, and supportive corporate roles.

2. ELIGIBILITY & RECRUITMENT CRITERIA
To maintain a high standard of manufacturing safety, technical capability, and operational continuity, the following recruitment parameters are strictly enforced:
- Age limit: Candidate must be between 18 and 28 years of age at the time of application.
- Entry-Level Status: Preferred candidates are true freshers with zero prior corporate or factory employment.
- Highest Qualification streams:
  * 10th Standard / Matriculation: Eligible for junior traineeship program.
  * Intermediate / 12th: Eligible for assembly assistants.
  * ITI (Trades: Fitter, Machinist, Electrician, Welder, Turner, Motor Mechanic): Production Trainee.
  * Diploma (Branches: Mechanical, Electrical, Automobile, Mechatronics, Metallurgy): Technician Trainee.
  * B.E. / B.Tech (Mechanical, Automobile, EEE, ECE, Production): Graduate Engineer Trainee (GET).
  * General Degree (B.Sc, B.Com, B.A., BCA, BBA): Operational Support Trainee.
  * Postgraduate Streams (M.Tech, MBA, MCA): Process Engineers / Executive Management trainees.

3. JOB APPLICATION FORM LAYOUT (CANDIDATE INTERFACE)
The applicant interface is engineered to prevent incorrect data entry and ensure robust screening:
- SECTION 1: Personal Profile
  * Full Name & Father's Name (Required, Uppercase preferred)
  * Date of Birth (Validated against age bracket)
  * Age (Computed automatically based on DOB)
  * Gender (Dropdown options: Male, Female, Other)
  * Contact Numbers (Mobile & WhatsApp: Exactly 10-digit formats with Country Code +91 fixed)
  * Email Address (Strict RFC standard matching)
- SECTION 2: Geographic & Contact Coordinates
  * State (Dropdown containing 28 States and 8 Union Territories)
  * District, Mandal/Taluk, Village/Town/City, Street/House Number, Landmark, and PIN Code (Strict 6-digit verification)
- SECTION 3: Educational Record
  * Qualification (Dropdown selection), branch/specialization, college name, university, passing year, and CGPA/Percentage.
- SECTION 4: Prior Experience (Employment Status)
  * Yes/No selector. If "No" (Non-fresher), collects experience in years, previous company, and salary statistics.
- SECTION 5: Preference & Direct Submissions
  * Work Location: Preferred location (Chennai factory or open to Any location).
  * Availability: Immediate Joiners, 15 days, or 30 days notice.
  * Resume: PDF attachments up to 10 MB.
- DECLARATION: Legal affirmation checking "I hereby declare that the information provided by me is true and correct."

4. GOOGLE SHEETS STRUCTURAL DESIGN (DATABASE INTEGRATION)
All application entries automatically map onto a central, single-row spreadsheet table. 
- Spreadsheet Title: TVS Freshers Recruitment Database - Brakes India
- Spreadsheet Config: First row is frozen to lock the labels. Headers are formatted in Bold white text over a corporate navy blue fill (#142E5C). Basic Filter is activated across columns A to AH.
- Column Directory:
  * Col A: Timestamp | Col B: Candidate Full Name | Col C: Father's Name
  * Col D: Date of Birth | Col E: Age | Col F: Gender | Col G: Mobile Number (+91 format, Text)
  * Col H: WhatsApp Number | Col I: Email Address | Col J-P: Full Address Coordinates
  * Col Q-V: Academic Records (Qualification, Specialization, College, University, Year, CGPA)
  * Col W-AA: Experience, Salaries, Preferences | Col AB: Resume Link | Col AC: Additional Comments
  * Col AD: Declaration Accepted | Col AE: Application Status | Col AF: Scheduled Interview Block

5. RECRUITMENT FLOW & HR ADMIN WORKFLOW
- Step 1: Candidate registers via the Recruitment Form.
- Step 2: Google Sheets registers the entry. Apps Script filters out candidates with ineligible credentials (e.g. out of age range, failed GPA criteria).
- Step 3: HR logs into the Recruitment System dashboard, views the list of incoming candidates, and changes their status to "Screened" or "Interview Scheduled".
- Step 4: Setting "Interview Scheduled" automatically sends an email to the applicant via Gmail API and inserts a calendar block inside Google Calendar to block out the interview slot for both the applicant and the HR Panel.
- Step 5: Candidate undergoes in-person Technical Assessment and HR round at Brakes India Pvt Ltd, Chennai.
- Step 6: HR marks the candidate "Selected" or "Rejected" in the portal, updating the Master Sheet.

6. SCREENING CRITERIA MATRIX
- Minimum Academic Cutoff: 60% or 6.0 CGPA for technical Diploma/B.E./B.Tech graduates. No backlogs allowed.
- Age Cutoff: Must be between 18 and 28 years.
- Location: Chennai location preferred or must be willing to relocate to Chennai instantly.
- Immediately available joiners are prioritized during peak factory floor recruitment drives.
`;

  // We write the text using batchUpdate API of Google Docs
  const response = await fetch(`https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            text: contentText,
            location: { index: 1 }
          }
        },
        // We can apply formatting style to the title "BRAKES INDIA PRIVATE LIMITED"
        {
          updateTextStyle: {
            range: { startIndex: 1, endIndex: 56 },
            textStyle: {
              bold: true,
              fontSize: { magnitude: 16, unit: 'PT' },
              weightedFontFamily: { fontFamily: 'Arial' }
            },
            fields: 'bold,fontSize,weightedFontFamily'
          }
        }
      ]
    }),
  });

  if (!response.ok) {
    const err = await response.json();
    throw new Error(err.error?.message || 'Failed to write content to Google Doc');
  }
}

/**
 * Gmail API: Send a beautiful recruitment confirmation email to candidate
 */
export async function sendConfirmationEmail(
  accessToken: string,
  candidateEmail: string,
  candidateName: string,
  preferredLocation: string
): Promise<void> {
  try {
    const subject = `Application Received - TVS Freshers Recruitment (Brakes India Pvt Ltd)`;
    const bodyHtml = `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #1f2937; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
        <div style="background-color: #142e5c; padding: 24px; text-align: center;">
          <h1 style="color: #ffffff; margin: 0; font-size: 22px; letter-spacing: 0.5px;">Brakes India Private Limited</h1>
          <p style="color: #93c5fd; margin: 4px 0 0 0; font-size: 14px;">TVS Brake Manufacturing Group</p>
        </div>
        <div style="padding: 32px 24px; background-color: #ffffff;">
          <h2 style="color: #111827; margin-top: 0; font-size: 18px;">Application Confirmed</h2>
          <p style="font-size: 15px; line-height: 1.6; color: #4b5563;">Dear <strong>${candidateName}</strong>,</p>
          <p style="font-size: 15px; line-height: 1.6; color: #4b5563;">
            Thank you for submitting your application using the <strong>TVS Freshers Recruitment Form</strong> for Brakes India Private Limited (TVS Brake Manufacturing).
          </p>
          <div style="background-color: #f3f4f6; border-left: 4px solid #142e5c; padding: 16px; margin: 20px 0; border-radius: 0 4px 4px 0;">
            <h3 style="margin: 0 0 8px 0; font-size: 14px; color: #111827; text-transform: uppercase; letter-spacing: 0.5px;">Application Summary</h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
              <tr>
                <td style="padding: 4px 0; color: #6b7280; width: 120px;">Position:</td>
                <td style="padding: 4px 0; color: #111827; font-weight: 500;">Fresher Trainee</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #6b7280;">Preferred City:</td>
                <td style="padding: 4px 0; color: #111827; font-weight: 500;">${preferredLocation}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #6b7280;">Status:</td>
                <td style="padding: 4px 0; color: #10b981; font-weight: bold;">Application Received / Screened</td>
              </tr>
            </table>
          </div>
          <p style="font-size: 15px; line-height: 1.6; color: #4b5563;">
            Our HR Operations and Recruitment team at our Padi facility in Chennai will review your profile against our open batches. If your credentials meet our screening benchmark, a recruitment officer will contact you with details regarding the next steps, including the technical screening rounds.
          </p>
          <p style="font-size: 15px; line-height: 1.6; color: #4b5563;">
            Please ensure you have your physical certificates (10th/Diploma/B.Tech/ITI) and a hardcopy of your resume ready for verification.
          </p>
          <div style="margin-top: 32px; border-top: 1px solid #e5e7eb; padding-top: 16px; font-size: 12px; color: #9ca3af;">
            <p style="margin: 0;"><strong>Brakes India Private Limited</strong></p>
            <p style="margin: 2px 0;">MTH Road, Padi, Chennai, Tamil Nadu – 600050</p>
            <p style="margin: 2px 0;">Working hours: Monday to Saturday, 8:00 AM – 6:30 PM</p>
            <p style="margin: 8px 0 0 0; font-style: italic;">This is an automated recruitment confirmation email. Please do not reply directly to this mail.</p>
          </div>
        </div>
      </div>
    `;

    // Compose raw email structure
    const emailLines = [
      `To: ${candidateEmail}`,
      `Subject: ${subject}`,
      `Content-Type: text/html; charset=utf-8`,
      `MIME-Version: 1.0`,
      ``,
      bodyHtml
    ];

    const emailRaw = emailLines.join('\n');
    const base64SafeEmail = base64urlEncode(emailRaw);

    const response = await fetch('https://gmail.googleapis.com/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        raw: base64SafeEmail
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to send confirmation email via Gmail');
    }
  } catch (error: any) {
    console.error('Error sending email:', error);
    throw error;
  }
}

/**
 * Google Calendar API: Insert an interview / screening block
 */
export async function scheduleInterviewOnCalendar(
  accessToken: string,
  candidateEmail: string,
  candidateName: string,
  dateTimeStr: string
): Promise<void> {
  try {
    const startDate = new Date(dateTimeStr);
    const endDate = new Date(startDate.getTime() + 30 * 60 * 1000); // 30 mins duration

    const event = {
      summary: `TVS Freshers Interview: ${candidateName}`,
      location: `Brakes India Private Limited, MTH Road, Padi, Chennai, Tamil Nadu – 600050`,
      description: `Dear ${candidateName},\n\nYour in-person interview for Brakes India Pvt Ltd (TVS Brake Manufacturing) has been scheduled. Please be present at our Padi office on time.\n\nRequired Documents:\n1. Printout of this invitation\n2. Passport size photographs\n3. Mark sheets (Matriculation to highest degree)\n4. Government Photo ID card\n\nWarm regards,\nHR Recruitment Team\nBrakes India Private Limited`,
      start: {
        dateTime: startDate.toISOString(),
        timeZone: 'Asia/Kolkata',
      },
      end: {
        dateTime: endDate.toISOString(),
        timeZone: 'Asia/Kolkata',
      },
      attendees: [
        { email: candidateEmail }
      ],
      reminders: {
        useDefault: true,
      },
    };

    const response = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(event),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || 'Failed to create Google Calendar event');
    }
  } catch (error: any) {
    console.error('Error scheduling calendar event:', error);
    throw error;
  }
}
