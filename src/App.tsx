import { useState, useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { initAuth, addCandidateToFirestore } from './lib/firebase';
import { appendCandidateToSheet, sendConfirmationEmail } from './lib/workspace';
import { CandidateFormData, ApplicantRecord } from './types';
import CandidateForm from './components/CandidateForm';
import AdminDashboard from './components/AdminDashboard';
import AutomationGuide from './components/AutomationGuide';
import {
  User,
  Sliders,
  HelpCircle,
  Award,
  Sparkles,
  ExternalLink,
  Menu,
  X,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  // Detect if url path, hash, or query represents secure admin view
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    const search = window.location.search;
    return path.includes('/admin') || hash.includes('/admin') || search.includes('view=admin');
  });

  const [activeTab, setActiveTab] = useState<'portal' | 'admin' | 'guide'>(() => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    const search = window.location.search;
    const isSpecial = path.includes('/admin') || hash.includes('/admin') || search.includes('view=admin');
    return isSpecial ? 'admin' : 'portal';
  });

  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  
  // Stored Spreadsheet & Doc reference state
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => localStorage.getItem('tvs_sheet_id'));
  const [spreadsheetUrl, setSpreadsheetUrl] = useState<string | null>(() => localStorage.getItem('tvs_sheet_url'));
  const [documentId, setDocumentId] = useState<string | null>(() => localStorage.getItem('tvs_doc_id'));
  const [documentUrl, setDocumentUrl] = useState<string | null>(() => localStorage.getItem('tvs_doc_url'));

  // Local sandbox backup array if sheets aren't provisioned yet
  const [localCandidates, setLocalCandidates] = useState<ApplicantRecord[]>(() => {
    const cached = localStorage.getItem('tvs_local_candidates');
    return cached ? JSON.parse(cached) : [];
  });

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Initialize Auth state on load
  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, currentToken) => {
        setUser(currentUser);
        setToken(currentToken);
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  // Listen to path or hash changes to support SPA back & forth routing
  useEffect(() => {
    const handleRouteChange = () => {
      const path = window.location.pathname;
      const hash = window.location.hash;
      const search = window.location.search;
      const admin = path.includes('/admin') || hash.includes('/admin') || search.includes('view=admin');
      setIsAdminRoute(admin);
      setActiveTab(admin ? 'admin' : 'portal');
    };
    window.addEventListener('popstate', handleRouteChange);
    window.addEventListener('hashchange', handleRouteChange);
    return () => {
      window.removeEventListener('popstate', handleRouteChange);
      window.removeEventListener('hashchange', handleRouteChange);
    };
  }, []);

  // Sync state changes to local storage for persistence
  const updateSpreadsheet = (id: string, url: string) => {
    setSpreadsheetId(id);
    setSpreadsheetUrl(url);
    localStorage.setItem('tvs_sheet_id', id);
    localStorage.setItem('tvs_sheet_url', url);
  };

  const updateDocument = (id: string, url: string) => {
    setDocumentId(id);
    setDocumentUrl(url);
    localStorage.setItem('tvs_doc_id', id);
    localStorage.setItem('tvs_doc_url', url);
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
  };

  // Navigate securely to separate admin view
  const handleGoToAdmin = () => {
    window.location.hash = '/admin';
    setIsAdminRoute(true);
    setActiveTab('admin');
  };

  // Navigate back to the clean public portal
  const handleGoToPortal = () => {
    window.location.hash = '';
    window.location.pathname = '/';
    setIsAdminRoute(false);
    setActiveTab('portal');
  };

  // Submit Handler for Candidates Form
  const handleFormSubmission = async (candidateData: CandidateFormData) => {
    const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const newRecord: ApplicantRecord = {
      ...candidateData,
      timestamp,
      status: 'Received'
    };

    // 1. Store permanently in Firestore cloud database
    try {
      await addCandidateToFirestore(newRecord);
    } catch (dbErr) {
      console.error('Error saving candidate to Firestore database:', dbErr);
    }

    // 2. If spreadsheet is active and we have Google Token, write directly!
    if (token && spreadsheetId) {
      await appendCandidateToSheet(token, spreadsheetId, candidateData);
      
      // Also send Gmail alert to candidate instantly!
      try {
        await sendConfirmationEmail(token, candidateData.email, candidateData.fullName, candidateData.preferredLocation);
      } catch (err) {
        console.warn('Silent alert warning: email confirmation failed', err);
      }
    } else {
      // 3. Otherwise save in local sandbox storage for mock review
      const updatedList = [newRecord, ...localCandidates];
      setLocalCandidates(updatedList);
      localStorage.setItem('tvs_local_candidates', JSON.stringify(updatedList));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans border-[1px] border-slate-200">
      {/* GLOBAL SYSTEM BAR */}
      <div className="bg-slate-900 border-b-[1px] border-slate-800 text-white py-2 px-4 md:px-8 text-xs flex justify-between items-center z-10 font-sans">
        <div className="flex items-center space-x-2 text-[10px] uppercase font-bold tracking-wider text-slate-400">
          <Award size={12} className="text-blue-400 shrink-0" />
          <span>Brakes India Pvt Ltd Operations Engine</span>
        </div>
        <div className="flex items-center space-x-3.5">
          <span className="hidden sm:inline text-slate-400 text-[10px]">
            Connected Cloud API: <strong>Workspace v4</strong>
          </span>
          {user ? (
            <div className="flex items-center space-x-1 text-[10px] text-emerald-400 font-bold">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              <span>HR Online: {user.displayName}</span>
            </div>
          ) : (
            <span className="text-slate-400 text-[10px]">HR Offline Mode</span>
          )}
        </div>
      </div>

      {/* PRIMARY NAVIGATION HEADER */}
      <header className="bg-white border-b-[1px] border-slate-200/80 shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex justify-between items-center">
          <div className="flex items-center space-x-3 cursor-pointer group" onClick={handleGoToPortal}>
            {/* TVS HIGH FIDELITY BRAND ICON */}
            <div className="relative flex items-center justify-center w-11 h-11 bg-gradient-to-br from-[#122442] to-[#0c182d] rounded-[3px] border-[1px] border-[#1f375f] shadow-sm overflow-hidden select-none transition-all duration-150 group-hover:border-[#355d9b]">
              <div className="absolute top-0 right-0 w-2.5 h-full bg-red-600 transform skew-x-12 translate-x-1"></div>
              <span className="font-mono font-black text-white text-sm tracking-tighter pr-1 z-10">TVS</span>
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900 leading-tight">Brakes India Pvt Ltd</h1>
              <p className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Freshers Recruitment Division</p>
            </div>
          </div>

          {/* Render navigation ONLY if user has accessed the secure admin route */}
          {isAdminRoute ? (
            <>
              {/* Desktop Navigation for secure admin route */}
              <nav className="hidden md:flex items-center space-x-2">
                <button
                  onClick={handleGoToPortal}
                  className="flex items-center space-x-2 px-3 py-1.5 border-[1px] border-transparent hover:border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 rounded text-xs font-bold transition-all cursor-pointer duration-150"
                >
                  <User size={14} />
                  <span>Public Portal</span>
                </button>
                <button
                  onClick={() => setActiveTab('admin')}
                  className={`flex items-center space-x-2 px-3.5 py-1.5 border-[1px] rounded text-xs font-bold transition-all cursor-pointer duration-150 ${
                    activeTab === 'admin'
                      ? 'bg-blue-700 text-white border-blue-800 shadow-sm shadow-blue-100'
                      : 'border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Sliders size={14} />
                  <span>HR Operations Console</span>
                </button>
                <button
                  onClick={() => setActiveTab('guide')}
                  className={`flex items-center space-x-2 px-3.5 py-1.5 border-[1px] rounded text-xs font-bold transition-all cursor-pointer duration-150 ${
                    activeTab === 'guide'
                      ? 'bg-blue-700 text-white border-blue-800 shadow-sm shadow-blue-100'
                      : 'border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <HelpCircle size={14} />
                  <span>Automation SOP Guides</span>
                </button>
              </nav>

              {/* Mobile Menu Button for admin */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="md:hidden p-2 text-slate-600 hover:text-slate-900 border-[1px] border-transparent hover:border-slate-200 rounded focus:outline-none transition-all duration-150"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
            </>
          ) : (
            // Empty nav on public candidate portal to maintain alignment and secrecy
            <div className="hidden md:block text-[10px] uppercase font-bold tracking-widest text-slate-400 border-[1px] border-slate-200/60 bg-slate-50 px-2.5 py-1 rounded">
              RECRUITMENT PORTAL
            </div>
          )}
        </div>

        {/* Mobile Navigation Dropdown for admin route only */}
        <AnimatePresence>
          {isAdminRoute && mobileMenuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1.5"
            >
              <button
                onClick={() => {
                  handleGoToPortal();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center space-x-2.5 px-4 py-2.5 rounded text-xs font-bold transition-all cursor-pointer text-slate-600 hover:bg-slate-50"
              >
                <User size={14} />
                <span>Go to Candidate Portal</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('admin');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center space-x-2.5 px-4 py-2.5 rounded text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'admin' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Sliders size={14} />
                <span>HR Operations Console</span>
              </button>
              <button
                onClick={() => {
                  setActiveTab('guide');
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center space-x-2.5 px-4 py-2.5 rounded text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'guide' ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                <HelpCircle size={14} />
                <span>Automation SOP Guides</span>
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* CORE WRAPPER SECTION */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6">
        <AnimatePresence mode="wait">
          {activeTab === 'portal' && (
            <motion.div
              key="portal-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.12 }}
            >
              <div className="max-w-3xl mx-auto space-y-5">
                {/* Clean design notice message */}
                {spreadsheetId && (
                  <div className="bg-emerald-50 border-[1px] border-emerald-200 rounded-[3px] p-4 flex items-center justify-between text-xs font-sans">
                    <div className="flex items-center space-x-3">
                      <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-ping shrink-0" />
                      <p className="font-bold text-emerald-900">
                        Production Connection Active: Google Sheet Registered
                      </p>
                    </div>
                    <a
                      href={spreadsheetUrl || ''}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-emerald-700 hover:text-emerald-900 font-bold flex items-center gap-1 hover:underline"
                    >
                      <span>View Live DB</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                )}

                <CandidateForm
                  onFormSubmit={handleFormSubmission}
                  spreadsheetConnected={!!spreadsheetId}
                />
              </div>
            </motion.div>
          )}

          {activeTab === 'admin' && isAdminRoute && (
            <motion.div
              key="admin-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.12 }}
            >
              <AdminDashboard
                user={user}
                token={token}
                onLogin={(u, t) => {
                  setUser(u);
                  setToken(t);
                }}
                onLogout={handleLogout}
                spreadsheetId={spreadsheetId}
                documentId={documentId}
                spreadsheetUrl={spreadsheetUrl}
                documentUrl={documentUrl}
                onUpdateSpreadsheet={updateSpreadsheet}
                onUpdateDocument={updateDocument}
              />
            </motion.div>
          )}

          {activeTab === 'guide' && isAdminRoute && (
            <motion.div
              key="guide-view"
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -5 }}
              transition={{ duration: 0.12 }}
            >
              <AutomationGuide />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* FOOTER */}
      <footer className="bg-white border-t-[1px] border-slate-200 py-6 px-8 mt-12 text-xs text-slate-500 flex flex-col md:flex-row justify-between items-center gap-4 shrink-0 font-sans">
        <div className="text-center md:text-left">
          <p className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Brakes India Private Limited &copy; {new Date().getFullYear()}</p>
          <p className="text-[10px] text-slate-400 mt-0.5 font-medium">MTH Road, Padi, Chennai, Tamil Nadu – 600050 | Near Lucas TVS Bus Stop</p>
        </div>
        <div className="flex items-center gap-4 text-[10px] font-bold text-slate-600 uppercase tracking-widest font-sans">
          {/* Subtle Secure Admin link for administrative ease */}
          {!isAdminRoute ? (
            <button
              onClick={handleGoToAdmin}
              className="flex items-center gap-1.5 text-slate-400 hover:text-slate-800 transition-colors cursor-pointer"
            >
              <Lock size={11} />
              <span>HR Admin Console</span>
            </button>
          ) : (
            <button
              onClick={handleGoToPortal}
              className="flex items-center gap-1.5 text-blue-700 hover:text-blue-900 transition-colors cursor-pointer"
            >
              <span>Back to Portal</span>
            </button>
          )}
          <span className="text-slate-300">|</span>
          <span className="text-blue-700">Padi Facility active</span>
        </div>
      </footer>
    </div>
  );
}
