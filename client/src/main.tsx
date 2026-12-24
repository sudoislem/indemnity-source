import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { DirectionProvider, MantineProvider, useDirection } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { useTranslation } from 'react-i18next';
import gsap from 'gsap';
import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import 'maplibre-gl/dist/maplibre-gl.css';
import 'lenis/dist/lenis.css';
import './i18n/index';
import './styles.css';
import './redesign.css';
import { theme } from './theme';
import { AuthProvider } from './context/AuthContext';
import App from './App';
import { directionFor } from './i18n/index';

gsap.ticker.lagSmoothing(0);

function DirectionSync({ children }) {
  const { i18n } = useTranslation();
  const { dir, setDirection } = useDirection();
  const wanted = directionFor(i18n.language);
  useEffect(() => {
    if (dir !== wanted) {
      setDirection(wanted);
    }
  }, [dir, wanted, setDirection]);
  return children;
}

function Root() {
  const { i18n } = useTranslation();
  const direction = directionFor(i18n.language);
  const initialScheme = typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  return (
    <DirectionProvider initialDirection={direction} detectDirection={false}>
      <MantineProvider theme={theme} defaultColorScheme={initialScheme}>
        <Notifications position="top-right" limit={4} zIndex={4000} />
        <DirectionSync>
          <AuthProvider>
            <App />
          </AuthProvider>
        </DirectionSync>
      </MantineProvider>
    </DirectionProvider>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Root />
  </StrictMode>
);
