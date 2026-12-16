import {
  DEFAULT_IV,
  DEFAULT_KEY,
  DEFAULT_VPN_HOST,
  decodeFromWebVpn,
  encodeToWebVpn,
  getUtf8ByteLength,
  isVpnHostUrl,
  isWebVpnUrl,
  normalizeVpnHost,
} from '../../shared/webvpn';

export interface WebVpnSettings {
  vpnHost: string;
  key: string;
  iv: string;
}

export type UrlConversionAnalysis =
  | {
      kind: 'encode';
      sourceUrl: string;
      targetUrl: string;
      sourceHost: string;
      targetHost: string;
    }
  | {
      kind: 'decode';
      sourceUrl: string;
      targetUrl: string;
      sourceHost: string;
      targetHost: string;
    }
  | {
      kind: 'portal';
      sourceUrl: string;
      sourceHost: string;
    }
  | {
      kind: 'unsupported';
      reason: string;
    }
  | {
      kind: 'error';
      sourceUrl: string;
      error: string;
    };

export const SETTINGS_STORAGE_KEY = 'dlut_webvpn_settings_v1';

export function getDefaultSettings(): WebVpnSettings {
  return {
    vpnHost: DEFAULT_VPN_HOST,
    key: DEFAULT_KEY,
    iv: DEFAULT_IV,
  };
}

export function isDefaultSettings(settings: WebVpnSettings): boolean {
  return (
    normalizeVpnHost(settings.vpnHost) === DEFAULT_VPN_HOST &&
    settings.key === DEFAULT_KEY &&
    settings.iv === DEFAULT_IV
  );
}

export function areKeysValid(settings: Pick<WebVpnSettings, 'key' | 'iv'>): boolean {
  return getUtf8ByteLength(settings.key) === 16 && getUtf8ByteLength(settings.iv) === 16;
}

export async function loadSettings(): Promise<WebVpnSettings> {
  const defaults = getDefaultSettings();
  try {
    const stored = await chrome.storage.local.get(SETTINGS_STORAGE_KEY);
    const raw = stored[SETTINGS_STORAGE_KEY] as Partial<WebVpnSettings> | undefined;
    if (!raw || typeof raw !== 'object') {
      return defaults;
    }

    const vpnHost =
      typeof raw.vpnHost === 'string' && raw.vpnHost.trim() ? raw.vpnHost.trim() : defaults.vpnHost;
    const key =
      typeof raw.key === 'string' && getUtf8ByteLength(raw.key) === 16 ? raw.key : defaults.key;
    const iv =
      typeof raw.iv === 'string' && getUtf8ByteLength(raw.iv) === 16 ? raw.iv : defaults.iv;

    return { vpnHost, key, iv };
  } catch {
    return defaults;
  }
}

export async function saveSettings(settings: WebVpnSettings): Promise<WebVpnSettings> {
  const sanitized: WebVpnSettings = {
    vpnHost: settings.vpnHost.trim() || DEFAULT_VPN_HOST,
    key: settings.key,
    iv: settings.iv,
  };
  await chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: sanitized });
  return sanitized;
}

export async function resetSettings(): Promise<WebVpnSettings> {
  const defaults = getDefaultSettings();
  await chrome.storage.local.set({ [SETTINGS_STORAGE_KEY]: defaults });
  return defaults;
}

export function getSafeHttpUrl(rawUrl?: string | null): URL | null {
  if (!rawUrl) {
    return null;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Classifies an active tab or clicked URL and produces the converted target URL via shared/webvpn.ts.
 */
export function analyzeUrlConversion(
  rawUrl: string | undefined,
  settings: WebVpnSettings,
): UrlConversionAnalysis {
  const parsed = getSafeHttpUrl(rawUrl);
  if (!parsed) {
    return {
      kind: 'unsupported',
      reason: '当前页面不支持转换（仅支持 http / https 网页，内置页可在下方手动粘贴）。',
    };
  }

  const normalizedUrl = parsed.toString();
  const normalizedHost = normalizeVpnHost(settings.vpnHost);

  if (!areKeysValid(settings)) {
    return {
      kind: 'error',
      sourceUrl: normalizedUrl,
      error: '高级设置中的 Key 或 IV 不是 16 字节 UTF-8 字符串，请修正或恢复默认配置。',
    };
  }

  if (isWebVpnUrl(normalizedUrl, normalizedHost)) {
    try {
      const targetUrl = decodeFromWebVpn(normalizedUrl, { key: settings.key });
      const targetParsed = new URL(targetUrl);
      return {
        kind: 'decode',
        sourceUrl: normalizedUrl,
        targetUrl,
        sourceHost: parsed.host,
        targetHost: targetParsed.host,
      };
    } catch (err) {
      return {
        kind: 'error',
        sourceUrl: normalizedUrl,
        error:
          err instanceof Error
            ? `还原失败：${err.message}`
            : '还原失败，请检查高级设置中的 Key 是否正确。',
      };
    }
  }

  if (isVpnHostUrl(normalizedUrl, normalizedHost)) {
    return {
      kind: 'portal',
      sourceUrl: normalizedUrl,
      sourceHost: parsed.host,
    };
  }

  try {
    const targetUrl = encodeToWebVpn(normalizedUrl, {
      vpnHost: normalizedHost,
      key: settings.key,
      iv: settings.iv,
    });
    return {
      kind: 'encode',
      sourceUrl: normalizedUrl,
      targetUrl,
      sourceHost: parsed.host,
      targetHost: normalizedHost,
    };
  } catch (err) {
    return {
      kind: 'error',
      sourceUrl: normalizedUrl,
      error: err instanceof Error ? err.message : '链接加密失败。',
    };
  }
}
