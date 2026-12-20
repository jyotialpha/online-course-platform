import { useState, useEffect } from 'react';
import { Award, CheckCircle2, GraduationCap, Loader2, Mail, Save, User, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import progressService from '../services/progressService';

const QUICK_CLASSES = [
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
  'B.Ed.',
];

function StudentProfile() {
  const { user, updateUserProfile } = useAuth();
  const [name, setName] = useState('');
  const [studentClass, setStudentClass] = useState('');
  const [email, setEmail] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await progressService.getProfile();
      const profile = res?.data?.profile || {};
      setName(profile.name || user.name || '');
      setStudentClass(profile.studentClass || user.studentClass || '');
      setEmail(profile.email || user.email || '');
      setPhotoUrl(profile.photoUrl || user.googleProfile?.photoUrl || '');
    } catch (err) {
      setError(err.message || 'Could not load your profile.');
      setName(user.name || '');
      setStudentClass(user.studentClass || '');
      setEmail(user.email || '');
      setPhotoUrl(user.googleProfile?.photoUrl || '');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = name.trim();
    const trimmedClass = studentClass.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    setSaving(true);
    try {
      const res = await progressService.updateProfile({
        name: trimmedName,
        studentClass: trimmedClass,
      });
      const updated = res?.data?.profile || { name: trimmedName, studentClass: trimmedClass };
      setName(updated.name);
      setStudentClass(updated.studentClass || '');
      updateUserProfile({ name: updated.name, studentClass: updated.studentClass || '' });
      setSuccess('Profile saved! Your certificates and class rank will now show this name & class.');
    } catch (err) {
      setError(err.message || 'Failed to save profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
        <p className="text-sm font-medium text-slate-500">Loading your profile...</p>
      </div>
    );
  }

  const initials = (name || 'S')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-[calc(100vh-56px)] lg:min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Update your name and class so your <strong>linnetclasses</strong> certificates show your correct details.
          </p>
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-7 space-y-5"
        >
          {/* Avatar + email summary */}
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={name || 'Student'}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover ring-2 ring-indigo-100 flex-shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-indigo-100 text-indigo-700 font-bold text-lg flex items-center justify-center flex-shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-slate-900 truncate">
                {name || 'Student'}
              </p>
              {studentClass && (
                <p className="text-xs font-semibold text-indigo-600">{studentClass}</p>
              )}
              {email && (
                <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1 truncate max-w-full">
                  <Mail className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{email}</span>
                </p>
              )}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-sm text-emerald-700"
            >
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5 text-emerald-500" />
              <span>{success}</span>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label
              htmlFor="student-name"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Full Name <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="student-name"
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSuccess('');
                }}
                placeholder="Enter your full name as it should appear on certificates"
                className="w-full min-h-[48px] pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1.5">
              This name will appear on your certificates and class leaderboard.
            </p>
          </div>

          {/* Class / Grade */}
          <div>
            <label
              htmlFor="student-class"
              className="block text-sm font-semibold text-slate-700 mb-1.5"
            >
              Class / Grade
            </label>
            <div className="relative">
              <GraduationCap className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="student-class"
                type="text"
                maxLength={40}
                value={studentClass}
                onChange={(e) => {
                  setStudentClass(e.target.value);
                  setSuccess('');
                }}
                placeholder="e.g. Class 10, +2 Science, B.Ed."
                className="w-full min-h-[48px] pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition"
              />
            </div>

            {/* Quick Class Pills */}
            <div className="flex flex-wrap gap-2 mt-2.5">
              {QUICK_CLASSES.map((cls) => {
                const selected = studentClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => {
                      setStudentClass(cls);
                      setSuccess('');
                    }}
                    className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-semibold border transition ${
                      selected
                        ? 'bg-indigo-600 text-white border-indigo-600'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700'
                    }`}
                  >
                    {cls}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.98] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                Save Profile
              </>
            )}
          </button>
        </form>

        {/* Live Certificate Name Preview */}
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-3">
            <Award className="w-4 h-4 text-amber-500" />
            <h2 className="font-display text-sm font-bold text-slate-800">
              Certificate Preview
            </h2>
          </div>
          <div className="border-[3px] border-[#062a56] p-1 bg-[#fffdf8]">
            <div className="border border-[#f58216] bg-white py-5 px-4 text-center">
              <img
                src="/linnetclasses-logo.jpg"
                alt="Linnet Classes"
                className="h-14 w-auto mx-auto object-contain"
              />
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 mt-1">
                Bhubaneswar, Odisha
              </p>
              <p className="text-[11px] font-serif italic text-slate-500 mt-2">
                This certificate is proudly presented to
              </p>
              <p className="font-serif text-xl sm:text-2xl font-bold text-[#062a56] border-b-2 border-[#f58216] inline-block px-6 pb-1 mt-1 break-words max-w-full">
                {name.trim() || 'Your Full Name'}
              </p>
              {studentClass.trim() && (
                <p className="text-xs font-bold text-[#062a56] mt-1.5">
                  {studentClass.trim()}
                </p>
              )}
              <p className="text-[10px] font-bold text-slate-500 mt-4">
                MANAS KUMAR SANKHUA &middot; <span className="text-[#d97706]">Director</span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StudentProfile;

