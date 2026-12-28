// import React, { useState } from 'react';
// import { useNavigate } from 'react-router-dom';
// import AuthHero from './AuthHero';
// import PasswordInput from './PasswordInput';
// import { showSuccessAlert, showErrorAlert, showWarningAlert } from '../utils/alert';
// import '../styles/Auth.css';

// const decodeJWT = (token) => {
//   try {
//     const base64Url = token.split('.')[1];
//     if (!base64Url) return null;
//     const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');

//     const jsonPayload = decodeURIComponent(
//       atob(base64)
//         .split('')
//         .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
//         .join('')
//     );



//     return JSON.parse(jsonPayload);
//   } catch (err) {
//     console.error('Failed to decode JWT payload:', err);
//     return null;
//   }
// };

// const Login = ({ onUserLogin }) => {
//   const [email, setEmail] = useState('');
//   const [password, setPassword] = useState('');
//   const [loading, setLoading] = useState(false);
//   const navigate = useNavigate();

//   // Lock scroll for auth page
//   React.useEffect(() => {
//     document.body.style.overflow = 'hidden';
//     document.documentElement.style.overflow = 'hidden';
//     return () => {
//       document.body.style.overflow = '';
//       document.documentElement.style.overflow = '';
//     };
//   }, []);

//   // Auto-detect OAuth JWT token returned by Google login
//   React.useEffect(() => {
//     const params = new URLSearchParams(window.location.search);
//     const token = params.get('token');
//     const error = params.get('error');

//     if (token) {
//       const decoded = decodeJWT(token);
//       const displayName = decoded?.name || decoded?.sub?.split('@')[0] || 'User';

//       localStorage.setItem('token', token);
//       localStorage.setItem('userName', displayName);
//       if (onUserLogin) onUserLogin(displayName, token);
//       showSuccessAlert('Google Login Successful', `Welcome back, ${displayName}!`).then(() => {
//         navigate('/portfolio');
//       });
//     } else if (error) {
//       showErrorAlert('Google Login Failed', error);
//     }
//   }, [navigate, onUserLogin]);

//   const handleLogin = async (e) => {
//     e.preventDefault();

//     if (!email.trim() || !password) {
//       showWarningAlert('Missing Information', 'Please fill in both Email address and Password.');
//       return;
//     }

//     setLoading(true);

//     const payload = {
//       email: email.trim(),
//       password: password,
//     };

//     try {
//       const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/auth/login`, {
//         method: 'POST',
//         headers: { 'Content-Type': 'application/json' },
//         body: JSON.stringify(payload),
//       });

//       let responseData = null;
//       const contentType = response.headers.get('content-type');
//       if (contentType && contentType.includes('application/json')) {
//         responseData = await response.json();
//       } else {
//         responseData = await response.text();
//       }

//       if (response.ok) {
//         let rawToken = '';
//         if (typeof responseData === 'object' && responseData !== null) {
//           rawToken = responseData.token || responseData.accessToken || responseData.jwt || responseData.idToken || '';
//         } else if (typeof responseData === 'string') {
//           rawToken = responseData.trim();
//         }

//         let displayName = 'User';
//         if (rawToken) {

//           const decoded = decodeJWT(rawToken);

//           displayName = decoded?.name || decoded?.sub?.split('@')[0] || email.split('@')[0];
//           localStorage.setItem('token', rawToken);
//           localStorage.setItem('userName', displayName);
//         } else {
//           displayName = email.split('@')[0];
//         }

//         if (onUserLogin) onUserLogin(displayName, rawToken);
//         await showSuccessAlert('Login Successful', `Welcome back, ${displayName}!`);
//         navigate('/portfolio');
//       } else {
//         let errorText = 'Invalid email or password. Please try again.';
//         if (responseData && typeof responseData === 'object') {
//           errorText =
//             responseData.message ||
//             responseData.error ||
//             (responseData.validationErrors && Object.values(responseData.validationErrors).join(', ')) ||
//             errorText;
//         } else if (typeof responseData === 'string' && responseData) {
//           errorText = responseData;
//         }
//         showErrorAlert('Login Failed', errorText);
//       }
//     } catch (err) {
//       console.error('API Error during login:', err);
//       showErrorAlert('Connection Error', 'Unable to connect to the server. Please ensure the backend is running.');
//     } finally {
//       setLoading(false);
//     }
//   };

