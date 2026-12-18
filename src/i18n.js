import { createContext, createElement, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'artifact-lang';

export function detectInitialLang() {
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'en' || param === 'ru') return param;
  } catch {}
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'ru') return saved;
  } catch {}
  try {
    const nav = (navigator.language || '').toLowerCase();
    return nav.startsWith('ru') ? 'ru' : 'en';
  } catch {
    return 'en';
  }
}

export function tLang(lang, ru, en) {
  return lang === 'en' ? en : ru;
}

export function translateRuntimeMessage(lang, text) {
  if (lang !== 'en' || typeof text !== 'string' || !text) return text;
  if (text.includes('Локальная модель CLIP не скачана') || text.includes('Локальная модель CLIP не найдена')) {
    return 'Local CLIP model is not downloaded yet. Open Menu → Download AI models (or the AI tab in the right panel), download the models, and try again.';
  }
  if (text.includes('Поиск по смыслу уже выполняется')) return 'Semantic search is already running.';
  if (text.includes('Поиск по смыслу остановлен')) return 'Semantic search stopped.';
  if (text.includes('Введите текст запроса длиной до 300 символов')) return 'Enter a search query up to 300 characters.';
  if (text.includes('Локальный процесс CLIP остановился')) return 'Local CLIP process stopped. Please retry your search.';
  if (text.includes('Набор уже обновляется')) return 'Set is already updating.';
  if (text.includes('Наборы сохраняются в desktop-приложении')) return 'Sample sets are saved in the desktop app.';
  return text;
}

const I18nContext = createContext({
  lang: 'en',
  isEn: true,
  locale: 'en-US',
  setLang: () => {},
  toggleLang: () => {},
  t: (ru, en) => en,
  tr: (text) => text,
});

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  const setLang = (next) => {
    const valid = next === 'ru' ? 'ru' : 'en';
    setLangState(valid);
    try {
      localStorage.setItem(STORAGE_KEY, valid);
    } catch {}
  };

  const toggleLang = () => setLang(lang === 'en' ? 'ru' : 'en');

  useEffect(() => {
    try {
      document.documentElement.lang = lang;
    } catch {}
  }, [lang]);

  const value = useMemo(
    () => ({
      lang,
      isEn: lang === 'en',
      locale: lang === 'en' ? 'en-US' : 'ru-RU',
      setLang,
      toggleLang,
      t: (ru, en) => (lang === 'en' ? en : ru),
      tr: (text) => translateRuntimeMessage(lang, text),
    }),
    [lang],
  );

  return createElement(I18nContext.Provider, { value }, children);
}

export function useI18n() {
  return useContext(I18nContext);
}
