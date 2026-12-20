import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { googleSignIn } from '../../services/api';

function GoogleLoginButton() {
  const [googleScriptLoaded, setGoogleScriptLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    if (window.google?.accounts?.oauth2) {
      setGoogleScriptLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => setGoogleScriptLoaded(true);
    script.onerror = () => setError('Failed to load Google Sign-In. Please check your connection.');
    document.body.appendChild(script);

    return () => {
      if (script.parentNode) {
        script.parentNode.removeChild(script);
      }
    };
  }, []);

  const handleGoogleLogin = () => {
    if (!googleScriptLoaded) return;

    setIsLoading(true);
    setError('');

    if (window.google?.accounts?.oauth2) {
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: import.meta.env.VITE_GOOGLE_CLIENT_ID,
        scope: 'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
        error_callback: () => {
          setIsLoading(false);
          setError('Google sign-in was cancelled or failed. Please try again.');
        },
        callback: async (tokenResponse) => {
          if (tokenResponse?.access_token) {
            try {
              // Send the Google OAuth access token to the backend for server-side verification
              const backendResponse = await googleSignIn({
                accessToken: tokenResponse.access_token,
              });

              const data = backendResponse.data;

              if (data.token && data.user) {
                login(data.token, data.user);
                navigate('/student/dashboard');
              } else {
                console.error('Login failed:', data.message);
                setError(data.message || 'Google login failed. Please try again.');
              }
            } catch (err) {
              console.error('Error during Google login:', err);
              setError(err.response?.data?.message || 'Google login failed. Please try again.');
            } finally {
              setIsLoading(false);
            }
          } else {
            setIsLoading(false);
            setError('Google login failed. Please try again.');
          }
        },
      });

      tokenClient.requestAccessToken();
    } else {
      setIsLoading(false);
      setError('Google Sign-In is unavailable. Please refresh the page and try again.');
    }
  };

  return (
    <div className="space-y-3">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl bg-red-50 border border-red-200 px-3.5 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={!googleScriptLoaded || isLoading}
        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-white hover:bg-slate-50 active:scale-[0.99] border border-slate-300 shadow-sm text-sm font-semibold text-slate-800 flex items-center justify-center gap-3 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 disabled:opacity-60 disabled:cursor-not-allowed transition-all"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
            <span>Signing in with Google...</span>
          </>
        ) : (
          <>
            <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Continue with Google</span>
          </>
        )}
      </button>

      {!googleScriptLoaded && !error && (
        <p className="text-center text-xs text-slate-400">Preparing Google Sign-In...</p>
      )}
    </div>
  );
}

export default GoogleLoginButton;
