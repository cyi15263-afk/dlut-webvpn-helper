import {
  extractAndConvertText,
  getUtf8ByteLength,
  normalizeVpnHost,
  type ExtractedLinkItem,
} from '../../shared/webvpn';
import {
  analyzeUrlConversion,
  areKeysValid,
  getDefaultSettings,
  getSafeHttpUrl,
  isDefaultSettings,
  loadSettings,
  resetSettings,
  saveSettings,
  type UrlConversionAnalysis,
  type WebVpnSettings,
} from './storage';

const MODE_LABELS: Record<
  ExtractedLinkItem['mode'],
  { label: string; pillClass: string }
> = {
  encoded: { label: '已转为 WebVPN', pillClass: 'pill pill-sky' },
  decoded: { label: '已还原内网', pillClass: 'pill pill-emerald' },
  'already-webvpn': { label: '已是门户链接', pillClass: 'pill pill-amber' },
  error: { label: '转换失败', pillClass: 'pill pill-rose' },
};

function requireElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required element #${id}`);
  }
  return el as T;
}

const openPortalBtn = requireElement<HTMLButtonElement>('open-portal-btn');
const tabStatusPill = requireElement<HTMLSpanElement>('tab-status-pill');
const tabUrlPreview = requireElement<HTMLDivElement>('tab-url-preview');
const tabNotice = requireElement<HTMLDivElement>('tab-notice');
const tabPrimaryBtn = requireElement<HTMLButtonElement>('tab-primary-btn');
const tabSecondaryBtn = requireElement<HTMLButtonElement>('tab-secondary-btn');

const manualInput = requireElement<HTMLTextAreaElement>('manual-input');
const clearInputBtn = requireElement<HTMLButtonElement>('clear-input-btn');
const copyAllBtn = requireElement<HTMLButtonElement>('copy-all-btn');
const resultsSummary = requireElement<HTMLDivElement>('results-summary');
const resultsList = requireElement<HTMLDivElement>('results-list');

const settingsToggleBtn = requireElement<HTMLButtonElement>('settings-toggle-btn');
const settingsPanel = requireElement<HTMLDivElement>('settings-panel');
const settingsModePill = requireElement<HTMLSpanElement>('settings-mode-pill');
const vpnHostInput = requireElement<HTMLInputElement>('setting-vpnhost');
const keyInput = requireElement<HTMLInputElement>('setting-key');
const ivInput = requireElement<HTMLInputElement>('setting-iv');
const keyBytesBadge = requireElement<HTMLSpanElement>('key-bytes-badge');
const ivBytesBadge = requireElement<HTMLSpanElement>('iv-bytes-badge');
const settingsError = requireElement<HTMLDivElement>('settings-error');
const resetSettingsBtn = requireElement<HTMLButtonElement>('reset-settings-btn');

let currentSettings: WebVpnSettings = getDefaultSettings();
let currentTabId: number | undefined;
let currentTabIndex: number | undefined;
let currentTabUrl: string | undefined;
let currentAnalysis: UrlConversionAnalysis = {
  kind: 'unsupported',
  reason: '正在检测当前标签页...',
};
let latestValidUrls: string[] = [];

async function copyText(text: string): Promise<boolean> {
  if (!text) {
    return false;
  }

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below.
    }
  }

  try {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.top = '-9999px';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(helper);
    return ok;
  } catch {
    return false;
  }
}

function setNotice(el: HTMLElement, message: string | null, variant: 'amber' | 'sky' | 'rose'): void {
  if (!message) {
    el.className = 'notice hidden';
    el.textContent = '';
    return;
  }
  el.className = `notice notice-${variant}`;
  el.textContent = message;
}

