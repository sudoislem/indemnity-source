import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useBlocker, useLocation } from 'react-router-dom';
import { motion, useAnimationControls, useScroll, useSpring } from 'motion/react';
import { beginPageTransition, revealPage } from '../lib/pageReveal';
import logoUrl from '../assets/logo.png';

const EXPO_EASE: [number, number, number, number] = [0.87, 0, 0.13, 1];
const COVER_DURATION = 0.55;
const REVEAL_DURATION = 0.78;

interface PageTransitionProps {
  children: ReactNode;
  className?: string;
}

export default function PageTransition({ children, className = '' }: PageTransitionProps) {
  const { pathname } = useLocation();
  const controls = useAnimationControls();
  const previousPath = useRef(pathname);
  const pendingReveal = useRef(false);
  const blockedBusy = useRef(false);
  const revealRun = useRef(0);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 150, damping: 28, mass: 0.3 });

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname
  );

  useEffect(() => {
    if (blocker.state !== 'blocked' || blockedBusy.current) {
      return;
    }
    blockedBusy.current = true;
    beginPageTransition();
    controls
      .start({
        y: '100%',
        visibility: 'visible',
        transition: { duration: 0 }
      })
      .then(() => controls.start({
        y: '0%',
        transition: { duration: COVER_DURATION, ease: EXPO_EASE }
      }))
      .then(() => {
        blockedBusy.current = false;
        pendingReveal.current = true;
        blocker.proceed();
      });
  }, [blocker.state, blocker, controls]);

  const playReveal = () => {
    const run = ++revealRun.current;
    pendingReveal.current = false;
    revealPage();
    controls
      .start({
        y: '-100%',
        transition: { duration: REVEAL_DURATION, ease: EXPO_EASE }
      })
      .then(() => {
        if (revealRun.current !== run) {
          return;
        }
        controls.set({ y: '100%', visibility: 'hidden' });
      });
  };

  useLayoutEffect(() => {
    if (previousPath.current === pathname) {
      return undefined;
    }
    previousPath.current = pathname;
    if (pendingReveal.current) {
      let cancelled = false;
      const frame = requestAnimationFrame(() => {
        if (!cancelled) {
          playReveal();
        }
      });
      return () => {
        cancelled = true;
        cancelAnimationFrame(frame);
      };
    }
    let cancelled = false;
    const run = async () => {
      beginPageTransition();
      controls.set({ y: '100%', visibility: 'visible' });
      await controls.start({
        y: '0%',
        transition: { duration: COVER_DURATION, ease: EXPO_EASE }
      });
      if (cancelled) {
        return;
      }
      const frame = requestAnimationFrame(() => {
        if (!cancelled) {
          playReveal();
        }
      });
      return () => cancelAnimationFrame(frame);
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [pathname, controls]);

  useEffect(() => () => {
    revealRun.current += 1;
  }, []);

  return (
    <>
      <div className={`page-transition ${className}`.trim()}>{children}</div>
      <motion.div
        className="page-transition-curtain"
        aria-hidden="true"
        initial={{ y: '100%', visibility: 'hidden' }}
        animate={controls}
      >
        <div className="page-transition-mark" dir="ltr">
          <img className="page-transition-logo" src={logoUrl} alt="" draggable={false} />
          <span>Indemnity</span>
        </div>
      </motion.div>
      <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />
    </>
  );
}
