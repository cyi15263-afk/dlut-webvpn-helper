import {
  DEFAULT_IV,
  DEFAULT_KEY,
  DEFAULT_VPN_HOST,
} from '../../../shared/webvpn';

export interface WebVpnSettings {
  vpnHost: string;
  key: string;
  iv: string;
}

const STORAGE_KEY = 'dlut-webvpn-helper:settings:v1';

export function getDefaultSettings(): WebVpnSettings {
  return {
    vpnHost: DEFAULT_VPN_HOST,
    key: DEFAULT_KEY,
    iv: DEFAULT_IV,
  };
}

export function loadSettings(): WebVpnSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<WebVpnSettings>;
    return {
      vpnHost: typeof parsed.vpnHost === 'string' && parsed.vpnHost.trim() ? parsed.vpnHost : defaults.vpnHost,
      key: typeof parsed.key === 'string' ? parsed.key : defaults.key,
      iv: typeof parsed.iv === 'string' ? parsed.iv : defaults.iv,
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: WebVpnSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / private mode failures gracefully.
  }
}

export function isDefaultSettings(settings: WebVpnSettings): boolean {
  return (
    settings.vpnHost.trim() === DEFAULT_VPN_HOST &&
    settings.key === DEFAULT_KEY &&
    settings.iv === DEFAULT_IV
  );
}

/**
 * Copies text to clipboard with an execCommand fallback for restricted mobile WebViews.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) {
    return false;
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea copy fallback.
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}
