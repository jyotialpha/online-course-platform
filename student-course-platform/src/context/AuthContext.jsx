import { createContext, useState, useEffect, useContext, useRef, useCallback } from 'react';

const SESSION_DURATION_MS = 5 * 60 * 60 * 1000; // 5 hours auto-logout

const getTokenExpiryMs = (token) => {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length === 3) {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(base64));
      if (typeof payload.exp === 'number') {
        return payload.exp * 1000;
      }
    }
  } catch {
    // Fallback to stored session expiry below
  }
  const storedExpiry = Number(localStorage.getItem('sessionExpiresAt'));
  return Number.isFinite(storedExpiry) && storedExpiry > 0 ? storedExpiry : null;
};

const emptyUser = {
  isAuthenticated: false,
  role: 'guest',
  name: '',
  studentClass: '',
  email: '',
  username: '',
  profile: null,
  googleProfile: null,
  purchasedCourses: [],
};

const AuthContext = createContext({
  user: emptyUser,
  login: () => {},
  logout: () => {},
  updateUserProfile: () => {},
});

const buildUserState = (userData = {}) => {
  const resolvedName =
    userData.profile?.name ||
    userData.name ||
    userData.googleProfile?.name ||
    userData.username ||
    '';
  const resolvedClass = userData.profile?.studentClass || userData.studentClass || '';
  const resolvedEmail = userData.googleProfile?.email || userData.email || '';

  return {
    isAuthenticated: true,
    id: userData.id || userData._id || '',
    role: userData.role || 'guest',
    name: resolvedName,
    studentClass: resolvedClass,
    email: resolvedEmail,
    username: userData.username || resolvedName,
    profile: {
      name: userData.profile?.name || '',
      studentClass: resolvedClass,
    },
    googleProfile: {
      name: resolvedName,
      photoUrl: userData.googleProfile?.photoUrl || userData.photoUrl || '',
      email: resolvedEmail,
    },
    purchasedCourses: userData.purchasedCourses || [],
  };
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(emptyUser);
  const logoutTimerRef = useRef(null);

  const clearLogoutTimer = useCallback(() => {
    if (logoutTimerRef.current) {
      clearTimeout(logoutTimerRef.current);
      logoutTimerRef.current = null;
    }
  }, []);

  const logout = useCallback(() => {
    clearLogoutTimer();
    setUser(emptyUser);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('sessionExpiresAt');
  }, [clearLogoutTimer]);

  const scheduleAutoLogout = useCallback(
    (expiryMs) => {
      clearLogoutTimer();
      if (!expiryMs) return false;
      const remaining = expiryMs - Date.now();
      if (remaining <= 0) {
        logout();
        return false;
      }
      // Cap setTimeout delay to max safe 32-bit int
      const delay = Math.min(remaining, 2147483647);
      logoutTimerRef.current = setTimeout(() => {
        logout();
      }, delay);
      return true;
    },
    [clearLogoutTimer, logout]
  );

  // Restore session on mount & check 5-hour expiry
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      localStorage.removeItem('user');
      localStorage.removeItem('sessionExpiresAt');
      return;
    }

    const expiryMs = getTokenExpiryMs(token);
    if (!expiryMs || Date.now() >= expiryMs) {
      logout();
      return;
    }

    try {
      const userData = JSON.parse(localStorage.getItem('user')) || {};
      setUser(buildUserState(userData));
      scheduleAutoLogout(expiryMs);
    } catch {
      logout();
    }

    return () => clearLogoutTimer();
  }, [logout, scheduleAutoLogout, clearLogoutTimer]);

  // Also check expiry whenever tab wakes up or regains focus
  useEffect(() => {
    const checkExpiry = () => {
      const token = localStorage.getItem('token');
      if (!token) return;
      const expiryMs = getTokenExpiryMs(token);
      if (!expiryMs || Date.now() >= expiryMs) {
        logout();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkExpiry();
    };

    window.addEventListener('focus', checkExpiry);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', checkExpiry);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [logout]);

  const login = (token, userData) => {
    const fallbackExpiry = Date.now() + SESSION_DURATION_MS;
    const jwtExpiry = getTokenExpiryMs(token);
    const expiryMs = jwtExpiry ? Math.min(jwtExpiry, fallbackExpiry) : fallbackExpiry;

    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    localStorage.setItem('sessionExpiresAt', String(expiryMs));
    setUser(buildUserState(userData));
    scheduleAutoLogout(expiryMs);
  };

  const updateUserProfile = ({ name, studentClass }) => {
    let existing = {};
    try {
      existing = JSON.parse(localStorage.getItem('user')) || {};
    } catch {
      existing = {};
    }
    const nextStored = {
      ...existing,
      name,
      studentClass: studentClass || '',
      profile: {
        ...(existing.profile || {}),
        name,
        studentClass: studentClass || '',
      },
      googleProfile: {
        ...(existing.googleProfile || {}),
        name,
      },
    };
    localStorage.setItem('user', JSON.stringify(nextStored));
    setUser(buildUserState(nextStored));
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUserProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
