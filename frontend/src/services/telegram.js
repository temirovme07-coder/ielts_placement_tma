import WebApp from '@twa-dev/sdk';

const ADMIN_ID = import.meta.env.VITE_ADMIN_ID || '';

/**
 * Safely initializes Telegram Mini App SDK and applies theme CSS variables.
 * Falls back gracefully when previewed in a standard web browser.
 */
export function initTelegramApp() {
  try {
    if (typeof window !== 'undefined' && WebApp) {
      WebApp.ready();
      WebApp.expand();
      applyThemeColors(WebApp.themeParams);
      WebApp.onEvent('themeChanged', () => {
        applyThemeColors(WebApp.themeParams);
      });
    }
  } catch (err) {
    console.warn('Telegram WebApp SDK init fallback (browser preview):', err);
  }
}

function applyThemeColors(themeParams = {}) {
  if (typeof document === 'undefined' || !themeParams) return;
  const root = document.documentElement;
  const map = {
    '--tg-theme-bg-color': themeParams.bg_color,
    '--tg-theme-secondary-bg-color': themeParams.secondary_bg_color,
    '--tg-theme-section-bg-color': themeParams.section_bg_color || themeParams.bg_color,
    '--tg-theme-text-color': themeParams.text_color,
    '--tg-theme-hint-color': themeParams.hint_color,
    '--tg-theme-link-color': themeParams.link_color,
    '--tg-theme-button-color': themeParams.button_color,
    '--tg-theme-button-text-color': themeParams.button_text_color,
    '--tg-theme-destructive-text-color': themeParams.destructive_text_color,
  };

  Object.entries(map).forEach(([cssVar, value]) => {
    if (value) {
      root.style.setProperty(cssVar, value);
    }
  });
}

export function isInsideTelegram() {
  try {
    return Boolean(WebApp?.initData && WebApp.initData.length > 0);
  } catch {
    return false;
  }
}

export function getTelegramUser() {
  try {
    const user = WebApp?.initDataUnsafe?.user;
    if (user) {
      const fullName = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
      return {
        id: user.id ? String(user.id) : '',
        username: user.username ? `@${user.username}` : '',
        fullName,
        isPreview: false,
      };
    }
  } catch {
    // ignore
  }

  return {
    id: '',
    username: '',
    fullName: '',
    isPreview: true,
  };
}

export function isAdminUser(userId) {
  if (!ADMIN_ID || !userId) return false;
  return String(userId).trim() === String(ADMIN_ID).trim();
}

export function hapticSelection() {
  try {
    WebApp?.HapticFeedback?.selectionChanged?.();
  } catch {
    // ignore outside Telegram
  }
}

export function hapticImpact(style = 'light') {
  try {
    WebApp?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    // ignore outside Telegram
  }
}

export function hapticNotification(type = 'success') {
  try {
    WebApp?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    // ignore outside Telegram
  }
}

export function closeTelegramApp() {
  try {
    if (isInsideTelegram()) {
      WebApp.close();
    }
  } catch {
    // ignore
  }
}