function renderActiveTabSection(): void {
  currentAnalysis = analyzeUrlConversion(currentTabUrl, currentSettings);

  tabPrimaryBtn.classList.remove('is-restore');

  if (currentAnalysis.kind === 'encode') {
    tabStatusPill.className = 'pill pill-sky';
    tabStatusPill.textContent = '可转 WebVPN';
    tabUrlPreview.textContent = currentAnalysis.sourceUrl;
    tabUrlPreview.classList.add('mono');
    setNotice(tabNotice, null, 'sky');
    tabPrimaryBtn.textContent = '用 WebVPN 打开当前页';
    tabPrimaryBtn.disabled = false;
    tabSecondaryBtn.disabled = false;
    return;
  }

  if (currentAnalysis.kind === 'decode') {
    tabStatusPill.className = 'pill pill-emerald';
    tabStatusPill.textContent = '已是 WebVPN 链接';
    tabUrlPreview.textContent = `目标内网：${currentAnalysis.targetHost}\n${currentAnalysis.sourceUrl}`;
    tabUrlPreview.classList.add('mono');
    setNotice(tabNotice, null, 'sky');
    tabPrimaryBtn.textContent = '还原为原始校内网址';
    tabPrimaryBtn.classList.add('is-restore');
    tabPrimaryBtn.disabled = false;
    tabSecondaryBtn.disabled = false;
    return;
  }

  if (currentAnalysis.kind === 'portal') {
    tabStatusPill.className = 'pill pill-amber';
    tabStatusPill.textContent = '门户页面';
    tabUrlPreview.textContent = currentAnalysis.sourceUrl;
    tabUrlPreview.classList.add('mono');
    setNotice(tabNotice, '当前已是 WebVPN 门户页面，无需重复转换。', 'amber');
    tabPrimaryBtn.textContent = '用 WebVPN 打开当前页';
    tabPrimaryBtn.disabled = true;
    tabSecondaryBtn.disabled = true;
    return;
  }

  if (currentAnalysis.kind === 'error') {
    tabStatusPill.className = 'pill pill-rose';
    tabStatusPill.textContent = '转换受阻';
    tabUrlPreview.textContent = currentAnalysis.sourceUrl;
    tabUrlPreview.classList.add('mono');
    setNotice(tabNotice, currentAnalysis.error, 'rose');
    tabPrimaryBtn.textContent = '用 WebVPN 打开当前页';
    tabPrimaryBtn.disabled = true;
    tabSecondaryBtn.disabled = true;
    return;
  }

  tabStatusPill.className = 'pill pill-neutral';
  tabStatusPill.textContent = '不支持转换';
  tabUrlPreview.textContent = currentTabUrl ?? '未检测到当前标签页地址';
  tabUrlPreview.classList.add('mono');
  setNotice(tabNotice, '当前页面不支持转换，仍可在下方粘贴文本或链接。', 'amber');
  tabPrimaryBtn.textContent = '用 WebVPN 打开当前页';
  tabPrimaryBtn.disabled = true;
  tabSecondaryBtn.disabled = true;
}

function createResultCard(item: ExtractedLinkItem, idx: number): HTMLElement {
  const card = document.createElement('article');
  card.className = 'result-item';

  const head = document.createElement('div');
  head.className = 'result-item-head';

  const badges = document.createElement('div');
  badges.className = 'result-badges';

  const indexPill = document.createElement('span');
  indexPill.className = 'pill pill-neutral';
  indexPill.textContent = `#${idx + 1}`;
  badges.appendChild(indexPill);

  const modeMeta = MODE_LABELS[item.mode];
  const modePill = document.createElement('span');
  modePill.className = modeMeta.pillClass;
  modePill.textContent = modeMeta.label;
  badges.appendChild(modePill);

  if (item.addedDefaultProtocol) {
    const protoPill = document.createElement('span');
    protoPill.className = 'pill pill-neutral';
    protoPill.textContent = '补全 http://';
    badges.appendChild(protoPill);
  }

  const hostSpan = document.createElement('span');
  hostSpan.className = 'result-host mono';
  hostSpan.title = item.targetHost;
  hostSpan.textContent = item.targetHost;

  head.appendChild(badges);
  head.appendChild(hostSpan);
  card.appendChild(head);

  if (item.mode === 'error') {
    const errDiv = document.createElement('div');
    errDiv.className = 'result-error';
    errDiv.textContent = item.error ?? '无法解析或转换该链接。';
    card.appendChild(errDiv);
    return card;
  }

  const urlDiv = document.createElement('div');
  urlDiv.className = 'result-url mono';
  urlDiv.textContent = item.convertedUrl;
  card.appendChild(urlDiv);

  const actions = document.createElement('div');
  actions.className = 'result-actions';

  const safeHref = getSafeHttpUrl(item.convertedUrl);

  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'btn btn-primary btn-sm';
  openBtn.textContent = '打开';
  openBtn.disabled = !safeHref;
  if (safeHref) {
    openBtn.addEventListener('click', () => {
      void chrome.tabs.create({
        url: safeHref.toString(),
        index: typeof currentTabIndex === 'number' ? currentTabIndex + 1 : undefined,
      });
    });
  }

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'btn btn-secondary btn-sm';
  copyBtn.textContent = '复制';
  let copyTimer: number | undefined;
  copyBtn.addEventListener('click', () => {
    void copyText(item.convertedUrl).then((ok) => {
      if (!ok) {
        return;
      }
      copyBtn.textContent = '已复制';
      copyBtn.classList.add('is-copied');
      if (copyTimer !== undefined) {
        window.clearTimeout(copyTimer);
      }
      copyTimer = window.setTimeout(() => {
        copyBtn.textContent = '复制';
        copyBtn.classList.remove('is-copied');
      }, 1500);
    });
  });

  actions.appendChild(openBtn);
  actions.appendChild(copyBtn);
  card.appendChild(actions);

  return card;
}

