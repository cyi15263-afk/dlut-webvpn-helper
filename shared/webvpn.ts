import CryptoJS from 'crypto-js';

export const DEFAULT_VPN_HOST = 'webvpn.dlut.edu.cn';
export const DEFAULT_KEY = 'Wxzxvpn2023key@$';
export const DEFAULT_IV = 'Wxzxvpn2023key@$';

export interface WebVpnEncodeOptions {
  vpnHost?: string;
  key?: string;
  iv?: string;
}

export interface WebVpnDecodeOptions {
  key?: string;
}

export interface WebVpnOptions {
  vpnHost?: string;
  key?: string;
  iv?: string;
  deduplicate?: boolean;
}

export type ConversionMode = 'encoded' | 'decoded' | 'already-webvpn' | 'error';

export interface ExtractedLinkItem {
  originalUrl: string;
  normalizedUrl: string;
  convertedUrl: string;
  mode: ConversionMode;
  addedDefaultProtocol: boolean;
  targetHost: string;
  index: number;
  error?: string;
}

export interface KeyVerificationResult {
  valid: boolean;
  ivExactMatch: boolean;
  expectedHost: string;
  decryptedHost?: string;
  generatedVpnUrl?: string;
  reason: string;
}

const WEBVPN_PATH_REGEX = /^(https?|http-\d+|https-\d+)\/([0-9a-fA-F]{33,})(\/.*)?$/;
const TRAILING_PUNCT_REGEX = /[，。；：！？、）》】」』”’〉》….,;:!?'"`]$/;
const UNSUPPORTED_SCHEME_PREFIX_REGEX = /^(?:mailto|javascript|data|tel|blob|about):/i;
const EXPLICIT_SCHEME_REGEX = /^([a-zA-Z][a-zA-Z0-9+.-]*):\/\//;
const VALID_HOST_REGEX =
  /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9_-]*[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9_-]*[a-zA-Z0-9])?)*|\[[0-9a-fA-F:.%]+\])$/;

/**
 * Returns the UTF-8 byte length of a string using CryptoJS without DOM/TextEncoder reliance.
 */
export function getUtf8ByteLength(value: string): number {
  return CryptoJS.enc.Utf8.parse(value).sigBytes;
}

/**
 * Normalizes a configured WebVPN host (strips protocol, trailing slashes, and lowercases).
 */
