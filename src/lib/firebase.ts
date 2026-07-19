import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore, collection, addDoc, getDocs, doc, updateDoc, query, orderBy, onSnapshot } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ApplicantRecord } from '../types';

// Initialize Firebase App if not already done
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export const provider = new GoogleAuthProvider();

// Add Google Workspace scopes requested by the user
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/documents');
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/calendar');
provider.addScope('https://www.googleapis.com/auth/gmail.send');

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener. Call this on app load.
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        // Since Firebase Auth onAuthStateChanged alone doesn't give us the OAuth access token
        // without a re-trigger, we'll try to retrieve the token.
        // In this environment, we can check if there's a cached token or require sign-in to get the token.
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Must be called from a button click or user interaction
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Auth. Please ensure all scopes are authorized.');
    }

    cachedAccessToken = credential.accessToken;
    // Store in session storage temporarily to maintain token across simple hot-reloads if necessary
    sessionStorage.setItem('temp_g_token', cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  if (!cachedAccessToken) {
    cachedAccessToken = sessionStorage.getItem('temp_g_token');
  }
  return cachedAccessToken;
};

export const logout = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  sessionStorage.removeItem('temp_g_token');
};

// Initialize Firestore
export const db = getFirestore(app);

// Helper to save a candidate application to Firestore
export const addCandidateToFirestore = async (candidate: ApplicantRecord): Promise<string> => {
  try {
    const docRef = await addDoc(collection(db, 'candidates'), candidate);
    return docRef.id;
  } catch (error) {
    console.error('Error adding candidate to Firestore:', error);
    throw error;
  }
};

// Helper to get candidates from Firestore
export const getCandidatesFromFirestore = async (): Promise<ApplicantRecord[]> => {
  try {
    const q = query(collection(db, 'candidates'), orderBy('timestamp', 'desc'));
    const querySnapshot = await getDocs(q);
    const records: ApplicantRecord[] = [];
    querySnapshot.forEach((docSnap) => {
      records.push({
        id: docSnap.id,
        ...docSnap.data()
      } as any);
    });
    return records;
  } catch (error) {
    console.error('Error fetching candidates from Firestore:', error);
    throw error;
  }
};

// Helper to update a candidate status in Firestore
export const updateCandidateStatusInFirestore = async (
  candidateId: string, 
  status: 'Received' | 'Screened' | 'Interview Scheduled' | 'Selected' | 'Rejected',
  interviewDate?: string
): Promise<void> => {
  try {
    const candidateRef = doc(db, 'candidates', candidateId);
    const updateData: any = { status };
    if (interviewDate !== undefined) {
      updateData.interviewDate = interviewDate;
    }
    await updateDoc(candidateRef, updateData);
  } catch (error) {
    console.error('Error updating candidate status in Firestore:', error);
    throw error;
  }
};

// Helper to subscribe to real-time candidate updates from Firestore
export const subscribeToCandidates = (
  onUpdate: (candidates: ApplicantRecord[]) => void,
  onError: (error: any) => void
) => {
  const q = query(collection(db, 'candidates'), orderBy('timestamp', 'desc'));
  return onSnapshot(
    q,
    (querySnapshot) => {
      const records: ApplicantRecord[] = [];
      querySnapshot.forEach((docSnap) => {
        records.push({
          id: docSnap.id,
          ...docSnap.data()
        } as any);
      });
      onUpdate(records);
    },
    (error) => {
      console.error('Firestore Real-time sync subscription error:', error);
      onError(error);
    }
  );
};

