import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { Variants } from 'motion/react';

const LETTERS = 'Indemnity'.split('');
const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const EASE_IN: [number, number, number, number] = [0.7, 0, 0.84, 0];
const EASE_IN_OUT: [number, number, number, number] = [0.76, 0, 0.24, 1];

type IntroPhase = 'hidden' | 'letters' | 'exit';

const letterVariants: Variants = {
  hidden: { y: '0.72em', opacity: 0, rotate: 5, filter: 'blur(14px)' },
  letters: (index: number) => ({
    y: 0,
    opacity: 1,
    rotate: 0,
    filter: 'blur(0px)',
    transition: {
      delay: 0.12 + index * 0.055,
      duration: 0.95,
      ease: EASE_OUT
    }
  }),
  exit: (index: number) => ({
    y: '-0.3em',
    opacity: 0,
    filter: 'blur(8px)',
    transition: {
      delay: index * 0.018,
      duration: 0.42,
      ease: EASE_IN
    }
  })
};

const lineVariants: Variants = {
  hidden: { scaleX: 0, opacity: 0 },
  letters: {
    scaleX: 1,
    opacity: 1,
    transition: { delay: 0.42, duration: 1.05, ease: EASE_OUT }
  },
  exit: {
    scaleX: 1,
    opacity: 0,
    transition: { duration: 0.24, ease: EASE_IN }
  }
};

const glowVariants: Variants = {
  hidden: { opacity: 0, scale: 0.7 },
  letters: {
    opacity: 1,
    scale: 1,
    transition: { duration: 1.2, ease: EASE_OUT }
  },
  exit: {
    opacity: 0.35,
    scale: 1.15,
    transition: { duration: 0.7, ease: EASE_IN_OUT }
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
      }, 1850));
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
      <motion.div className="intro-glow" aria-hidden="true" variants={glowVariants} initial="hidden" animate={phase} />
      <div className="intro-inner">
        <div className="intro-word" dir="ltr">
          {LETTERS.map((letter, index) => (
            <motion.span
              key={`${letter}-${index}`}
              className="intro-letter"
              custom={index}
              variants={letterVariants}
              initial="hidden"
              animate={phase}
            >
              {letter}
            </motion.span>
          ))}
        </div>
        <motion.div className="intro-line" aria-hidden="true" variants={lineVariants} initial="hidden" animate={phase} />
      </div>
    </motion.div>
  );
}
