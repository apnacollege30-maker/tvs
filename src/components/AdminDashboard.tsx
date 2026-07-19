import React, { useState, useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { googleSignIn, logout, getCandidatesFromFirestore, updateCandidateStatusInFirestore, subscribeToCandidates } from '../lib/firebase';
import {
  createRecruitmentSheet,
  createRecruitmentManual,
  readCandidatesFromSheet,
  updateCandidateStatusInSheet,
  sendConfirmationEmail,
  scheduleInterviewOnCalendar,
  appendCandidateToSheet
} from '../lib/workspace';
import {
  FileSpreadsheet,
  FileText,
  Calendar,
  Mail,
  RefreshCw,
  LogOut,
  SlidersHorizontal,
  ChevronDown,
  Clock,
  User,
  ExternalLink,
  CheckCircle,
  XCircle,
  HelpCircle,
  Info,
  Award,
  AlertCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { ApplicantRecord } from '../types';

interface AdminDashboardProps {
  user: FirebaseUser | null;
  token: string | null;
  onLogin: (user: FirebaseUser, token: string) => void;
  onLogout: () => void;
  spreadsheetId: string | null;
  documentId: string | null;
  onUpdateSpreadsheet: (id: string, url: string) => void;
  onUpdateDocument: (id: string, url: string) => void;
  spreadsheetUrl: string | null;
  documentUrl: string | null;
}

export default function AdminDashboard({
  user,
  token,
  onLogin,
  onLogout,
  spreadsheetId,
  documentId,
  onUpdateSpreadsheet,
  onUpdateDocument,
  spreadsheetUrl,
  documentUrl
}: AdminDashboardProps) {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [isProvisioningSheet, setIsProvisioningSheet] = useState(false);
  const [isProvisioningDoc, setIsProvisioningDoc] = useState(false);
  const [candidates, setCandidates] = useState<ApplicantRecord[]>([]);
  const [isLoadingCandidates, setIsLoadingCandidates] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [qualificationFilter, setQualificationFilter] = useState('All');

  // Interactive Action States
  const [selectedCandidate, setSelectedCandidate] = useState<ApplicantRecord | null>(null);
  const [isConfirmingAction, setIsConfirmingAction] = useState(false);
  const [actionType, setActionType] = useState<'screen' | 'schedule' | 'select' | 'reject' | null>(null);
  const [interviewDateTime, setInterviewDateTime] = useState('');
  const [actionProgress, setActionProgress] = useState(false);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Set up real-time subscription & auto-sync of candidates
  useEffect(() => {
    if (!user) {
      setCandidates([]);
      return;
    }

    setIsLoadingCandidates(true);
    let isSubscribed = true;

    // Real-time Firestore subscription to candidates (24/7 data streaming)
    const unsubscribe = subscribeToCandidates(
      async (firestoreRecords) => {
        if (!isSubscribed) return;

        try {
          if (token && spreadsheetId) {
            // Google Sheet is connected: Load sheet records first to maintain interview updates
            const sheetRecords = await readCandidatesFromSheet(token, spreadsheetId);
            
            // Auto-sync missing candidates who applied while HR was offline
            const sheetEmails = new Set(sheetRecords.map(r => (r.email || '').toLowerCase().trim()));
            const unsynced = firestoreRecords.filter(f => !sheetEmails.has((f.email || '').toLowerCase().trim()));

            if (unsynced.length > 0) {
              console.log(`Auto-sync: Syncing ${unsynced.length} offline candidate(s) to Google Sheets...`);
              for (const cand of unsynced) {
                try {
                  await appendCandidateToSheet(token, spreadsheetId, cand);
                } catch (syncErr) {
                  console.error(`Auto-sync error for candidate ${cand.fullName}:`, syncErr);
                }
              }
              // Re-fetch Sheet records to establish correct row index bindings
              const fullySyncedRecords = await readCandidatesFromSheet(token, spreadsheetId);
              if (isSubscribed) {
                setCandidates(fullySyncedRecords);
              }
            } else {
              if (isSubscribed) {
                setCandidates(sheetRecords);
              }
            }
          } else {
            // No Google Sheet: directly display real-time Firestore records
            if (isSubscribed) {
              setCandidates(firestoreRecords);
            }
          }
        } catch (err) {
          console.error('Error in real-time sync / fetch pipeline:', err);
          // Fallback to direct Firestore records if sheet reading fails
          if (isSubscribed) {
            setCandidates(firestoreRecords);
          }
        } finally {
          if (isSubscribed) {
            setIsLoadingCandidates(false);
          }
        }
      },
      (error) => {
        console.error('Firestore real-time subscription error:', error);
        if (isSubscribed) {
          setIsLoadingCandidates(false);
        }
      }
    );

    return () => {
      isSubscribed = false;
      unsubscribe();
    };
  }, [user, token, spreadsheetId]);

  const loadCandidates = async () => {
    if (!user) return;
    setIsLoadingCandidates(true);
    try {
      if (token && spreadsheetId) {
        const records = await readCandidatesFromSheet(token, spreadsheetId);
        setCandidates(records);
      } else {
        const records = await getCandidatesFromFirestore();
        setCandidates(records);
      }
    } catch (err) {
      console.error('Error refreshing candidates:', err);
    } finally {
      setIsLoadingCandidates(false);
    }
  };

  const handleSignIn = async () => {
    setIsLoggingIn(true);
    setSignInError(null);
    try {
      const result = await googleSignIn();
      if (result) {
        onLogin(result.user, result.accessToken);
      }
    } catch (err: any) {
      console.error('Sign-in error:', err);
      setSignInError(err?.message || String(err));
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    onLogout();
    setCandidates([]);
  };

  const provisionSheet = async () => {
    if (!token) return;
    setIsProvisioningSheet(true);
    try {
      const { id, url } = await createRecruitmentSheet(token);
      onUpdateSpreadsheet(id, url);
    } catch (err: any) {
      alert(err.message || 'Failed to create Google Sheet');
    } finally {
      setIsProvisioningSheet(false);
    }
  };

  const provisionDoc = async () => {
    if (!token) return;
    setIsProvisioningDoc(true);
    try {
      const { id, url } = await createRecruitmentManual(token);
      onUpdateDocument(id, url);
    } catch (err: any) {
      alert(err.message || 'Failed to create Google Doc');
    } finally {
      setIsProvisioningDoc(false);
    }
  };

  const openConfirmation = (type: 'screen' | 'schedule' | 'select' | 'reject', candidate: ApplicantRecord) => {
    setSelectedCandidate(candidate);
    setActionType(type);
    setIsConfirmingAction(true);
    setActionSuccess(null);
    setActionError(null);
    setInterviewDateTime('');
  };

  const handleConfirmAction = async () => {
    if (!selectedCandidate || !actionType) return;

    setActionProgress(true);
    setActionError(null);

    const email = selectedCandidate.email;
    const name = selectedCandidate.fullName;
    const idx = (selectedCandidate as any).rowIndex;
    const candidateId = (selectedCandidate as any).id;

    try {
      let statusValue: 'Received' | 'Screened' | 'Interview Scheduled' | 'Selected' | 'Rejected' = 'Received';
      let readableTime = '';

      if (actionType === 'screen') {
        statusValue = 'Screened';
      } else if (actionType === 'schedule') {
        if (!interviewDateTime) {
          throw new Error('Please select a valid date and time for the interview');
        }
        statusValue = 'Interview Scheduled';
        readableTime = new Date(interviewDateTime).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      } else if (actionType === 'select') {
        statusValue = 'Selected';
      } else if (actionType === 'reject') {
        statusValue = 'Rejected';
      }

      // 1. Update Sheets if connected
      if (token && spreadsheetId && idx !== undefined) {
        if (actionType === 'screen') {
          await updateCandidateStatusInSheet(token, spreadsheetId, idx, 'Screened');
          await sendConfirmationEmail(token, email, name, selectedCandidate.preferredLocation);
        } else if (actionType === 'schedule') {
          await updateCandidateStatusInSheet(token, spreadsheetId, idx, 'Interview Scheduled', readableTime);
          await scheduleInterviewOnCalendar(token, email, name, interviewDateTime);
          await sendConfirmationEmail(token, email, name, selectedCandidate.preferredLocation);
        } else if (actionType === 'select') {
          await updateCandidateStatusInSheet(token, spreadsheetId, idx, 'Selected');
        } else if (actionType === 'reject') {
          await updateCandidateStatusInSheet(token, spreadsheetId, idx, 'Rejected');
        }
      }

      // 2. Update Firestore if ID is present
      if (candidateId) {
        await updateCandidateStatusInFirestore(candidateId, statusValue, readableTime || undefined);
      }

      // 3. Success message
      if (actionType === 'screen') {
        setActionSuccess(`Candidate ${name} was screened successfully!`);
      } else if (actionType === 'schedule') {
        setActionSuccess(`Interview scheduled for ${name} at ${readableTime}. Calendar event & email sent!`);
      } else if (actionType === 'select') {
        setActionSuccess(`Candidate ${name} has been selected successfully!`);
      } else if (actionType === 'reject') {
        setActionSuccess(`Candidate ${name} has been marked as rejected.`);
      }

      // Reload databases
      await loadCandidates();
      setTimeout(() => {
        setIsConfirmingAction(false);
        setSelectedCandidate(null);
        setActionType(null);
      }, 2500);

    } catch (err: any) {
      setActionError(err.message || 'An error occurred during operation execution');
    } finally {
      setActionProgress(false);
    }
  };

  // Filter and Search candidates
  const filteredCandidates = candidates.filter(candidate => {
    const matchesSearch =
      candidate.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      candidate.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      candidate.highestQualification.toLowerCase().includes(searchQuery.toLowerCase()) ||
      candidate.district.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === 'All' || candidate.status === statusFilter;
    const matchesQual = qualificationFilter === 'All' || candidate.highestQualification.includes(qualificationFilter);

    return matchesSearch && matchesStatus && matchesQual;
  });

  return (
    <div id="hr-dashboard-container" className="space-y-6">
      {/* 1. AUTHENTICATION & SUMMARY STATUS */}
      {!user ? (
        <div className="max-w-md mx-auto my-12 p-8 bg-white rounded-lg shadow-sm border-[1px] border-slate-200 text-center font-sans">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center text-blue-900 mx-auto mb-5 border-[1px] border-blue-100">
            <SlidersHorizontal size={32} />
          </div>
          <h2 className="text-xl font-bold text-blue-900 mb-2">TVS HR Operations Console</h2>
          <p className="text-sm text-slate-500 mb-6 leading-relaxed">
            Please sign in with your Google Workspace account to provision databases, generate hiring manuals, and manage candidate screenings.
          </p>

          {/* GSI Material Button Style */}
          <button
            onClick={handleSignIn}
            disabled={isLoggingIn}
            className="gsi-material-button w-full cursor-pointer flex items-center justify-center bg-white hover:bg-gray-50 text-gray-700 border-[1px] border-gray-300 rounded-[3px] px-4 py-2.5 transition-colors focus:ring-2 focus:ring-slate-900/10 focus:outline-none font-semibold text-sm shadow-sm"
          >
            <div className="gsi-material-button-content-wrapper flex items-center space-x-3">
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block', width: '20px', height: '20px' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                  <path fill="none" d="M0 0h48v48H0z"></path>
                </svg>
              </div>
              <span className="gsi-material-button-contents">{isLoggingIn ? 'Authenticating...' : 'Sign in with Google'}</span>
            </div>
          </button>

          <p className="mt-3.5 text-[11px] text-amber-700 bg-amber-50 border-[1px] border-amber-100 rounded-[3px] p-2.5 text-left flex items-start gap-2 leading-relaxed font-sans">
            <Info size={14} className="shrink-0 mt-0.5 text-amber-600" />
            <span>
              <strong>Iframe Notice:</strong> Google OAuth popups are often blocked inside embedded iframe previews. If sign-in fails or popups block, please click the <strong>"Open App"</strong> button at the top-right of your workspace to complete sign-in in a standalone tab!
            </span>
          </p>

          {signInError && (
            <div className="mt-6 p-4 bg-rose-50 border-[1px] border-rose-200 text-rose-900 rounded-[3px] text-left text-xs space-y-3 shadow-sm animate-fadeIn">
              <div className="flex items-start gap-2 font-semibold text-rose-800">
                <AlertCircle className="shrink-0 mt-0.5" size={16} />
                <span>Google Sign-In Error</span>
              </div>
              <p className="text-[11px] leading-relaxed text-rose-700">
                <strong>Error Details:</strong> {signInError}
              </p>
              
              <div className="border-t-[1px] border-rose-100 pt-3.5 space-y-2 text-slate-700 font-sans">
                <p className="font-bold uppercase text-[9px] tracking-wider text-slate-500">
                  Troubleshooting Instructions:
                </p>
                <ol className="list-decimal list-inside space-y-1.5 text-[11px] leading-relaxed pl-1">
                  <li>
                    <strong className="text-slate-900">Check Popup Blocker:</strong> If a popup didn't open or closed immediately, look at your browser's address bar for a blocked popup icon. Select "Always allow popups" and try again.
                  </li>
                  <li>
                    <strong className="text-slate-900">Use a New Tab (Recommended):</strong> Standard OAuth popups can fail inside embedded iframe previews. Click the <strong className="text-blue-800">"Open App"</strong> button at the top-right of the AI Studio workspace to launch the app in a standalone tab, and complete sign-in there!
                  </li>
                  <li>
                    <strong className="text-slate-900">Add Authorized Domain:</strong> Make sure this preview domain is allowed in your Firebase console. Go to <strong className="text-slate-900">Firebase Console &gt; Authentication &gt; Settings &gt; Authorized Domains</strong> and register:
                    <div className="mt-1.5 p-1.5 bg-white border-[1px] border-slate-200 rounded-[3px] font-mono text-[9px] select-all overflow-x-auto text-slate-800">
                      {window.location.hostname || 'ais-dev-mvzawlu4fjiqwr7uiwwwsg-206518335243.asia-southeast1.run.app'}
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Authenticated HR Info Banner */}
          <div className="bg-white rounded-lg shadow-sm border-[1px] border-slate-200/80 p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 font-sans">
            <div className="flex items-center space-x-3.5">
              {user.photoURL ? (
                <img src={user.photoURL} referrerPolicy="no-referrer" alt={user.displayName || 'HR'} className="w-12 h-12 rounded-full border-[1px] border-blue-700" />
              ) : (
                <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-slate-800 font-bold border-[1px] border-slate-200">
                  {user.displayName?.charAt(0) || 'H'}
                </div>
              )}
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-slate-900 text-base">{user.displayName || 'HR Operations Officer'}</h3>
                  <span className="text-[10px] bg-emerald-50 text-emerald-700 border-[1px] border-emerald-100 font-bold px-1.5 py-0.5 rounded uppercase">Authorized</span>
                </div>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>

            <div className="flex items-center space-x-3 w-full md:w-auto justify-end">
              <button
                onClick={handleSignOut}
                className="flex items-center space-x-1.5 px-3 py-1.5 border-[1px] border-slate-200 hover:border-slate-400 hover:bg-rose-50 hover:text-rose-600 rounded text-xs font-semibold text-slate-600 transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {/* 2. PROVISIONING CENTER */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 font-sans">
            {/* Sheets provisioning */}
            <div className="bg-white rounded-lg shadow-sm border-[1px] border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2 bg-emerald-50 text-emerald-700 border-[1px] border-emerald-100 rounded-[3px]">
                    <FileSpreadsheet size={20} />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">Google Sheets Database</h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed mb-6">
                  Automatically create a professionally formatted Google Sheet to act as your centralized recruitment registry. This includes freezing headers, customizing navy theme, and adding filtering indices.
                </p>
              </div>

              {spreadsheetId ? (
                <div className="space-y-3">
                  <div className="flex items-center space-x-2.5 p-2.5 bg-emerald-50 border-[1px] border-emerald-100 text-emerald-800 rounded-[3px] text-xs font-medium">
                    <CheckCircle size={16} className="text-emerald-600 shrink-0" />
                    <span className="truncate">Connected: <strong>TVS Freshers Database</strong></span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={spreadsheetUrl || ''}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs rounded shadow transition-colors"
                    >
                      <span>Open Google Sheet</span>
                      <ExternalLink size={12} />
                    </a>
                    <button
                      onClick={provisionSheet}
                      disabled={isProvisioningSheet}
                      className="p-2 border-[1px] border-slate-200 hover:border-slate-400 hover:bg-slate-50 rounded text-slate-500 transition-colors"
                      title="Reprovision Spreadsheet"
                    >
                      <RefreshCw size={14} className={isProvisioningSheet ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={provisionSheet}
                  disabled={isProvisioningSheet}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded transition-colors cursor-pointer shadow-sm shadow-blue-100"
                >
                  {isProvisioningSheet ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Creating Spreadsheet...</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet size={14} />
                      <span>Generate Google Sheets Database</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {/* Docs provisioning */}
            <div className="bg-white rounded-lg shadow-sm border-[1px] border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2 bg-blue-50 text-blue-700 border-[1px] border-blue-100 rounded-[3px]">
                    <FileText size={20} />
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">Recruitment Manual (Docs)</h3>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed mb-6 font-sans">
                  Build and write a high-fidelity onboarding booklet and recruitment process Standard Operating Procedure (SOP) titled <strong>TVS Freshers Recruitment Process</strong> inside your Google Drive.
                </p>
              </div>

              {documentId ? (
                <div className="space-y-3">
                  <div className="flex items-center space-x-2.5 p-2.5 bg-blue-50 border-[1px] border-blue-100 text-blue-850 rounded-[3px] text-xs font-medium">
                    <CheckCircle size={16} className="text-blue-600 shrink-0" />
                    <span className="truncate">Generated: <strong>TVS Recruitment SOP</strong></span>
                  </div>
                  <div className="flex items-center gap-2 font-sans">
                    <a
                      href={documentUrl || ''}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center space-x-1.5 px-4 py-2 bg-blue-650 hover:bg-blue-700 text-white font-semibold text-xs rounded shadow transition-colors"
                    >
                      <span>Open Google Doc</span>
                      <ExternalLink size={12} />
                    </a>
                    <button
                      onClick={provisionDoc}
                      disabled={isProvisioningDoc}
                      className="p-2 border-[1px] border-slate-200 hover:border-slate-400 hover:bg-slate-50 rounded text-slate-500 transition-colors"
                      title="Reprovision Document"
                    >
                      <RefreshCw size={14} className={isProvisioningDoc ? 'animate-spin' : ''} />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={provisionDoc}
                  disabled={isProvisioningDoc}
                  className="w-full flex items-center justify-center space-x-2 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs rounded transition-colors cursor-pointer shadow-sm shadow-blue-100"
                >
                  {isProvisioningDoc ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      <span>Creating Document...</span>
                    </>
                  ) : (
                    <>
                      <FileText size={14} />
                      <span>Generate Onboarding Booklet (Google Doc)</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* 3. CANDIDATE WORKSPACE MANAGEMENT */}
          {user && (
            <div className="bg-white rounded-lg shadow-sm border-[1px] border-slate-200/80 overflow-hidden font-sans">
              <div className="p-5 border-b-[1px] border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-50">
                <div>
                  <h3 className="font-bold text-slate-900 text-base flex flex-wrap items-center gap-2">
                    <span>Master Candidate Database</span>
                    <span className="text-xs font-semibold bg-slate-200 text-slate-800 px-2 py-0.5 rounded">
                      {filteredCandidates.length} Records
                    </span>
                    {spreadsheetId ? (
                      <span className="text-[10px] bg-emerald-50 text-emerald-700 border-[1px] border-emerald-100 font-bold px-2 py-0.5 rounded">
                        Google Sheets + Firestore Sync Active
                      </span>
                    ) : (
                      <span className="text-[10px] bg-blue-50 text-blue-700 border-[1px] border-blue-100 font-bold px-2 py-0.5 rounded animate-pulse">
                        Firestore Cloud Database Active
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {spreadsheetId 
                      ? "Real-time candidate records synchronized with linked Google Spreadsheet and secure Firestore database"
                      : "Real-time candidate records secured in active Cloud Firestore database"}
                  </p>
                </div>
                <button
                  onClick={loadCandidates}
                  disabled={isLoadingCandidates}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-white border-[1px] border-slate-200 hover:border-slate-400 rounded text-xs font-semibold text-slate-700 transition-all cursor-pointer"
                >
                  <RefreshCw size={12} className={isLoadingCandidates ? 'animate-spin' : ''} />
                  <span>Refresh DB</span>
                </button>
              </div>

              {/* Filters */}
              <div className="p-4 border-b-[1px] border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <input
                    type="text"
                    placeholder="Search candidate by name, district..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full px-3 py-2 border-[1px] border-slate-200 hover:border-slate-400 rounded-[3px] text-xs focus:ring-[1px] focus:ring-slate-900/10 focus:border-slate-800 focus:outline-none transition-all duration-150"
                  />
                </div>
                <div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full px-3 py-2 border-[1px] border-slate-200 hover:border-slate-400 rounded-[3px] text-xs focus:ring-[1px] focus:ring-slate-900/10 focus:border-slate-800 focus:outline-none bg-white transition-all duration-150"
                  >
                    <option value="All">Filter Status: All</option>
                    <option value="Received">Received</option>
                    <option value="Screened">Screened</option>
                    <option value="Interview Scheduled">Interview Scheduled</option>
                    <option value="Selected">Selected</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <select
                    value={qualificationFilter}
                    onChange={(e) => setQualificationFilter(e.target.value)}
                    className="w-full px-3 py-2 border-[1px] border-slate-200 hover:border-slate-400 rounded-[3px] text-xs focus:ring-[1px] focus:ring-slate-900/10 focus:border-slate-800 focus:outline-none bg-white transition-all duration-150"
                  >
                    <option value="All">Filter Degree: All</option>
                    <option value="10th">10th</option>
                    <option value="Intermediate">Intermediate / 12th</option>
                    <option value="ITI">ITI</option>
                    <option value="Diploma">Diploma</option>
                    <option value="B.E.">B.E. / B.Tech</option>
                    <option value="Degree">General Degree</option>
                    <option value="MBA">MBA / PG</option>
                  </select>
                </div>
              </div>

              {/* Candidates Table */}
              <div className="overflow-x-auto">
                {isLoadingCandidates ? (
                  <div className="p-12 text-center flex flex-col items-center justify-center space-y-2">
                    <RefreshCw size={24} className="animate-spin text-slate-800" />
                    <span className="text-xs text-gray-500 font-medium">Synchronizing with Google Spreadsheet registry...</span>
                  </div>
                ) : filteredCandidates.length === 0 ? (
                  <div className="p-12 text-center text-gray-500 flex flex-col items-center justify-center space-y-1.5">
                    <Info size={28} className="text-gray-300" />
                    <p className="text-sm font-semibold text-gray-800">No applicants registered</p>
                    <p className="text-xs text-gray-400">Applications filled out in the Portal tab will populate instantly in this registry.</p>
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                        <th className="py-3 px-4">Candidate & Location</th>
                        <th className="py-3 px-4">Stream / Qualification</th>
                        <th className="py-3 px-4">Fresher Status</th>
                        <th className="py-3 px-4">Applied Date</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 text-xs">
                      {filteredCandidates.map((candidate, i) => (
                        <tr key={i} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-slate-800">{candidate.fullName}</div>
                            <div className="text-[10px] text-gray-500">{candidate.district}, {candidate.state}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-800">{candidate.highestQualification}</div>
                            <div className="text-[10px] text-gray-500">{candidate.branch || 'General'}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            {candidate.isFresher === 'Yes' ? (
                              <span className="bg-emerald-50 text-emerald-800 font-semibold px-2 py-0.5 rounded-full text-[10px]">Yes, Fresher</span>
                            ) : (
                              <span className="bg-amber-50 text-amber-800 font-semibold px-2 py-0.5 rounded-full text-[10px]">
                                Experienced ({candidate.experienceYears}Y)
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-gray-500">{candidate.timestamp.split(',')[0]}</td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                                candidate.status === 'Received'
                                  ? 'bg-blue-100 text-blue-800'
                                  : candidate.status === 'Screened'
                                  ? 'bg-purple-100 text-purple-800'
                                  : candidate.status === 'Interview Scheduled'
                                  ? 'bg-amber-100 text-amber-800'
                                  : candidate.status === 'Selected'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {candidate.status}
                            </span>
                            {candidate.interviewDate && (
                              <div className="text-[9px] text-amber-800 font-medium mt-1 flex items-center gap-1">
                                <Clock size={10} />
                                {candidate.interviewDate}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                            {candidate.status === 'Received' && (
                              <button
                                onClick={() => openConfirmation('screen', candidate)}
                                className="px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 font-bold rounded text-[10px] cursor-pointer"
                              >
                                Screen Profile
                              </button>
                            )}
                            {(candidate.status === 'Received' || candidate.status === 'Screened') && (
                              <button
                                onClick={() => openConfirmation('schedule', candidate)}
                                className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 font-bold rounded text-[10px] cursor-pointer"
                              >
                                Schedule Interview
                              </button>
                            )}
                            {candidate.status === 'Interview Scheduled' && (
                              <>
                                <button
                                  onClick={() => openConfirmation('select', candidate)}
                                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold rounded text-[10px] cursor-pointer"
                                >
                                  Mark Selected
                                </button>
                                <button
                                  onClick={() => openConfirmation('reject', candidate)}
                                  className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded text-[10px] cursor-pointer"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. USER ACTION CONFIRMATION MODAL (MANDATORY RULE COMPLIANCE) */}
      <AnimatePresence>
        {isConfirmingAction && selectedCandidate && actionType && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 font-sans">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg max-w-md w-full shadow-lg border-[1px] border-slate-200 overflow-hidden font-sans"
            >
              <div className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between border-b-[1px] border-blue-950">
                <h3 className="font-bold text-sm tracking-wide uppercase">Confirm Workspace Action</h3>
                <button
                  disabled={actionProgress}
                  onClick={() => setIsConfirmingAction(false)}
                  className="text-slate-300 hover:text-white text-sm"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="flex items-start space-x-3.5">
                  <div className="p-2.5 bg-blue-50 text-blue-900 rounded-full mt-0.5 border-[1px] border-blue-100">
                    <Info size={20} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">
                      {actionType === 'screen' && 'Confirm Screening Review'}
                      {actionType === 'schedule' && 'Schedule In-person Interview'}
                      {actionType === 'select' && 'Confirm Candidate Selection'}
                      {actionType === 'reject' && 'Confirm Candidate Rejection'}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">
                      Executing this will immediately alter Brakes India's connected Google Sheet data.
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border-[1px] border-slate-200 rounded-[3px] p-3.5 space-y-1.5 text-xs">
                  <p className="text-slate-500">Target Candidate Profile:</p>
                  <p className="font-semibold text-slate-900">{selectedCandidate.fullName}</p>
                  <p className="text-gray-600 font-sans">Email: {selectedCandidate.email}</p>
                  <p className="text-gray-600 font-sans">Degree: {selectedCandidate.highestQualification}</p>
                </div>

                {/* Sub-inputs for Scheduling */}
                {actionType === 'schedule' && (
                  <div className="space-y-1.5 pt-2">
                    <label htmlFor="interview_time" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                      Select Interview Date & Time <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="datetime-local"
                      id="interview_time"
                      value={interviewDateTime}
                      onChange={(e) => setInterviewDateTime(e.target.value)}
                      className="w-full px-3 py-2 border-[1px] border-slate-200 rounded-[3px] text-xs focus:ring-1 focus:ring-slate-900/10 focus:border-slate-800 focus:outline-none transition-all duration-150"
                    />
                    <span className="text-[10px] text-slate-400 leading-relaxed block font-sans">
                      Scheduling an interview will create a live Google Calendar block and trigger an automated screening notification to the candidate via Gmail.
                    </span>
                  </div>
                )}

                {/* Automation feedback logs */}
                <div className="text-xs text-slate-500 space-y-1 bg-blue-50/50 p-3 rounded-[3px] border-[1px] border-blue-100 font-sans">
                  <p className="font-semibold text-slate-800">Automations Triggers:</p>
                  {actionType === 'screen' && (
                    <>
                      <p className="flex items-center gap-1.5">✓ Write Status: "Screened" in Sheets Column AG</p>
                      <p className="flex items-center gap-1.5">✓ Send applicant confirmation via Gmail API</p>
                    </>
                  )}
                  {actionType === 'schedule' && (
                    <>
                      <p className="flex items-center gap-1.5">✓ Write Status: "Interview Scheduled" in Sheets AG</p>
                      <p className="flex items-center gap-1.5">✓ Write Interview Time in Sheets Column AH</p>
                      <p className="flex items-center gap-1.5">✓ Create Google Calendar invitation card</p>
                      <p className="flex items-center gap-1.5">✓ Send screening invite via Gmail API</p>
                    </>
                  )}
                  {actionType === 'select' && <p>✓ Change status to Selected inside master sheet</p>}
                  {actionType === 'reject' && <p>✓ Change status to Rejected inside master sheet</p>}
                </div>

                {actionSuccess && (
                  <div className="p-3 bg-emerald-50 border-[1px] border-emerald-150 text-emerald-800 rounded-[3px] text-xs font-semibold flex items-center gap-2">
                    <CheckCircle size={14} />
                    <span>{actionSuccess}</span>
                  </div>
                )}

                {actionError && (
                  <div className="p-3 bg-rose-50 border-[1px] border-rose-150 text-rose-700 rounded-[3px] text-xs font-semibold flex items-center gap-2">
                    <AlertCircle size={14} />
                    <span>{actionError}</span>
                  </div>
                )}
              </div>

              <div className="bg-slate-50 px-6 py-4 flex justify-end gap-2.5 border-t-[1px] border-slate-200">
                <button
                  type="button"
                  disabled={actionProgress}
                  onClick={() => setIsConfirmingAction(false)}
                  className="px-4 py-2 border-[1px] border-slate-200 hover:border-slate-400 hover:bg-slate-100 text-slate-800 text-xs font-bold rounded-[3px] cursor-pointer transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmAction}
                  disabled={actionProgress}
                  className={`px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-[3px] shadow-sm shadow-blue-100 cursor-pointer transition-colors flex items-center gap-1.5 ${
                    actionProgress ? 'opacity-55 cursor-not-allowed' : ''
                  }`}
                >
                  {actionProgress ? (
                    <>
                      <RefreshCw size={12} className="animate-spin" />
                      <span>Triggering Workspace...</span>
                    </>
                  ) : (
                    <span>Execute Workplace Flow</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