//   const handleGoogleLogin = () => {
//     window.location.href = `${import.meta.env.VITE_API_BASE_URL}/oauth2/authorization/google`;
//   };

//   return (
//     <div className="auth-split-layout container-fluid p-0">
//       <div className="row g-0 w-100 min-vh-100">
//         <div className="col-12 col-lg-6 d-flex p-0">
//           <AuthHero />
//         </div>

//         <div className="col-12 col-lg-6 auth-form-pane">
//           <div className="auth-form-container">
//             <h2 className="auth-main-title">Welcome back</h2>
//             <p className="auth-sub-title">Sign in to view your portfolio and live market updates.</p>

//             <div className="auth-tabs-segmented">
//               <button type="button" className="auth-tab-btn active">Sign in</button>
//               <button type="button" className="auth-tab-btn" onClick={() => navigate('/signup')}>
//                 Create account
//               </button>
//             </div>

//             {/* Google Sign In Button */}
//             <button
//               type="button"
//               className="btn btn-google w-100 my-3 d-flex align-items-center justify-content-center gap-2"
//               style={{
//                 backgroundColor: '#fff',
//                 border: '1px solid #dadce0',
//                 borderRadius: '6px',
//                 padding: '10px',
//                 fontWeight: '500',
//                 color: '#3c4043',
//                 cursor: 'pointer',
//                 transition: 'all 0.2s ease',
//               }}
//               onClick={handleGoogleLogin}
//               disabled={loading}
//             >
//               <svg width="18" height="18" viewBox="0 0 24 24">
//                 <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
//                 <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
//                 <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
//                 <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
//               </svg>
//               <span>Sign in with Google</span>
//             </button>

//             <div className="d-flex align-items-center mb-3">
//               <hr className="flex-grow-1 my-0" />
//               <span className="px-3 text-muted small">or using email</span>
//               <hr className="flex-grow-1 my-0" />
//             </div>

//             <form onSubmit={handleLogin}>
//               <div className="mb-3">
//                 <label className="auth-label">Email address</label>
//                 <input
//                   type="email"
//                   className="auth-modern-input"
//                   placeholder="name@example.com"
//                   value={email}
//                   onChange={(e) => setEmail(e.target.value)}
//                   required
//                   disabled={loading}
//                 />
//               </div>

//               <div className="mb-3">
//                 <label className="auth-label">Password</label>
//                 <PasswordInput
//                   placeholder="Enter password"
//                   value={password}
//                   onChange={(e) => setPassword(e.target.value)}
//                   required
//                   disabled={loading}
//                 />
//               </div>

//               <button type="submit" className="btn-auth-submit" disabled={loading}>
//                 {loading ? (
//                   <span className="d-flex align-items-center gap-2 justify-content-center">
//                     <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
//                     Signing in...
//                   </span>
//                 ) : (
//                   <>Sign in &rarr;</>
//                 )}
//               </button>
//             </form>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Login;

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthHero from './AuthHero';
import PasswordInput from './PasswordInput';
import { showSuccessAlert, showErrorAlert, showWarningAlert } from '../utils/alert';
import '../styles/Auth.css';

const decodeJWT = (token) => {
  try {
    const base64Url = token.split('.')[1];
    if (!base64Url) return null;
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');

    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    return JSON.parse(jsonPayload);
  } catch (err) {
    console.error('Failed to decode JWT payload:', err);
    return null;
  }
};

const normalizeRole = (role) => {
  if (!role) return 'USER';
  return String(role).trim().toUpperCase().replace(/^ROLE_/, '');
};