function renderManualExtraction(): void {
  const raw = manualInput.value;
  const trimmed = raw.trim();

  clearInputBtn.classList.toggle('hidden', raw.length === 0);
  resultsList.replaceChildren();
  resultsSummary.replaceChildren();
  latestValidUrls = [];

  if (!trimmed) {
    resultsSummary.classList.add('hidden');
    copyAllBtn.classList.add('hidden');
    return;
  }

  if (!areKeysValid(currentSettings)) {
    resultsSummary.classList.add('hidden');
    copyAllBtn.classList.add('hidden');
    const errHint = document.createElement('div');
    errHint.className = 'notice notice-rose';
    errHint.textContent = 'Key 或 IV 长度无效，请先在下方「高级设置」中修正为 16 字节 UTF-8 字符串。';
    resultsList.appendChild(errHint);
    return;
  }

  const items = extractAndConvertText(raw, {
    vpnHost: currentSettings.vpnHost,
    key: currentSettings.key,
    iv: currentSettings.iv,
  });

  if (items.length === 0) {
    resultsSummary.classList.add('hidden');
    copyAllBtn.classList.add('hidden');
    const empty = document.createElement('div');
    empty.className = 'empty-hint';
    empty.textContent = '未在输入内容中识别到有效的 http(s):// 或 *.dlut.edu.cn 链接';
    resultsList.appendChild(empty);
    return;
  }

  const encodedCount = items.filter((item) => item.mode === 'encoded').length;
  const decodedCount = items.filter((item) => item.mode === 'decoded').length;
  latestValidUrls = items
    .filter((item) => item.mode !== 'error')
    .map((item) => item.convertedUrl);

  copyAllBtn.classList.toggle('hidden', latestValidUrls.length <= 1);

  const totalPill = document.createElement('span');
  totalPill.className = 'pill pill-neutral';
  totalPill.textContent = `共 ${items.length} 条`;
  resultsSummary.appendChild(totalPill);

  if (encodedCount > 0) {
    const encPill = document.createElement('span');
    encPill.className = 'pill pill-sky';
    encPill.textContent = `${encodedCount} 转 WebVPN`;
    resultsSummary.appendChild(encPill);
  }

  if (decodedCount > 0) {
    const decPill = document.createElement('span');
    decPill.className = 'pill pill-emerald';
    decPill.textContent = `${decodedCount} 还原内网`;
    resultsSummary.appendChild(decPill);
  }

  resultsSummary.classList.remove('hidden');

  items.forEach((item, idx) => {
    resultsList.appendChild(createResultCard(item, idx));
  });
}

