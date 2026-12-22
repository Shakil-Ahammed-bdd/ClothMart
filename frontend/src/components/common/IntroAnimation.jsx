// frontend/src/components/common/IntroAnimation.jsx
// First-visit ClothMart brand logo intro animation using the supplied H.264 MP4 video.
// Plays once per visitor (localStorage), supports ?intro=1 replay for testing,
// flies smoothly into the real Navbar logo position, and coordinates simultaneously
// with the homepage banner upward reveal.

import { useState, useEffect, useRef, useCallback } from 'react';
import ClothMartLogo from './ClothMartLogo.jsx';

export const INTRO_STORAGE_KEY = 'clothmart_intro_seen_v1';
const INTRO_VIDEO_URL = '/intro/clothmart-intro.mp4';
const TRANSITION_DURATION_MS = 850;
const FALLBACK_DISPLAY_MS = 2200;
const MAX_VIDEO_SAFETY_MS = 14000;

export function hasForceIntroParam() {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('intro') === '1' || params.get('replayIntro') === '1';
  } catch {
    return false;
  }
}

export function shouldPlayIntro() {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname || '/';
  const isHomepage =
    path === '/' ||
    path === '/shop/retail' ||
    path === '/shop/wholesale';
  if (!isHomepage) return false;

  if (hasForceIntroParam()) return true;

  try {
    return window.localStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  try {
    window.localStorage.setItem(INTRO_STORAGE_KEY, '1');
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function resetIntroSeen() {
  try {
    window.localStorage.removeItem(INTRO_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

if (typeof window !== 'undefined' && import.meta.env.DEV) {
  window.resetClothMartIntro = () => {
    resetIntroSeen();
    console.info('[IntroAnimation] Cleared first-visit flag. Reloading homepage will replay the intro.');
  };
}

export default function IntroAnimation({ phase, onStartTransition, onComplete }) {
  const videoRef = useRef(null);
  const logoWrapRef = useRef(null);
  const startedRef = useRef(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [flyStyle, setFlyStyle] = useState({
    transform: 'translate3d(0px, 0px, 0px) scale(1)',
    opacity: 1,
  });

  // Reset transition ref if phase restarts (e.g. StrictMode / dev replay)
  useEffect(() => {
    if (phase === 'playing') {
      startedRef.current = false;
      setFlyStyle({
        transform: 'translate3d(0px, 0px, 0px) scale(1)',
        opacity: 1,
      });
    }
  }, [phase]);

  // Lock body scroll while intro overlay is active
  useEffect(() => {
    if (phase === 'done') return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [phase]);

  const triggerFlyToNavbar = useCallback(
    (reason = 'ended') => {
      if (startedRef.current) return;
      startedRef.current = true;

      if (import.meta.env.DEV) {
        console.debug(`[IntroAnimation] Transitioning to Navbar (reason: ${reason})`);
      }

      // Only mark seen when the user actually experienced or skipped the intro
      if (reason !== 'error-silent') {
        markIntroSeen();
      }

      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (prefersReduced) {
        onStartTransition();
        window.setTimeout(() => onComplete(), 180);
        return;
      }

      const targetEl = document.querySelector('[data-intro-logo-target="navbar"]');
      const sourceEl = logoWrapRef.current;

      if (targetEl && sourceEl) {
        const targetRect = targetEl.getBoundingClientRect();
        const sourceRect = sourceEl.getBoundingClientRect();

        const sourceCx = sourceRect.left + sourceRect.width / 2;
        const sourceCy = sourceRect.top + sourceRect.height / 2;
        const targetCx = targetRect.left + targetRect.width / 2;
        const targetCy = targetRect.top + targetRect.height / 2;

        const dx = targetCx - sourceCx;
        const dy = targetCy - sourceCy;
        const scale = Math.max(
          0.22,
          Math.min(0.65, targetRect.width / Math.max(1, sourceRect.width))
        );

        onStartTransition();
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setFlyStyle({
              transform: `translate3d(${dx}px, ${dy}px, 0px) scale(${scale})`,
              opacity: 0.9,
            });
          });
        });
      } else {
        if (import.meta.env.DEV) {
          console.warn('[IntroAnimation] Navbar logo target not found; using upward fade.');
        }
        onStartTransition();
        setFlyStyle({
          transform: 'translate3d(0px, -180px, 0px) scale(0.45)',
          opacity: 0,
        });
      }

      window.setTimeout(() => {
        onComplete();
      }, TRANSITION_DURATION_MS + 60);
    },
    [onStartTransition, onComplete]
  );

  // Explicitly configure muted + attempt autoplay (works around React muted attribute quirk)
  useEffect(() => {
    if (phase !== 'playing' || videoFailed) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      triggerFlyToNavbar('reduced-motion');
      return undefined;
    }

    const el = videoRef.current;
    if (el) {
      el.muted = true;
      el.defaultMuted = true;
      el.playsInline = true;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (import.meta.env.DEV) {
              console.debug('[IntroAnimation] Video playback started:', INTRO_VIDEO_URL);
            }
          })
          .catch((err) => {
            console.warn('[IntroAnimation] Video autoplay blocked or failed:', err?.message || err);
            setVideoFailed(true);
          });
      }
    }

    const safetyTimer = window.setTimeout(() => {
      if (import.meta.env.DEV) {
        console.warn('[IntroAnimation] Safety timeout reached; completing transition.');
      }
      triggerFlyToNavbar('safety-timeout');
    }, MAX_VIDEO_SAFETY_MS);

    return () => window.clearTimeout(safetyTimer);
  }, [phase, videoFailed, triggerFlyToNavbar]);

  // If video fails to load/play, show real ClothMart logo animation briefly instead of skipping silently
  useEffect(() => {
    if (phase !== 'playing' || !videoFailed) return undefined;
    const fallbackTimer = window.setTimeout(() => {
      triggerFlyToNavbar('fallback-done');
    }, FALLBACK_DISPLAY_MS);
    return () => window.clearTimeout(fallbackTimer);
  }, [phase, videoFailed, triggerFlyToNavbar]);

  if (phase === 'done') return null;

  const isTransitioning = phase === 'transitioning';

  return (
    <div
      role="presentation"
      aria-hidden={isTransitioning}
      data-intro-phase={phase}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden"
      style={{
        pointerEvents: isTransitioning ? 'none' : 'auto',
      }}
    >
      {/* Background surface fading out simultaneously while logo travels to Navbar */}
      <div
        className="absolute inset-0 bg-gradient-to-br from-white via-pink-50/40 to-amber-50/40 transition-opacity ease-out"
        style={{
          opacity: isTransitioning ? 0 : 1,
          transitionDuration: `${TRANSITION_DURATION_MS}ms`,
        }}
      />

      {/* Centered Supplied Logo Animation Video (or real ClothMart logo fallback) */}
      <div
        ref={logoWrapRef}
        className="relative z-10 flex items-center justify-center will-change-transform"
        style={{
          ...flyStyle,
          transition: isTransitioning
            ? `transform ${TRANSITION_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${TRANSITION_DURATION_MS}ms ease`
            : 'none',
        }}
      >
        {videoFailed ? (
          <div className="px-10 py-8 rounded-3xl bg-white shadow-xl border border-pink-100 animate-fade-in">
            <ClothMartLogo variant="horizontal" size="lg" tone="light" />
          </div>
        ) : (
          <video
            ref={videoRef}
            src={INTRO_VIDEO_URL}
            autoPlay
            muted
            playsInline
            preload="auto"
            onLoadedMetadata={(e) => {
              setVideoReady(true);
              if (import.meta.env.DEV) {
                console.debug('[IntroAnimation] Video metadata loaded:', {
                  duration: e.currentTarget.duration,
                  videoWidth: e.currentTarget.videoWidth,
                  videoHeight: e.currentTarget.videoHeight,
                });
              }
            }}
            onEnded={() => triggerFlyToNavbar('ended')}
            onError={(e) => {
              const mediaErr = e.currentTarget.error;
              console.error('[IntroAnimation] Video failed to load/play:', {
                src: INTRO_VIDEO_URL,
                code: mediaErr?.code,
                message: mediaErr?.message,
              });
              setVideoFailed(true);
            }}
            className={`w-[84vw] max-w-[560px] h-auto max-h-[60vh] object-contain rounded-2xl block transition-opacity duration-300 ${
              videoReady ? 'opacity-100' : 'opacity-90'
            }`}
          />
        )}
      </div>

      {/* Skip Intro Button */}
      {!isTransitioning && (
        <button
          type="button"
          onClick={() => triggerFlyToNavbar('skip')}
          className="absolute bottom-7 right-6 sm:right-8 z-20 px-4 py-1.5 rounded-full text-xs font-semibold text-gray-700 bg-white/90 hover:bg-white border border-pink-200 shadow-sm hover:text-pink-700 transition"
        >
          Skip Intro
        </button>
      )}
    </div>
  );
}
