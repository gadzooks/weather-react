import { useEffect } from 'react';
import useLocalStorage from './localstorage';
import {
  LS_THEME_KEY,
  THEME_DARK,
  THEME_LIGHT,
} from '../components/weather/Constants';

// The page's background (--color-bg-primary in styles/design-system.scss)
// per theme. Not read from the body: its background fades between themes.
const PAGE_COLOUR: Record<string, string> = {
  [THEME_DARK]: '#1a1d26',
  [THEME_LIGHT]: '#ffffff',
};

export const useTheme = () => {
  // Dark unless chosen otherwise in Settings, whatever the system's theme
  // (index.html and welcome/index.html start the same way)
  const [theme, setTheme] = useLocalStorage(LS_THEME_KEY, THEME_DARK);

  // Apply theme to document element whenever it changes, and colour the
  // browser's bar (and the status bar) like the page under it: the theme
  // chosen here, not the system's, decides
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const page = PAGE_COLOUR[theme] ?? PAGE_COLOUR[THEME_DARK];
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((meta) => {
        meta.content = page;
      });
  }, [theme]);

  // Toggle between light and dark themes
  const toggleTheme = () => {
    setTheme(theme === THEME_DARK ? THEME_LIGHT : THEME_DARK);
  };

  return { theme, setTheme, toggleTheme };
};