function renderSettingsState(): void {
  const keyBytes = getUtf8ByteLength(currentSettings.key);
  const ivBytes = getUtf8ByteLength(currentSettings.iv);
  const keyOk = keyBytes === 16;
  const ivOk = ivBytes === 16;

  keyBytesBadge.textContent = `${keyBytes} / 16 字节`;
  keyBytesBadge.className = `bytes-badge ${keyOk ? 'valid' : 'invalid'}`;
  keyInput.classList.toggle('invalid', !keyOk);

  ivBytesBadge.textContent = `${ivBytes} / 16 字节`;
  ivBytesBadge.className = `bytes-badge ${ivOk ? 'valid' : 'invalid'}`;
  ivInput.classList.toggle('invalid', !ivOk);

  const customized = !isDefaultSettings(currentSettings);
  settingsModePill.textContent = customized ? '已自定义配置' : '默认大工配置';
  settingsModePill.className = `pill ${customized ? 'pill-amber' : 'pill-neutral'}`;

  if (!keyOk || !ivOk) {
    setNotice(
      settingsError,
      'Key 与 IV 必须均为 16 字节 UTF-8 字符串，修正后将自动保存并生效。',
      'rose',
    );
  } else {
    setNotice(settingsError, null, 'rose');
  }
}

function handleSettingsInput(): void {
  currentSettings = {
    vpnHost: vpnHostInput.value,
    key: keyInput.value,
    iv: ivInput.value,
  };

  renderSettingsState();
  renderActiveTabSection();
  renderManualExtraction();

  if (areKeysValid(currentSettings)) {
    void saveSettings(currentSettings);
  }
}

async function navigateTab(openInNewTab: boolean): Promise<void> {
  if (currentAnalysis.kind !== 'encode' && currentAnalysis.kind !== 'decode') {
    return;
  }

  const safeTarget = getSafeHttpUrl(currentAnalysis.targetUrl);
  if (!safeTarget) {
    return;
  }

  if (openInNewTab || typeof currentTabId !== 'number') {
    await chrome.tabs.create({
      url: safeTarget.toString(),
      index: typeof currentTabIndex === 'number' ? currentTabIndex + 1 : undefined,
    });
  } else {
    await chrome.tabs.update(currentTabId, { url: safeTarget.toString() });
  }

  window.close();
}

async function init(): Promise<void> {
  currentSettings = await loadSettings();
  vpnHostInput.value = currentSettings.vpnHost;
  keyInput.value = currentSettings.key;
  ivInput.value = currentSettings.iv;
  renderSettingsState();

  try {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTabId = activeTab?.id;
    currentTabIndex = activeTab?.index;
    currentTabUrl = activeTab?.url;
  } catch {
    currentTabUrl = undefined;
  }

  renderActiveTabSection();
  renderManualExtraction();
}

openPortalBtn.addEventListener('click', () => {
  const portalUrl = `https://${normalizeVpnHost(currentSettings.vpnHost)}`;
  void chrome.tabs.create({
    url: portalUrl,
    index: typeof currentTabIndex === 'number' ? currentTabIndex + 1 : undefined,
  });
});

tabPrimaryBtn.addEventListener('click', () => {
  void navigateTab(false);
});

tabSecondaryBtn.addEventListener('click', () => {
  void navigateTab(true);
});

manualInput.addEventListener('input', () => {
  renderManualExtraction();
});

clearInputBtn.addEventListener('click', () => {
  manualInput.value = '';
  renderManualExtraction();
  manualInput.focus();
});

let copyAllTimer: number | undefined;
copyAllBtn.addEventListener('click', () => {
  if (latestValidUrls.length === 0) {
    return;
  }
  void copyText(latestValidUrls.join('\n')).then((ok) => {
    if (!ok) {
      return;
    }
    copyAllBtn.textContent = '已复制全部';
    if (copyAllTimer !== undefined) {
      window.clearTimeout(copyAllTimer);
    }
    copyAllTimer = window.setTimeout(() => {
      copyAllBtn.textContent = '复制全部';
    }, 1500);
  });
});

settingsToggleBtn.addEventListener('click', () => {
  const expanded = settingsToggleBtn.getAttribute('aria-expanded') === 'true';
  settingsToggleBtn.setAttribute('aria-expanded', String(!expanded));
  settingsPanel.classList.toggle('hidden', expanded);
});

vpnHostInput.addEventListener('input', handleSettingsInput);
keyInput.addEventListener('input', handleSettingsInput);
ivInput.addEventListener('input', handleSettingsInput);

resetSettingsBtn.addEventListener('click', () => {
  void resetSettings().then((defaults) => {
    currentSettings = defaults;
    vpnHostInput.value = defaults.vpnHost;
    keyInput.value = defaults.key;
    ivInput.value = defaults.iv;
    renderSettingsState();
    renderActiveTabSection();
    renderManualExtraction();
  });
});

void init();
