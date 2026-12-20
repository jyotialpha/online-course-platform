import { createContext, useState, useEffect, useContext } from 'react';

const AuthContext = createContext({
  user: { isAuthenticated: false, role: 'guest', username: '' },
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
  const [user, setUser] = useState({ isAuthenticated: false, role: 'guest', username: '' });

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const userData = JSON.parse(localStorage.getItem('user')) || {};
        setUser(buildUserState(userData));
      } catch {
        localStorage.removeItem('user');
      }
    } else {
      localStorage.removeItem('user');
    }
  }, []);

  const login = (token, userData) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(buildUserState(userData));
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

  const logout = () => {
    setUser({
      isAuthenticated: false,
      role: 'guest',
      name: '',
      studentClass: '',
      email: '',
      username: '',
      profile: null,
      googleProfile: null,
      purchasedCourses: [],
    });
    localStorage.removeItem('token');
    localStorage.removeItem('user');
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
