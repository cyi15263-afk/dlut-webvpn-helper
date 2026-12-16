import { createCipheriv } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_IV,
  DEFAULT_KEY,
  DEFAULT_VPN_HOST,
  decodeFromWebVpn,
  encodeToWebVpn,
  extractAndConvertText,
  getUtf8ByteLength,
  isWebVpnUrl,
  verifyKeyAndIv,
} from './webvpn';

function referenceNodeAes128CfbHex(hostname: string, key = DEFAULT_KEY, iv = DEFAULT_IV): string {
  const cipher = createCipheriv(
    'aes-128-cfb',
    Buffer.from(key, 'utf8'),
    Buffer.from(iv, 'utf8'),
  );
  const encrypted = Buffer.concat([cipher.update(hostname, 'utf8'), cipher.final()]);
  return `${Buffer.from(iv, 'utf8').toString('hex')}${encrypted.toString('hex')}`.toLowerCase();
}

describe('shared/webvpn core algorithm', () => {
  it('matches Node native AES-128-CFB output across varied hostname lengths', () => {
    const hosts = [
      'a.cn',
      'dlut.edu.cn',
      'a234567890123.cn', // exact 16 bytes
      'ehall.dlut.edu.cn', // 17 bytes (non-block-aligned)
      'portal.dlut.edu.cn', // 18 bytes
      'abcd.efghij.klmnopqr.dlut.edu.cn', // exact 32 bytes
      'very-long-subdomain.faculty.dlut.edu.cn', // > 32 bytes
      '202.118.66.1',
    ];

    for (const host of hosts) {
      const encoded = encodeToWebVpn(`https://${host}/test`);
      const expectedHex = referenceNodeAes128CfbHex(host);
      expect(encoded).toBe(`https://${DEFAULT_VPN_HOST}/https/${expectedHex}/test`);
      expect(decodeFromWebVpn(encoded)).toBe(`https://${host}/test`);
    }
  });

  it('defaults missing protocol to http:// while preserving explicit https://', () => {
    const bareEncoded = encodeToWebVpn('ehall.dlut.edu.cn/fp/s?id=42');
    expect(bareEncoded).toContain(`https://${DEFAULT_VPN_HOST}/http/`);
    expect(decodeFromWebVpn(bareEncoded)).toBe('http://ehall.dlut.edu.cn/fp/s?id=42');

    const httpsEncoded = encodeToWebVpn('https://ehall.dlut.edu.cn/fp/s?id=42');
    expect(httpsEncoded).toContain(`https://${DEFAULT_VPN_HOST}/https/`);
    expect(decodeFromWebVpn(httpsEncoded)).toBe('https://ehall.dlut.edu.cn/fp/s?id=42');
  });

  it('handles custom ports, query params, hash routes, and root paths symmetrically', () => {
    const cases = [
      'http://202.118.66.1:8080/cas/login?service=http%3A%2F%2Fa.b%2Fc#/auth',
      'https://teach.dlut.edu.cn:8443/api/v1/course?random=0.987654321&term=2026#/detail/12',
      'http://ehall.dlut.edu.cn/',
      'https://sso.dlut.edu.cn/login#/',
      'ehall.dlut.edu.cn:8080/portal',
    ];

    for (const raw of cases) {
      const vpnUrl = encodeToWebVpn(raw);
      const restored = decodeFromWebVpn(vpnUrl);
      const expectedNormalized = raw.includes('://') ? raw : `http://${raw}`;
      expect(restored).toBe(expectedNormalized);
      expect(isWebVpnUrl(vpnUrl)).toBe(true);
    }
  });

  it('prevents double encryption for already-converted WebVPN URLs and portal URLs', () => {
    const vpnUrl = encodeToWebVpn('https://ehall.dlut.edu.cn/fp/s?random=123#/home');
    expect(encodeToWebVpn(vpnUrl)).toBe(vpnUrl);

    const portalUrl = `https://${DEFAULT_VPN_HOST}/login?next=/home`;
    expect(encodeToWebVpn(portalUrl)).toBe(portalUrl);
  });

  it('decodes WebVPN URLs encrypted with an arbitrary random 16-byte IV', () => {
    const randomIv = 'AbCdEf1234567890';
    const customVpn = encodeToWebVpn('https://pan.dlut.edu.cn/share/abc?pwd=123#files', {
      iv: randomIv,
    });
    // Decoding only needs the key since IV is embedded in the first 32 hex characters.
    expect(decodeFromWebVpn(customVpn)).toBe('https://pan.dlut.edu.cn/share/abc?pwd=123#files');
  });

  it('supports custom vpnHost, key, and iv options', () => {
    const customOpts = {
      vpnHost: 'https://vpn.example.edu.cn/',
      key: 'CustomKey1234567',
      iv: 'CustomIV12345678',
    };
    const encoded = encodeToWebVpn('https://intranet.example.edu.cn:9000/app?x=1#/home', customOpts);
    expect(encoded.startsWith('https://vpn.example.edu.cn/https-9000/')).toBe(true);
    expect(decodeFromWebVpn(encoded, { key: customOpts.key })).toBe(
      'https://intranet.example.edu.cn:9000/app?x=1#/home',
    );
  });

  it('rejects invalid key/iv byte lengths and wrong-key decryption', () => {
    expect(getUtf8ByteLength(DEFAULT_KEY)).toBe(16);
    expect(() => encodeToWebVpn('https://ehall.dlut.edu.cn', { key: 'short' })).toThrow(/16 UTF-8 bytes/);
    expect(() => encodeToWebVpn('https://ehall.dlut.edu.cn', { iv: 'too-long-iv-123456' })).toThrow(
      /16 UTF-8 bytes/,
    );

    const encoded = encodeToWebVpn('https://ehall.dlut.edu.cn/index.html');
    expect(() => decodeFromWebVpn(encoded, { key: 'WrongKey12345678' })).toThrow();
    expect(() => decodeFromWebVpn('https://webvpn.dlut.edu.cn/not-a-vpn-link')).toThrow();
  });

  it('extracts and converts noisy WeChat/QQ group notices accurately', () => {
    const existingVpn = encodeToWebVpn('https://teach.dlut.edu.cn/score?term=2026#/list');
    const notice = [
      '【教务通知】各位同学：',
      '1. 请于周五前登录https://ehall.dlut.edu.cn/fp/s?random=0.5582#/?from=wx，填写信息（若无法打开请看teach.dlut.edu.cn:8080/guide）！',
      '2. 维基参考(https://en.wikipedia.org/wiki/Test_(example))。',
      `3. 已转换链接还原测试：${existingVpn}；`,
      '4. 门户地址：https://webvpn.dlut.edu.cn/。',
      '5. 咨询邮箱：jwc@dlut.edu.cn（勿当成网页链接），内网测试地址ehall.dlut.edu.cn/news?id=9(点击进入)',
    ].join('\n');

    const results = extractAndConvertText(notice);
    expect(results).toHaveLength(6);

    expect(results[0].originalUrl).toBe('https://ehall.dlut.edu.cn/fp/s?random=0.5582#/?from=wx');
    expect(results[0].mode).toBe('encoded');
    expect(decodeFromWebVpn(results[0].convertedUrl)).toBe(
      'https://ehall.dlut.edu.cn/fp/s?random=0.5582#/?from=wx',
    );

    expect(results[1].originalUrl).toBe('teach.dlut.edu.cn:8080/guide');
    expect(results[1].mode).toBe('encoded');
    expect(results[1].addedDefaultProtocol).toBe(true);
    expect(decodeFromWebVpn(results[1].convertedUrl)).toBe('http://teach.dlut.edu.cn:8080/guide');

    expect(results[2].originalUrl).toBe('https://en.wikipedia.org/wiki/Test_(example)');
    expect(results[2].mode).toBe('encoded');
    expect(decodeFromWebVpn(results[2].convertedUrl)).toBe(
      'https://en.wikipedia.org/wiki/Test_(example)',
    );

    expect(results[3].originalUrl).toBe(existingVpn);
    expect(results[3].mode).toBe('decoded');
    expect(results[3].convertedUrl).toBe('https://teach.dlut.edu.cn/score?term=2026#/list');

    expect(results[4].originalUrl).toBe('https://webvpn.dlut.edu.cn/');
    expect(results[4].mode).toBe('already-webvpn');

    expect(results[5].originalUrl).toBe('ehall.dlut.edu.cn/news?id=9');
    expect(results[5].mode).toBe('encoded');
    expect(decodeFromWebVpn(results[5].convertedUrl)).toBe('http://ehall.dlut.edu.cn/news?id=9');
  });

  it('verifies Key and IV pairs including matching IV and random IV', () => {
    const officialExact = encodeToWebVpn('https://ehall.dlut.edu.cn/fp/s');
    const exactCheck = verifyKeyAndIv('ehall.dlut.edu.cn', officialExact);
    expect(exactCheck.valid).toBe(true);
    expect(exactCheck.ivExactMatch).toBe(true);

    const officialRandomIv = encodeToWebVpn('https://ehall.dlut.edu.cn/fp/s', {
      iv: 'RandomIv12345678',
    });
    const keyOnlyCheck = verifyKeyAndIv('https://ehall.dlut.edu.cn', officialRandomIv);
    expect(keyOnlyCheck.valid).toBe(true);
    expect(keyOnlyCheck.ivExactMatch).toBe(false);

    const badCheck = verifyKeyAndIv('ehall.dlut.edu.cn', officialExact, {
      key: 'WrongKey12345678',
    });
    expect(badCheck.valid).toBe(false);
  });

  it('handles standard ports, IPv6 hosts, bare webvpn links, and empty inputs cleanly', () => {
    // Standard ports (:80 / :443) are normalized away by URL parser
    const stdHttp = encodeToWebVpn('http://ehall.dlut.edu.cn:80/a');
    expect(stdHttp).toContain('/http/');
    expect(decodeFromWebVpn(stdHttp)).toBe('http://ehall.dlut.edu.cn/a');

    const stdHttps = encodeToWebVpn('https://ehall.dlut.edu.cn:443/a');
    expect(stdHttps).toContain('/https/');
    expect(decodeFromWebVpn(stdHttps)).toBe('https://ehall.dlut.edu.cn/a');

    // IPv6 host roundtrip
    const ipv6 = encodeToWebVpn('http://[::1]:8080/status');
    expect(decodeFromWebVpn(ipv6)).toBe('http://[::1]:8080/status');

    // Bare webvpn link without https:// in group text should still be decoded
    const vpnNoScheme = encodeToWebVpn('https://pan.dlut.edu.cn/s/123').replace(/^https:\/\//, '');
    const extracted = extractAndConvertText(`请查看 ${vpnNoScheme} 谢谢`);
    expect(extracted).toHaveLength(1);
    expect(extracted[0].mode).toBe('decoded');
    expect(extracted[0].convertedUrl).toBe('https://pan.dlut.edu.cn/s/123');

    // Empty / whitespace text returns empty array
    expect(extractAndConvertText('   \n\t  ')).toEqual([]);
  });
});