export function normalizeVpnHost(vpnHost?: string): string {
  const trimmed = (vpnHost ?? '').trim();
  if (!trimmed) {
    return DEFAULT_VPN_HOST;
  }

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, '')}`;

  try {
    const parsed = new URL(withScheme);
    return parsed.host.toLowerCase();
  } catch {
    return trimmed
      .replace(/^https?:\/\//i, '')
      .replace(/\/.*$/, '')
      .toLowerCase();
  }
}

function parseUtf8WordArray16(value: string, fieldName: 'Key' | 'IV'): CryptoJS.lib.WordArray {
  const wordArray = CryptoJS.enc.Utf8.parse(value);
  if (wordArray.sigBytes !== 16) {
    throw new Error(`${fieldName} must be exactly 16 UTF-8 bytes (got ${wordArray.sigBytes} bytes)`);
  }
  return wordArray;
}

function normalizeInputUrl(
  rawUrl: string,
  defaultProtocol: 'http' | 'https' = 'http',
): { url: URL; addedDefaultProtocol: boolean } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    throw new Error('URL cannot be empty');
  }

  if (UNSUPPORTED_SCHEME_PREFIX_REGEX.test(trimmed)) {
    throw new Error(`Unsupported URL scheme in "${trimmed}"`);
  }

  let candidate = trimmed;
  let addedDefaultProtocol = false;

  if (trimmed.startsWith('//')) {
    candidate = `${defaultProtocol}:${trimmed}`;
    addedDefaultProtocol = true;
  } else if (!EXPLICIT_SCHEME_REGEX.test(trimmed)) {
    candidate = `${defaultProtocol}://${trimmed}`;
    addedDefaultProtocol = true;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(`Invalid URL: "${rawUrl}"`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol "${parsed.protocol}" (only http and https are supported)`);
  }

  return { url: parsed, addedDefaultProtocol };
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countOccurrences(text: string, char: string): number {
  let count = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === char) {
      count += 1;
    }
  }
  return count;
}

function stripTrailingPunctuation(rawCandidate: string): string {
  let result = rawCandidate;

  while (result.length > 0) {
    if (TRAILING_PUNCT_REGEX.test(result)) {
      result = result.slice(0, -1);
      continue;
    }

    const last = result[result.length - 1];
    if (last === ')' && countOccurrences(result, ')') > countOccurrences(result, '(')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === '(' && countOccurrences(result, '(') > countOccurrences(result, ')')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === ']' && countOccurrences(result, ']') > countOccurrences(result, '[')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === '[' && countOccurrences(result, '[') > countOccurrences(result, ']')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === '}' && countOccurrences(result, '}') > countOccurrences(result, '{')) {
      result = result.slice(0, -1);
      continue;
    }
    if (last === '{' && countOccurrences(result, '{') > countOccurrences(result, '}')) {
      result = result.slice(0, -1);
      continue;
    }

    break;
  }

  return result;
}

/**
 * Checks whether a URL already points to the given WebVPN host with an encrypted WebVPN path.
 */
export function isWebVpnUrl(rawUrl: string, vpnHost: string = DEFAULT_VPN_HOST): boolean {
  try {
    const { url } = normalizeInputUrl(rawUrl, 'https');
    const normalizedHost = normalizeVpnHost(vpnHost);
    if (url.host.toLowerCase() !== normalizedHost) {
      return false;
    }
    const strippedPath = url.pathname.replace(/^\/+/, '');
    return WEBVPN_PATH_REGEX.test(strippedPath);
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL's host matches the configured WebVPN gateway host.
 */
export function isVpnHostUrl(rawUrl: string, vpnHost: string = DEFAULT_VPN_HOST): boolean {
  try {
    const { url } = normalizeInputUrl(rawUrl, 'https');
    const normalizedHost = normalizeVpnHost(vpnHost);
    return url.host.toLowerCase() === normalizedHost;
  } catch {
    return false;
  }
}

/**
 * Encrypts a standard intranet/public URL into a DLUT WebVPN URL using AES-128-CFB.
 * If the URL already belongs to the configured WebVPN host, returns it without double-encryption.
 */
export function encodeToWebVpn(rawUrl: string, options?: WebVpnEncodeOptions): string {
  const vpnHost = normalizeVpnHost(options?.vpnHost);
  const key = options?.key ?? DEFAULT_KEY;
  const iv = options?.iv ?? DEFAULT_IV;

  const { url } = normalizeInputUrl(rawUrl, 'http');

  // Prevent double encryption if the URL already points to the WebVPN gateway.
  if (url.host.toLowerCase() === vpnHost) {
    return `https://${vpnHost}${url.pathname}${url.search}${url.hash}`;
  }

  const keyWA = parseUtf8WordArray16(key, 'Key');
  const ivWA = parseUtf8WordArray16(iv, 'IV');

  const protocol = url.protocol.replace(/:$/, '').toLowerCase();
  const hostname = url.hostname;
  const port = url.port;
  const protoSegment = port ? `${protocol}-${port}` : protocol;

  const plainWA = CryptoJS.enc.Utf8.parse(hostname);
  const encrypted = CryptoJS.AES.encrypt(plainWA, keyWA, {
    iv: ivWA,
    mode: CryptoJS.mode.CFB,
    padding: CryptoJS.pad.NoPadding,
  });

  const ivHex = ivWA.toString(CryptoJS.enc.Hex).toLowerCase();
  const cipherHex = encrypted.ciphertext.toString(CryptoJS.enc.Hex).toLowerCase();

  return `https://${vpnHost}/${protoSegment}/${ivHex}${cipherHex}${url.pathname}${url.search}${url.hash}`;
}

/**
 * Restores a DLUT WebVPN URL back to its original intranet/target URL.
 */
export function decodeFromWebVpn(vpnUrl: string, options?: WebVpnDecodeOptions): string {
  const key = options?.key ?? DEFAULT_KEY;
  const keyWA = parseUtf8WordArray16(key, 'Key');

  const { url } = normalizeInputUrl(vpnUrl, 'https');
  const strippedPath = url.pathname.replace(/^\/+/, '');
  const match = WEBVPN_PATH_REGEX.exec(strippedPath);

  if (!match) {
    throw new Error('URL path does not match WebVPN encrypted format');
  }

  const [, protoSegment, hexPayload, restPath] = match;
  const ivHex = hexPayload.slice(0, 32);
  const cipherHex = hexPayload.slice(32);

  if (cipherHex.length === 0 || cipherHex.length % 2 !== 0) {
    throw new Error('Invalid WebVPN encrypted payload length');
  }

  const ivWA = CryptoJS.enc.Hex.parse(ivHex);
  const cipherWA = CryptoJS.enc.Hex.parse(cipherHex);
  const cipherParams = CryptoJS.lib.CipherParams.create({
    ciphertext: cipherWA,
  });

  const decrypted = CryptoJS.AES.decrypt(cipherParams, keyWA, {
    iv: ivWA,
    mode: CryptoJS.mode.CFB,
    padding: CryptoJS.pad.NoPadding,
  });

  let hostname: string;
  try {
    hostname = decrypted.toString(CryptoJS.enc.Utf8);
  } catch {
    throw new Error('Decryption failed: invalid key or malformed UTF-8 hostname');
  }

  if (!hostname || !VALID_HOST_REGEX.test(hostname)) {
    throw new Error('Decryption failed: resulting hostname is invalid (check your Key)');
  }

  const dashIndex = protoSegment.indexOf('-');
  const protocol = dashIndex === -1 ? protoSegment : protoSegment.slice(0, dashIndex);
  const port = dashIndex === -1 ? '' : protoSegment.slice(dashIndex + 1);

  const restored = `${protocol}://${hostname}${port ? `:${port}` : ''}${restPath || '/'}${url.search}${url.hash}`;

  try {
    new URL(restored);
  } catch {
    throw new Error('Decryption failed: restored string is not a valid URL');
  }

  return restored;
}

