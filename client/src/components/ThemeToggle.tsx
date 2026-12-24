import { useEffect, useSyncExternalStore } from 'react';
import { Tooltip, useMantineColorScheme } from '@mantine/core';
import { IconMoon, IconSun } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { applyTheme, getTheme, setTheme, subscribeTheme } from '../lib/themeStore';

export default function ThemeToggle({ className = '' }) {
  const { t } = useTranslation();
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => 'light');

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (colorScheme !== theme) {
      setColorScheme(theme as 'light' | 'dark');
    }
  }, [colorScheme, setColorScheme, theme]);

  const isDark = theme === 'dark';
  const label = isDark ? t('common.themeLight') : t('common.themeDark');

  return (
    <Tooltip label={label} withArrow>
      <button
        type="button"
        className={`theme-toggle ${className}`.trim()}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        aria-label={label}
      >
        {isDark ? <IconSun size={18} stroke={1.7} aria-hidden="true" /> : <IconMoon size={17} stroke={1.7} aria-hidden="true" />}
      </button>
    </Tooltip>
  );
}
