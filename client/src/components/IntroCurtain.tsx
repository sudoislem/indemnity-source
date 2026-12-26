import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { Variants } from 'motion/react';
import logoUrl from '../assets/logo.png';

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_IN: [number, number, number, number] = [0.7, 0, 0.84, 0];
const EASE_IN_OUT: [number, number, number, number] = [0.76, 0, 0.24, 1];

type IntroPhase = 'hidden' | 'letters' | 'exit';

const logoVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.88 },
  letters: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.95, ease: EASE_OUT }
  },
  exit: {
    opacity: 0,
    y: -12,
    scale: 1.06,
    transition: { duration: 0.48, ease: EASE_IN }
  }
};

const wordVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  letters: {
    opacity: 1,
    y: 0,
    transition: { delay: 0.22, duration: 0.7, ease: EASE_OUT }
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.3, ease: EASE_IN }
  }
};

interface IntroCurtainProps {
  onReveal?: () => void;
  onComplete?: () => void;
}

export default function IntroCurtain({ onReveal, onComplete }: IntroCurtainProps) {
  const [phase, setPhase] = useState<IntroPhase>('hidden');
  const revealRef = useRef(onReveal);
  const completeRef = useRef(onComplete);
  revealRef.current = onReveal;
  completeRef.current = onComplete;

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let started = false;
    const timers: number[] = [];

    const begin = () => {
      if (cancelled || started) {
        return;
      }
      started = true;
      setPhase('letters');
      timers.push(window.setTimeout(() => {
        if (cancelled) {
          return;
        }
        setPhase('exit');
        revealRef.current?.();
      }, 1750));
    };

    const ready = document.fonts?.ready;
    if (ready && typeof ready.then === 'function') {
      ready.then(() => {
        if (!cancelled) {
          begin();
        }
      }).catch(() => {
        if (!cancelled) {
          begin();
        }
      });
      timers.push(window.setTimeout(() => {
        if (!cancelled) {
          begin();
        }
      }, 900));
    } else {
      begin();
    }

    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  const isExiting = phase === 'exit';

  return (
    <motion.div
      className="intro-curtain"
      aria-hidden="true"
      initial={{ y: '0%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
      animate={isExiting
        ? { y: '-100%', borderBottomLeftRadius: 56, borderBottomRightRadius: 56 }
        : { y: '0%', borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}
      transition={isExiting
        ? { duration: 0.9, ease: EASE_IN_OUT }
        : { duration: 0 }}
      onAnimationComplete={() => {
        if (phase === 'exit') {
          completeRef.current?.();
        }
      }}
    >
      <div className="intro-inner">
        <motion.img
          className="intro-logo"
          src={logoUrl}
          alt=""
          draggable={false}
          variants={logoVariants}
          initial="hidden"
          animate={phase}
        />
        <motion.div className="intro-word" dir="ltr" variants={wordVariants} initial="hidden" animate={phase}>
          Indemnity
        </motion.div>
      </div>
    </motion.div>
  );
}
