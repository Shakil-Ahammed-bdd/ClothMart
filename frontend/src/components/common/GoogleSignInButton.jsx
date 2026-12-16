// frontend/src/components/common/GoogleSignInButton.jsx
// Official Google Identity Services (GIS) Sign-In button for Retail Customers only.
// Never uses mock tokens; requires VITE_GOOGLE_CLIENT_ID in frontend/.env.local.

import { useEffect, useRef, useState } from 'react';

const GIS_SCRIPT_ID = 'google-identity-services-script';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({ onCredential, onError, disabled = false }) {
  const buttonContainerRef = useRef(null);
  const [ready, setReady] = useState(false);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return undefined;

    const initializeButton = () => {
      if (!window.google?.accounts?.id || !buttonContainerRef.current) return;
      try {
        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) {
              onCredential?.(response.credential);
            } else {
              onError?.('Google sign-in did not return a valid credential.');
            }
          },
        });
        buttonContainerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonContainerRef.current, {
          theme: 'outline',
          size: 'large',
          text: 'continue_with',
          shape: 'rectangular',
          width: buttonContainerRef.current.offsetWidth || 360,
        });
        setReady(true);
      } catch (err) {
        onError?.(err?.message || 'Failed to initialize Google Sign-In.');
      }
    };

    if (window.google?.accounts?.id) {
      initializeButton();
      return undefined;
    }

    let script = document.getElementById(GIS_SCRIPT_ID);
    if (!script) {
      script = document.createElement('script');
      script.id = GIS_SCRIPT_ID;
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', initializeButton);
    return () => {
      script.removeEventListener('load', initializeButton);
    };
  }, [clientId, onCredential, onError]);

  if (!clientId) {
    return (
      <button
        type="button"
        disabled
        title="Set VITE_GOOGLE_CLIENT_ID in frontend/.env.local to enable Google Sign-In"
        className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-gray-400 text-sm font-medium cursor-not-allowed"
      >
        <GoogleIcon />
        <span>Continue with Google (Client ID not configured)</span>
      </button>
    );
  }

  return (
    <div className={disabled ? 'opacity-60 pointer-events-none' : ''}>
      <div ref={buttonContainerRef} className="w-full flex justify-center min-h-[42px]" />
      {!ready && (
        <div className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-500 text-sm font-medium">
          <GoogleIcon />
          <span>Loading Google Sign-In...</span>
        </div>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}
