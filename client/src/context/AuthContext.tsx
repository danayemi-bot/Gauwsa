import { createContext, useState, useEffect, useRef, type ReactNode } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  BOOTSTRAP_ADMIN_EMAIL,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (token: string, user: User) => void;
  loginWithGoogle: () => Promise<User>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (params: {
    email: string;
    username: string;
    name: string;
    password: string;
  }) => Promise<{ verified: boolean }>;
  sendResetEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextType | undefined>(undefined);

function sanitizeUsername(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 45);
  return cleaned.length >= 2 ? cleaned : `member_${Date.now().toString(36).slice(-4)}`;
}

const syncInFlight = new Map<string, Promise<User>>();

function syncUserProfile(
  fbUser: FirebaseUser,
  overrideName?: string,
  overrideUsername?: string,
): Promise<User> {
  const existingPromise = syncInFlight.get(fbUser.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async (): Promise<User> => {
    const userDocPath = `users/${fbUser.uid}`;
    const userRef = doc(db, 'users', fbUser.uid);

    let snap;
    try {
      snap = await getDoc(userRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userDocPath);
    }

    const fallbackName = (overrideName || fbUser.displayName || fbUser.email?.split('@')[0] || 'Member')
      .trim()
      .slice(0, 100);
    const fallbackUsername = sanitizeUsername(
      overrideUsername || fbUser.email?.split('@')[0] || fbUser.uid.slice(0, 8),
    );

    let name = fallbackName;
    let username = fallbackUsername;
    let role = 'STUDENT';

    if (!snap.exists()) {
      try {
        await setDoc(userRef, {
          uid: fbUser.uid,
          name: fallbackName,
          username: fallbackUsername,
          role: 'STUDENT',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userDocPath);
      }

      const privatePath = `users/${fbUser.uid}/private/info`;
      try {
        await setDoc(doc(db, 'users', fbUser.uid, 'private', 'info'), {
          uid: fbUser.uid,
          email: (fbUser.email || '').slice(0, 200),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, privatePath);
      }
    } else {
      const data = snap.data();
      name = typeof data.name === 'string' && data.name ? data.name : fallbackName;
      username = typeof data.username === 'string' && data.username ? data.username : fallbackUsername;
      role = typeof data.role === 'string' && data.role ? data.role : 'STUDENT';
    }

    let isAdmin =
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    if (!isAdmin) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
        isAdmin = adminSnap.exists();
      } catch {
        isAdmin = false;
      }
    }

    return {
      id: fbUser.uid,
      name,
      username,
      email: fbUser.email || '',
      role: isAdmin ? 'ADMIN' : role,
    };
  })().finally(() => {
    syncInFlight.delete(fbUser.uid);
  });

  syncInFlight.set(fbUser.uid, run);
  return run;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const authActionActiveRef = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (authActionActiveRef.current) {
        return;
      }

      if (!fbUser || fbUser.isAnonymous) {
        setUser(null);
        setToken(null);
        setIsLoading(false);
        return;
      }

      try {
        const [idToken, profile] = await Promise.all([
          fbUser.getIdToken(),
          syncUserProfile(fbUser),
        ]);
        setToken(idToken);
        setUser(profile);
      } catch (error) {
        console.error('Failed to initialize authenticated user:', error);
        setUser(null);
        setToken(null);
      } finally {
        setIsLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const login = (newToken: string, newUser: User) => {
    setToken(newToken);
    setUser(newUser);
  };

  const loginWithGoogle = async (): Promise<User> => {
    authActionActiveRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const [idToken, profile] = await Promise.all([
        cred.user.getIdToken(),
        syncUserProfile(cred.user),
      ]);
      setToken(idToken);
      setUser(profile);
      return profile;
    } finally {
      authActionActiveRef.current = false;
    }
  };

  const loginWithEmail = async (email: string, password: string): Promise<User> => {
    authActionActiveRef.current = true;
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const [idToken, profile] = await Promise.all([
        cred.user.getIdToken(),
        syncUserProfile(cred.user),
      ]);
      setToken(idToken);
      setUser(profile);
      return profile;
    } finally {
      authActionActiveRef.current = false;
    }
  };

  const registerWithEmail = async (params: {
    email: string;
    username: string;
    name: string;
    password: string;
  }): Promise<{ verified: boolean }> => {
    authActionActiveRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password,
      );
      await updateProfile(cred.user, { displayName: params.name.trim().slice(0, 100) });

      const [idToken, profile] = await Promise.all([
        cred.user.getIdToken(),
        syncUserProfile(cred.user, params.name, params.username),
      ]);
      setToken(idToken);
      setUser(profile);
      return { verified: true };
    } finally {
      authActionActiveRef.current = false;
    }
  };

  const sendResetEmail = async (email: string): Promise<void> => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        login,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        sendResetEmail,
        logout,
        isLoading,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
