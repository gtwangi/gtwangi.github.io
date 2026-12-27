import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

const HOME = 'https://gtwangi.github.io/iw-calc/';
const EV_URL = 'https://gtwangi.github.io/iw-calc/ev/';

function metaContent(html, attr, key) {
  // <meta 속성="키" content="값"> (속성 순서 무관하게 찾기)
  const tags = html.match(/<meta\b[^>]*>/g) || [];
  for (const tag of tags) {
    const k = tag.match(new RegExp(`\\b${attr}="([^"]*)"`));
    if (k && k[1] === key) {
      const c = tag.match(/\bcontent="([^"]*)"/);
      if (c) return c[1];
    }
  }
  return null;
}

function jsonLd(html) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, 'JSON-LD 블록이 있어야 합니다');
  return JSON.parse(m[1]);
}

function faqPairs(html) {
  const out = [];
  const re = /<details class="faq-item">\s*<summary>([\s\S]*?)<\/summary>\s*<p class="faq-a">([\s\S]*?)<\/p>\s*<\/details>/g;
  let m;
  while ((m = re.exec(html))) {
    out.push({ q: m[1].trim(), a: m[2].trim() });
  }
  return out;
}

/* ───────────── /ev/ 단독 페이지 ───────────── */

test('/ev/ 단독 페이지: 전용 title·description·canonical·OG 메타가 있다', () => {
  const html = read('ev/index.html');

  const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
  assert.match(title, /전기차 충전비/);
  assert.match(title, /\| iw-calc$/);
  assert.notEqual(title, read('index.html').match(/<title>([^<]+)<\/title>/)?.[1]);

  const desc = metaContent(html, 'name', 'description');
  assert.ok(desc && desc.length >= 60, 'description은 있어야 하고 충분히 길어야 합니다');
  assert.match(desc, /전기차/);
  assert.notEqual(desc, metaContent(read('index.html'), 'name', 'description'));

  assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], EV_URL);
  assert.equal(metaContent(html, 'property', 'og:url'), EV_URL);
  assert.equal(metaContent(html, 'property', 'og:type'), 'website');
  assert.match(metaContent(html, 'property', 'og:title') ?? '', /전기차 충전비/);
  assert.ok((metaContent(html, 'property', 'og:description') ?? '').length > 20);
  assert.equal(metaContent(html, 'property', 'og:image'), `${HOME}assets/og.png`);
  assert.equal(metaContent(html, 'name', 'twitter:card'), 'summary_large_image');
  assert.match(html, /<html lang="ko">/);
});

test('/ev/ 단독 페이지: 자산은 상대경로로 재사용하고 파일이 실제로 있다', () => {
  const html = read('ev/index.html');
  assert.match(html, /<link rel="stylesheet" href="\.\.\/assets\/styles\.css">/);
  assert.match(html, /<script type="module" src="\.\.\/assets\/app\.js"><\/script>/);
  assert.match(html, /<link rel="icon" href="\.\.\/assets\/favicon\.svg" type="image\/svg\+xml">/);
  for (const rel of ['ev/index.html', 'assets/styles.css', 'assets/app.js', 'assets/calc.js', 'assets/favicon.svg', 'assets/og.png']) {
    assert.ok(existsSync(path.join(ROOT, rel)), `${rel} 파일이 있어야 합니다`);
  }
  // 중복 JS 없이 기존 app.js/calc.js를 그대로 쓴다
  assert.equal(existsSync(path.join(ROOT, 'assets/ev.js')), false);
});

test('/ev/ 단독 페이지: EV 계산기 요소는 그대로, DSR 패널·탭은 없다', () => {
  const html = read('ev/index.html');
  const requiredIds = [
    'panel-ev', 'ev-form', 'ev-km', 'ev-eff', 'ev-price', 'ev-ice-eff', 'ev-fuel',
    'ev-reset', 'ev-result', 'ev-empty', 'ev-result-body', 'ev-saving-big',
    'ev-saving-sub', 'ev-per100-ev', 'ev-per100-ice', 'ev-annual-saving',
    'ev-copy-result', 'ev-copy-link', 'ev-warn', 'ev-msg',
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `#${id}가 있어야 합니다`);
  }
  assert.equal(html.includes('id="panel-dsr"'), false);
  assert.equal(html.includes('id="dsr-form"'), false);
  assert.equal(/class="tab[ "]/.test(html), false, '탭 버튼이 없어야 합니다');
  assert.equal(html.includes('role="tablist"'), false);
  // 프리셋 3종
  assert.equal((html.match(/class="chip preset"/g) || []).length, 3);
});

