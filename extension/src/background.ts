import { extractAndConvertText } from '../../shared/webvpn';
import { analyzeUrlConversion, getSafeHttpUrl, loadSettings } from './storage';

const MENU_OPEN_LINK_ID = 'dlut-webvpn-open-link';
const MENU_EXTRACT_SELECTION_ID = 'dlut-webvpn-extract-selection';
const COMMAND_TOGGLE_WEBVPN = 'toggle-webvpn';

function flashBadge(text: string, color: string): void {
  void chrome.action.setBadgeBackgroundColor({ color });
  void chrome.action.setBadgeText({ text });
  setTimeout(() => {
    void chrome.action.setBadgeText({ text: '' });
  }, 2200);
}

function registerContextMenus(): void {
  chrome.contextMenus.removeAll(() => {
    void chrome.runtime.lastError;
    chrome.contextMenus.create({
      id: MENU_OPEN_LINK_ID,
      title: '通过大工 WebVPN 打开此链接',
      contexts: ['link'],
    });
    chrome.contextMenus.create({
      id: MENU_EXTRACT_SELECTION_ID,
      title: '提取选中文本中的链接并用 WebVPN 打开',
      contexts: ['selection'],
    });
  });
}

async function openInNewTab(url: string, sourceTab?: chrome.tabs.Tab): Promise<void> {
  const safeUrl = getSafeHttpUrl(url);
  if (!safeUrl) {
    flashBadge('!', '#dc2626');
    return;
  }

  await chrome.tabs.create({
    url: safeUrl.toString(),
    index: typeof sourceTab?.index === 'number' ? sourceTab.index + 1 : undefined,
    active: true,
  });
}

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus();
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  void (async () => {
    const settings = await loadSettings();

    if (info.menuItemId === MENU_OPEN_LINK_ID) {
      const analysis = analyzeUrlConversion(info.linkUrl, settings);
      if (analysis.kind === 'encode' || analysis.kind === 'decode') {
        await openInNewTab(analysis.targetUrl, tab);
        return;
      }
      if (analysis.kind === 'portal') {
        await openInNewTab(analysis.sourceUrl, tab);
        return;
      }
      flashBadge('!', '#d97706');
      return;
    }

    if (info.menuItemId === MENU_EXTRACT_SELECTION_ID) {
      const text = info.selectionText?.trim();
      if (!text) {
        flashBadge('!', '#d97706');
        return;
      }

      const items = extractAndConvertText(text, {
        vpnHost: settings.vpnHost,
        key: settings.key,
        iv: settings.iv,
      });

      const firstValid = items.find(
        (item) => item.mode !== 'error' && getSafeHttpUrl(item.convertedUrl) !== null,
      );

      if (!firstValid) {
        flashBadge('0', '#d97706');
        return;
      }

      await openInNewTab(firstValid.convertedUrl, tab);
    }
  })();
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== COMMAND_TOGGLE_WEBVPN) {
    return;
  }

  void (async () => {
    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!activeTab?.id || !activeTab.url) {
      return;
    }

    const settings = await loadSettings();
    const analysis = analyzeUrlConversion(activeTab.url, settings);

    if (analysis.kind === 'encode' || analysis.kind === 'decode') {
      await chrome.tabs.update(activeTab.id, { url: analysis.targetUrl });
      return;
    }

    if (analysis.kind === 'error') {
      flashBadge('!', '#dc2626');
    }
  })();
});
