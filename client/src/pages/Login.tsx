import { useState, useContext } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';

function formatAuthError(err: unknown, fallback: string): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Console yet. Use Continue with Google below, or enable Email/Password under Firebase Authentication -> Sign-in method.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Wrong email or password.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing.';
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

export default function Login() {
  const auth = useContext(AuthContext);
  if (!auth) {
    throw new Error('Login must be used within AuthProvider');
  }
  const { loginWithEmail, loginWithGoogle, sendResetEmail } = auth;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await loginWithEmail(email, password);
      toast.success('Login successful!');
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(formatAuthError(err, 'Login failed!'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await loginWithGoogle();
      toast.success('Login successful!');
      navigate('/dashboard');
    } catch (err: unknown) {
      setError(formatAuthError(err, 'Google sign-in failed!'));
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await sendResetEmail(forgotEmail);
      setNotice('If an account exists for that email, a password reset link has been sent.');
    } catch (err: unknown) {
      setError(formatAuthError(err, 'Unable to send reset email'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <form
        onSubmit={forgotMode ? handleForgotPassword : handleLogin}
        autoComplete="off"
        className="bg-white p-8 rounded shadow-md w-96"
      >
        <h2 className="text-2xl font-bold mb-6 text-center text-gray-800">
          {forgotMode ? 'Reset your password' : 'Login to Gauwsa'}
        </h2>

        {error && <div className="bg-red-100 text-red-700 p-2 rounded mb-4 text-sm">{error}</div>}
        {notice && <div className="bg-green-100 text-green-700 p-3 rounded mb-4 text-sm">{notice}</div>}

        {forgotMode ? (
          <>
            <p className="mb-4 text-sm text-gray-600">
              Enter the email address for your account. We&apos;ll send you a secure reset link.
            </p>
            <div className="mb-6">
              <label className="block text-gray-700 text-sm font-bold mb-2">Email</label>
              <input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white font-bold py-2 px-4 rounded hover:bg-blue-700 transition disabled:opacity-60"
            >
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError('');
                setNotice('');
              }}
              className="mt-4 w-full text-sm text-blue-600 hover:underline"
            >
              Back to login
            </button>
          </>
        ) : (
          <>
            <div className="mb-4">
              <label className="block text-gray-700 text-sm font-bold mb-2">Email</label>
              <input
                type="email"
                autoComplete="off"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>

            <div className="mb-6">
              <label className="block text-gray-700 text-sm font-bold mb-2">Password</label>
              <input
                type="password"
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            <div className="mb-4 text-right">
              <button
                type="button"
                onClick={() => {
                  setForgotMode(true);
                  setError('');
                  setNotice('');
                }}
                className="text-sm text-blue-600 hover:underline"
              >
                Forgot password?
              </button>
            </div>
          </>
        )}

        {!forgotMode && (
          <>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white font-bold py-2 px-4 rounded hover:bg-blue-700 transition disabled:opacity-60"
            >
              {loading ? 'Processing...' : 'Login'}
            </button>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="mt-3 w-full border border-gray-300 bg-white text-gray-700 font-semibold py-2 px-4 rounded hover:bg-gray-50 transition disabled:opacity-60"
            >
              Continue with Google
            </button>

            <p className="mt-4 text-center text-sm text-gray-600">
              Don&apos;t have an account?{' '}
              <Link to="/register" className="text-blue-600 hover:underline">
                Register here
              </Link>
            </p>
          </>
        )}
      </form>
    </div>
  );
}