const Login = ({ onUserLogin }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Lock scroll for auth page
  React.useEffect(() => {
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
    };
  }, []);

  // Auto-detect OAuth JWT token returned by Google login
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const error = params.get('error');

    if (token) {
      const decoded = decodeJWT(token);
      const displayName = decoded?.name || decoded?.sub?.split('@')[0] || 'User';
      const role = normalizeRole(decoded?.role || decoded?.roles?.[0] || decoded?.authorities?.[0]);

      localStorage.setItem('token', token);
      localStorage.setItem('userName', displayName);
      localStorage.setItem('userRole', role);
      if (onUserLogin) onUserLogin(displayName, token, role);

      showSuccessAlert('Google Login Successful', `Welcome back, ${displayName}!`).then(() => {
        navigate(role === 'SUPER_ADMIN' ? '/admin-home' : '/home');
      });
    } else if (error) {
      showErrorAlert('Google Login Failed', error);
    }
  }, [navigate, onUserLogin]);

  const handleLogin = async (e) => {
    e.preventDefault();

    if (!email.trim() || !password) {
      showWarningAlert('Missing Information', 'Please fill in both Email address and Password.');
      return;
    }

    setLoading(true);

    const payload = {
      email: email.trim(),
      password: password,
    };

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let responseData = null;
      const contentType = response.headers.get('content-type');
      if (contentType && contentType.includes('application/json')) {
        responseData = await response.json();
      } else {
        responseData = await response.text();
      }

      if (response.ok) {
        let rawToken = '';
        if (typeof responseData === 'object' && responseData !== null) {
          rawToken = responseData.token || responseData.accessToken || responseData.jwt || responseData.idToken || '';
        } else if (typeof responseData === 'string') {
          rawToken = responseData.trim();
        }

        let displayName = 'User';
        let role = normalizeRole(responseData?.user?.role || responseData?.role);

        if (rawToken) {
          const decoded = decodeJWT(rawToken);
          displayName = decoded?.name || decoded?.sub?.split('@')[0] || email.split('@')[0];
          role = normalizeRole(
            responseData?.user?.role ||
              responseData?.role ||
              decoded?.role ||
              decoded?.roles?.[0] ||
              decoded?.authorities?.[0]
          );

          localStorage.setItem('token', rawToken);
          localStorage.setItem('userName', displayName);
          localStorage.setItem('userRole', role);
        } else {
          displayName = email.split('@')[0];
          localStorage.setItem('userRole', role);
        }

        if (onUserLogin) onUserLogin(displayName, rawToken, role);
        await showSuccessAlert('Login Successful', `Welcome back, ${displayName}!`);
        navigate(role === 'SUPER_ADMIN' ? '/admin-home' : '/home');
      } else {
        let errorText = 'Invalid email or password. Please try again.';
        if (responseData && typeof responseData === 'object') {
          errorText =
            responseData.message ||
            responseData.error ||
            (responseData.validationErrors && Object.values(responseData.validationErrors).join(', ')) ||
            errorText;
        } else if (typeof responseData === 'string' && responseData) {
          errorText = responseData;
        }
        showErrorAlert('Login Failed', errorText);
      }
    } catch (err) {
      console.error('API Error during login:', err);
      showErrorAlert('Connection Error', 'Unable to connect to the server. Please ensure the backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = `${import.meta.env.VITE_API_BASE_URL}/oauth2/authorization/google`;
  };

  return (
    <div className="auth-split-layout container-fluid p-0">
      <div className="row g-0 w-100 min-vh-100">
        <div className="col-12 col-lg-6 d-flex p-0">
          <AuthHero />
        </div>

        <div className="col-12 col-lg-6 auth-form-pane">
          <div className="auth-form-container">
            <h2 className="auth-main-title">Welcome back</h2>
            <p className="auth-sub-title">Sign in to view your portfolio and live market updates.</p>

            <div className="auth-tabs-segmented">
              <button type="button" className="auth-tab-btn active">Sign in</button>
              <button type="button" className="auth-tab-btn" onClick={() => navigate('/signup')}>
                Create account
              </button>
            </div>

            {/* Google Sign In Button */}
            <button
              type="button"
              className="btn btn-google w-100 my-3 d-flex align-items-center justify-content-center gap-2"
              style={{
                backgroundColor: '#fff',
                border: '1px solid #dadce0',
                borderRadius: '6px',
                padding: '10px',
                fontWeight: '500',
                color: '#3c4043',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Sign in with Google</span>
            </button>

            <div className="d-flex align-items-center mb-3">
              <hr className="flex-grow-1 my-0" />
              <span className="px-3 text-muted small">or using email</span>
              <hr className="flex-grow-1 my-0" />
            </div>

            <form onSubmit={handleLogin}>
              <div className="mb-3">
                <label className="auth-label">Email address</label>
                <input
                  type="email"
                  className="auth-modern-input"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <div className="mb-3">
                <label className="auth-label">Password</label>
                <PasswordInput
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  disabled={loading}
                />
              </div>

              <button type="submit" className="btn-auth-submit" disabled={loading}>
                {loading ? (
                  <span className="d-flex align-items-center gap-2 justify-content-center">
                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                    Signing in...
                  </span>
                ) : (
                  <>Sign in &rarr;</>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