/**
 * Extracts all http(s) links and bare *.dlut.edu.cn links from noisy notice text
 * (WeChat/QQ messages), strips accidental trailing punctuation, and automatically
 * converts ordinary links to WebVPN or restores WebVPN links back to intranet URLs.
 */
export function extractAndConvertText(
  rawText: string,
  options?: WebVpnOptions,
): ExtractedLinkItem[] {
  if (!rawText || !rawText.trim()) {
    return [];
  }

  const vpnHost = normalizeVpnHost(options?.vpnHost);
  const vpnHostname = vpnHost.split(':')[0];
  const key = options?.key ?? DEFAULT_KEY;
  const iv = options?.iv ?? DEFAULT_IV;
  const deduplicate = options?.deduplicate ?? true;

  const bareHostPatterns = ['(?:[a-zA-Z0-9-]+\\.)*dlut\\.edu\\.cn'];
  if (vpnHostname && !/(?:^|\.)dlut\.edu\.cn$/i.test(vpnHostname)) {
    bareHostPatterns.push(escapeRegExp(vpnHostname));
  }

  const urlRegex = new RegExp(
    `https?:\\/\\/[A-Za-z0-9\\-._~:/?#[\\]@!$&'()*+,;=%]+|` +
      `(?<![A-Za-z0-9._@-])(?:${bareHostPatterns.join('|')})(?::\\d{1,5})?(?:[/?#][A-Za-z0-9\\-._~:/?#[\\]@!$&'()*+,;=%]*)?(?![A-Za-z0-9-]|\\.[A-Za-z0-9-])`,
    'gi',
  );

  const results: ExtractedLinkItem[] = [];
  const seen = new Set<string>();

  for (const match of rawText.matchAll(urlRegex)) {
    const rawCandidate = match[0];
    const index = match.index ?? 0;
    const cleaned = stripTrailingPunctuation(rawCandidate);

    if (!cleaned || /^https?:\/\/$/i.test(cleaned)) {
      continue;
    }

    let normalizedUrl: string;
    let addedDefaultProtocol: boolean;
    let parsedUrl: URL;

    try {
      const normalized = normalizeInputUrl(cleaned, 'http');
      parsedUrl = normalized.url;
      addedDefaultProtocol = normalized.addedDefaultProtocol;
      // Preserve explicit user-facing normalized URL string
      normalizedUrl = parsedUrl.toString();
    } catch {
      continue;
    }

    if (deduplicate) {
      const dedupeKey = `${parsedUrl.host.toLowerCase()}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}::${parsedUrl.protocol}`;
      if (seen.has(dedupeKey)) {
        continue;
      }
      seen.add(dedupeKey);
    }

    const hostLower = parsedUrl.host.toLowerCase();
    const strippedPath = parsedUrl.pathname.replace(/^\/+/, '');

    if (hostLower === vpnHost) {
      if (WEBVPN_PATH_REGEX.test(strippedPath)) {
        try {
          const decodedUrl = decodeFromWebVpn(normalizedUrl, { key });
          const decodedParsed = new URL(decodedUrl);
          results.push({
            originalUrl: cleaned,
            normalizedUrl,
            convertedUrl: decodedUrl,
            mode: 'decoded',
            addedDefaultProtocol,
            targetHost: decodedParsed.host,
            index,
          });
        } catch (err) {
          results.push({
            originalUrl: cleaned,
            normalizedUrl,
            convertedUrl: normalizedUrl,
            mode: 'error',
            addedDefaultProtocol,
            targetHost: hostLower,
            index,
            error: err instanceof Error ? err.message : 'Failed to decode WebVPN URL',
          });
        }
      } else {
        const portalUrl = `https://${vpnHost}${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;
        results.push({
          originalUrl: cleaned,
          normalizedUrl,
          convertedUrl: portalUrl,
          mode: 'already-webvpn',
          addedDefaultProtocol,
          targetHost: hostLower,
          index,
        });
      }
      continue;
    }

    try {
      const encodedUrl = encodeToWebVpn(normalizedUrl, { vpnHost, key, iv });
      results.push({
        originalUrl: cleaned,
        normalizedUrl,
        convertedUrl: encodedUrl,
        mode: 'encoded',
        addedDefaultProtocol,
        targetHost: parsedUrl.host,
        index,
      });
    } catch (err) {
      results.push({
        originalUrl: cleaned,
        normalizedUrl,
        convertedUrl: normalizedUrl,
        mode: 'error',
        addedDefaultProtocol,
        targetHost: parsedUrl.host,
        index,
        error: err instanceof Error ? err.message : 'Failed to encode URL',
      });
    }
  }

  return results;
}

/**
 * Verifies current Key and IV against a known pair of intranet domain/URL and official WebVPN URL.
 */
export function verifyKeyAndIv(
  domainOrUrl: string,
  officialVpnUrl: string,
  options?: WebVpnOptions,
): KeyVerificationResult {
  const vpnHost = normalizeVpnHost(options?.vpnHost);
  const key = options?.key ?? DEFAULT_KEY;
  const iv = options?.iv ?? DEFAULT_IV;

  let expectedParsed: URL;
  try {
    expectedParsed = normalizeInputUrl(domainOrUrl, 'http').url;
  } catch (err) {
    return {
      valid: false,
      ivExactMatch: false,
      expectedHost: domainOrUrl.trim(),
      reason: err instanceof Error ? err.message : '原始域名或链接格式无效',
    };
  }

  const expectedHostname = expectedParsed.hostname.toLowerCase();

  let decodedOfficial: string;
  try {
    decodedOfficial = decodeFromWebVpn(officialVpnUrl, { key });
  } catch (err) {
    return {
      valid: false,
      ivExactMatch: false,
      expectedHost: expectedHostname,
      reason: err instanceof Error ? err.message : '无法使用当前 Key 解密官方 WebVPN 链接',
    };
  }

  const decodedHostname = new URL(decodedOfficial).hostname.toLowerCase();
  if (decodedHostname !== expectedHostname) {
    return {
      valid: false,
      ivExactMatch: false,
      expectedHost: expectedHostname,
      decryptedHost: decodedHostname,
      reason: `解密域名为 ${decodedHostname}，与期望的 ${expectedHostname} 不一致`,
    };
  }

  let generatedVpnUrl: string;
  try {
    // Re-encode using the protocol/port from the official WebVPN link so hex payloads can be compared directly.
    const officialParsed = normalizeInputUrl(officialVpnUrl, 'https').url;
    const officialMatch = WEBVPN_PATH_REGEX.exec(officialParsed.pathname.replace(/^\/+/, ''));
    const officialProto = officialMatch?.[1] ?? 'http';
    const dashIndex = officialProto.indexOf('-');
    const proto = dashIndex === -1 ? officialProto : officialProto.slice(0, dashIndex);
    const port = dashIndex === -1 ? '' : officialProto.slice(dashIndex + 1);
    const sampleUrl = `${proto}://${expectedHostname}${port ? `:${port}` : ''}/`;

    generatedVpnUrl = encodeToWebVpn(sampleUrl, { vpnHost, key, iv });

    const officialHex = officialMatch?.[2].toLowerCase() ?? '';
    const generatedMatch = WEBVPN_PATH_REGEX.exec(
      new URL(generatedVpnUrl).pathname.replace(/^\/+/, ''),
    );
    const generatedHex = generatedMatch?.[2].toLowerCase() ?? '';
    const ivExactMatch = officialHex === generatedHex;

    return {
      valid: true,
      ivExactMatch,
      expectedHost: expectedHostname,
      decryptedHost: decodedHostname,
      generatedVpnUrl,
      reason: ivExactMatch
        ? 'Key 与 IV 与官方链接完全一致，可直接加解密。'
        : 'Key 验证通过（官方链接使用了不同的 IV 前缀，当前 Key 仍可正常加密与解密还原）。',
    };
  } catch (err) {
    return {
      valid: false,
      ivExactMatch: false,
      expectedHost: expectedHostname,
      decryptedHost: decodedHostname,
      reason: err instanceof Error ? err.message : '生成对比链接时出错',
    };
  }
}