test('/ev/ JSON-LD: WebApplication·FAQPage·BreadcrumbList가 화면 FAQ와 일치한다', () => {
  const html = read('ev/index.html');
  const ld = jsonLd(html);
  const graph = ld['@graph'];
  const app = graph.find((n) => n['@type'] === 'WebApplication');
  assert.ok(app);
  assert.equal(app.url, EV_URL);
  assert.equal(app.isAccessibleForFree, true);

  const faq = graph.find((n) => n['@type'] === 'FAQPage');
  const pairs = faqPairs(html);
  assert.equal(pairs.length, 4);
  assert.equal(faq.mainEntity.length, pairs.length);
  for (let i = 0; i < pairs.length; i++) {
    assert.equal(faq.mainEntity[i].name, pairs[i].q);
    assert.equal(faq.mainEntity[i].acceptedAnswer.text, pairs[i].a);
  }

  const crumbs = graph.find((n) => n['@type'] === 'BreadcrumbList');
  assert.ok(crumbs);
  assert.equal(crumbs.itemListElement.at(-1).item, EV_URL);
});

/* ───────────── 내부 링크·사이트맵 ───────────── */

test('메인 ↔ /ev/ 내부 링크가 서로 있다', () => {
  const home = read('index.html');
  const ev = read('ev/index.html');
  assert.match(home, /href="\.\/ev\/"/);
  assert.match(ev, /href="\.\.\/"/);
  assert.match(ev, /href="\.\.\/\?tab=dsr"/);
  // 기존 ?tab=ev 진입도 그대로 유지
  assert.match(home, /data-tab="ev"/);
  assert.match(home, /id="panel-ev"/);
});

test('sitemap.xml에 홈과 /ev/가 모두 있다', () => {
  const xml = read('sitemap.xml');
  assert.ok(xml.includes(`<loc>${HOME}</loc>`));
  assert.ok(xml.includes(`<loc>${EV_URL}</loc>`));
  assert.equal((xml.match(/<url>/g) || []).length, 2);
});

test('llms.txt·robots.txt가 /ev/와 사이트맵을 안내한다', () => {
  const llms = read('llms.txt');
  assert.ok(llms.includes(EV_URL));
  const robots = read('robots.txt');
  assert.ok(robots.includes(`Sitemap: ${HOME}sitemap.xml`));
});

/* ───────────── 개인정보·추적 금지 ───────────── */

test('분석·트래커·외부 요청 코드가 없다 (개인정보 0 원칙)', () => {
  const files = ['index.html', 'ev/index.html', 'assets/app.js', 'assets/calc.js', 'assets/styles.css'];
  const banned = [
    /gtag\s*\(/, /googletagmanager/i, /google-analytics/i, /plausible/i, /umami/i,
    /matomo/i, /mixpanel/i, /hotjar/i, /fbevents/i, /clarity\.ms/i, /sessionstack/i,
    /\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /navigator\.sendBeacon/,
    /document\.cookie/, /localStorage/, /sessionStorage/, /indexedDB/,
  ];
  for (const rel of files) {
    const text = read(rel);
    for (const re of banned) {
      assert.equal(re.test(text), false, `${rel}에 금지 패턴 ${re} 발견`);
    }
    // 외부 스크립트·스타일·폰트 로드 금지 (canonical/alternate 같은 메타 링크는 제외)
    for (const tag of text.match(/<(?:script|link)\b[^>]*>/g) || []) {
      if (/rel="(?:canonical|alternate)"/.test(tag)) continue;
      assert.equal(/https?:\/\//.test(tag), false, `${rel}에 외부 리소스 로드: ${tag.slice(0, 120)}`);
    }
  }
});

/* ───────────── 단독 페이지 동작 가드 ───────────── */

test('app.js는 EV 패널만 있는 단독 페이지에서 DSR을 건너뛴다', () => {
  const js = read('assets/app.js');
  assert.match(js, /const hasDsr = Boolean\(panels\.dsr\);/);
  assert.match(js, /const hasEv = Boolean\(panels\.ev\);/);
  assert.match(js, /const standaloneEv = !hasDsr && hasEv;/);
  assert.match(js, /if \(hasDsr\) renderDSR\(\);/);
  assert.match(js, /if \(hasEv\) renderEV\(\);/);
  assert.match(js, /if \(!hasDsr\) return 'ev';/);
  assert.match(js, /if \(!standaloneEv\) p\.set\('tab', currentTab\);/);
  // DSR·EV 이벤트 연결이 각각 hasDsr / hasEv 블록 안에 있는지
  assert.match(js, /if \(hasDsr\) \{\s*\n\s*\$\('dsr-form'\)/);
  assert.match(js, /if \(hasEv\) \{\s*\n\s*\$\('ev-form'\)/);
});

test('메인 페이지 title·canonical은 그대로 유지된다', () => {
  const html = read('index.html');
  assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], HOME);
  assert.equal(metaContent(html, 'property', 'og:url'), HOME);
  assert.match(html.match(/<title>([^<]+)<\/title>/)[1], /무료 계산기/);
});
