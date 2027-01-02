import { Button, Menu, UnstyledButton } from '@mantine/core';
import { IconCheck, IconChevronDown, IconWorld } from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { changeLanguage, supportedLanguages } from '../i18n/index';
import type { Language } from '../types';

const languageLabels: Record<Language, string> = {
  en: 'English',
  fr: 'Français',
  ar: 'العربية'
};

interface LanguageSwitcherProps {
  compact?: boolean;
}

export default function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation();
  const current: Language = (supportedLanguages as readonly string[]).includes(i18n.language)
    ? (i18n.language as Language)
    : 'fr';

  if (compact) {
    return (
      <div className="language-compact" role="group" aria-label={t('common.language')}>
        {supportedLanguages.map((language) => (
          <Button
            key={language}
            size="xs"
            variant={language === current ? 'filled' : 'subtle'}
            color={language === current ? 'indemnity' : 'gray'}
            onClick={() => changeLanguage(language)}
            aria-pressed={language === current}
          >
            {language.toUpperCase()}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <Menu position="bottom-end" width={170} shadow="md" withinPortal>
      <Menu.Target>
        <UnstyledButton className="language-trigger" aria-label={t('common.language')}>
          <IconWorld size={17} stroke={1.6} aria-hidden="true" />
          <span>{current.toUpperCase()}</span>
          <IconChevronDown size={14} stroke={1.6} aria-hidden="true" />
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown className="language-menu">
        {supportedLanguages.map((language) => (
          <Menu.Item
            key={language}
            onClick={() => changeLanguage(language)}
            rightSection={language === current ? <IconCheck size={15} aria-hidden="true" /> : null}
            lang={language}
          >
            {languageLabels[language]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
