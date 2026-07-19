export interface CandidateFormData {
  // Section 1 - Personal Information
  fullName: string;
  fatherName: string;
  dob: string;
  age: number;
  gender: 'Male' | 'Female' | 'Other' | '';
  mobileNumber: string; // prefixed with +91
  email: string;

  // Section 2 - Address
  state: string;
  district: string;
  mandal: string;
  landmark: string;

  // Section 3 - Education
  highestQualification: string;
  branch: string;
  collegeName: string;
  university: string;
  yearOfPassing: string;
  percentageCgpa: string;

  // Section 4 - Employment
  isFresher: 'Yes' | 'No' | '';
  previousCompany?: string;
  experienceYears?: string;
  currentSalary?: string;
  expectedSalary?: string;

  // Section 5 - Job Preferences & Files
  preferredLocation: 'Chennai' | 'Any Location' | '';
  canJoinImmediately: 'Yes' | 'Within 15 Days' | 'Within 30 Days' | '';
  resumeName: string;
  resumeContent?: string; // Base64 or mock file
}

export interface WorkspaceConfig {
  spreadsheetId?: string;
  spreadsheetUrl?: string;
  documentId?: string;
  documentUrl?: string;
}

export interface ApplicantRecord extends CandidateFormData {
  timestamp: string;
  status: 'Received' | 'Screened' | 'Interview Scheduled' | 'Selected' | 'Rejected';
  interviewDate?: string;
}
