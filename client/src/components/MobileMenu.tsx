import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import type { Variants } from 'motion/react';
import { IconArrowUpRight, IconX } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import Logo from './Logo';
import LanguageSwitcher from './LanguageSwitcher';
import ThemeToggle from './ThemeToggle';
import { startLenis, stopLenis } from '../lib/lenis';

const SLIDE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];
const EXIT_EASE: [number, number, number, number] = [0.4, 0, 1, 1];
const ITEM_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CLOSE_MS = 340;

const navVariants: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.08
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 26 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: ITEM_EASE }
  }
};

export default function MobileMenu({ opened, onClose, home = '/', links, children }) {
  const { t, i18n } = useTranslation();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const restartTimer = useRef(0);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!opened) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.clearTimeout(restartTimer.current);
    stopLenis();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current?.();
      }
    };
    window.addEventListener('keydown', handleKey);
    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus({ preventScroll: true });
    }, 320);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(restartTimer.current);
      restartTimer.current = window.setTimeout(startLenis, CLOSE_MS + 40);
    };
  }, [opened]);

  return createPortal(
    <AnimatePresence>
      {opened ? (
        <motion.div
          key="mobile-menu"
          className="mobile-menu-overlay is-open"
          role="dialog"
          aria-modal="true"
          aria-label={t('common.menu')}
          data-lenis-prevent
          dir={i18n.dir()}
          initial={{ y: '-100%' }}
          animate={{ y: '0%', transition: { duration: 0.52, ease: SLIDE_EASE } }}
          exit={{ y: '-100%', transition: { duration: CLOSE_MS / 1000, ease: EXIT_EASE } }}
        >
          <div className="mobile-menu-scroll" data-lenis-prevent>
            <motion.div
              className="mobile-menu-top container"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.4, ease: ITEM_EASE, delay: 0.12 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <Logo to={home} onClick={onClose} />
              <div className="mobile-menu-top-actions">
                <LanguageSwitcher compact />
                <ThemeToggle />
                <button ref={closeRef} type="button" className="mobile-menu-close" onClick={onClose} aria-label={t('common.closeMenu')}>
                  <IconX size={24} stroke={1.6} aria-hidden="true" />
                </button>
              </div>
            </motion.div>

            <motion.nav
              className="mobile-menu-nav container"
              aria-label={t('common.menu')}
              variants={navVariants}
              initial="hidden"
              animate="show"
              exit="hidden"
            >
              {links.map((link, index) => (
                <motion.div className="mobile-menu-item" key={link.to} variants={itemVariants}>
                  <NavLink
                    to={link.to}
                    end={link.end}
                    onClick={onClose}
                    className={({ isActive }) => `mobile-menu-link ${isActive ? 'is-active' : ''}`}
                  >
                    <span className="mobile-menu-index mono tnum">{String(index + 1).padStart(2, '0')}</span>
                    <span className="mobile-menu-label">{link.label}</span>
                    <IconArrowUpRight size={22} stroke={1.5} className="mobile-menu-arrow directional-arrow" aria-hidden="true" />
                  </NavLink>
                </motion.div>
              ))}
            </motion.nav>

            <motion.div
              className="mobile-menu-footer container"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0, transition: { duration: 0.45, ease: ITEM_EASE, delay: 0.2 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              {children}
              <div className="mobile-menu-meta">
                <span>© {new Date().getFullYear()} Indemnity</span>
                <span>{t('landing.footerRights')}</span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
