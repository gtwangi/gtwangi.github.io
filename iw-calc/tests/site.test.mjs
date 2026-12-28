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
  assert.equal(metaContent(html, 'property', 'og:image'), `${HOME}assets/og-v2.png`);
  assert.equal(metaContent(html, 'name', 'twitter:card'), 'summary_large_image');
  assert.match(html, /<html lang="ko">/);
});

test('/ev/ 단독 페이지: 자산은 상대경로로 재사용하고 파일이 실제로 있다', () => {
  const html = read('ev/index.html');
  assert.match(html, /<link rel="stylesheet" href="\.\.\/assets\/styles\.css">/);
  assert.match(html, /<script type="module" src="\.\.\/assets\/app\.js"><\/script>/);
  assert.match(html, /<link rel="icon" href="\.\.\/assets\/favicon\.svg" type="image\/svg\+xml">/);
  for (const rel of ['ev/index.html', 'assets/styles.css', 'assets/app.js', 'assets/calc.js', 'assets/favicon.svg', 'assets/og-v2.png']) {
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

test('OG 이미지: 1200×630 PNG이고 메타 크기·URL과 일치한다 (메인·/ev/)', () => {
  const home = read('index.html');
  assert.equal(metaContent(home, 'property', 'og:image'), `${HOME}assets/og-v2.png`);
  assert.equal(metaContent(home, 'name', 'twitter:image'), `${HOME}assets/og-v2.png`);
  assert.equal(metaContent(home, 'property', 'og:image:width'), '1200');
  assert.equal(metaContent(home, 'property', 'og:image:height'), '630');
  const ev = read('ev/index.html');
  assert.equal(metaContent(ev, 'property', 'og:image'), `${HOME}assets/og-v2.png`);
  assert.equal(metaContent(ev, 'name', 'twitter:image'), `${HOME}assets/og-v2.png`);

  const img = readFileSync(path.join(ROOT, 'assets/og-v2.png'));
  assert.equal(img.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG 시그니처');
  assert.equal(img.readUInt32BE(16), 1200, 'PNG 너비');
  assert.equal(img.readUInt32BE(20), 630, 'PNG 높이');
});

test('메인 페이지 title·canonical은 그대로 유지된다', () => {
  const html = read('index.html');
  assert.equal(html.match(/<link rel="canonical" href="([^"]+)">/)?.[1], HOME);
  assert.equal(metaContent(html, 'property', 'og:url'), HOME);
  assert.match(html.match(/<title>([^<]+)<\/title>/)[1], /무료 계산기/);
});

/* ───────────── 주담대 금리 인상 계산기 (?tab=rate) ───────────── */

function ratePanel(html) {
  const start = html.indexOf('id="panel-rate"');
  const end = html.indexOf('<!-- ══════════════ 자동차');
  assert.ok(start > 0 && end > start, 'panel-rate 영역을 찾을 수 있어야 합니다');
  return html.slice(start, end);
}

test('메인 페이지: 탭 3개(dsr·rate·ev)가 순서대로 있고 각 패널과 연결된다', () => {
  const html = read('index.html');
  const buttons = [...html.matchAll(/<button\b[^>]*role="tab"[^>]*>/g)].map((m) => m[0]);
  assert.equal(buttons.length, 3);
  const info = buttons.map((tag) => ({
    id: tag.match(/\bid="([^"]+)"/)?.[1],
    tab: tag.match(/\bdata-tab="([^"]+)"/)?.[1],
    controls: tag.match(/\baria-controls="([^"]+)"/)?.[1],
  }));
  assert.deepEqual(info.map((x) => x.tab), ['dsr', 'rate', 'ev']);
  for (const x of info) {
    assert.equal(x.id, `tab-${x.tab}`);
    assert.equal(x.controls, `panel-${x.tab}`);
    assert.ok(html.includes(`id="${x.controls}"`), `#${x.controls} 패널이 있어야 합니다`);
  }
  assert.match(html, /id="tab-rate"[^>]*data-tab="rate"/);
  assert.match(html, /<section id="panel-rate"[^>]*\bhidden\b/);
});

test('주담대 금리 인상 탭: 기본값 4.17→4.70·5억·30년과 잔액 칩 3억·4억·5억·7억', () => {
  const html = read('index.html');
  const rate = ratePanel(html);

  const requiredIds = [
    'panel-rate', 'rate-form', 'rate-balance', 'rate-old', 'rate-new', 'rate-years',
    'rate-reset', 'rate-result', 'rate-empty', 'rate-result-body', 'rate-big', 'rate-sub',
    'rate-delta-chip', 'rate-old-interest', 'rate-new-interest', 'rate-annual-extra',
    'rate-annuity-old', 'rate-annuity-new', 'rate-annuity-diff',
    'rate-equal-old', 'rate-equal-new', 'rate-equal-diff',
    'rate-copy-result', 'rate-copy-link', 'rate-warn', 'rate-msg',
  ];
  for (const id of requiredIds) {
    assert.ok(html.includes(`id="${id}"`), `#${id}가 있어야 합니다`);
  }

  assert.match(rate, /<input id="rate-balance"[^>]*value="50000"/);
  assert.match(rate, /<input id="rate-old"[^>]*value="4\.17"/);
  assert.match(rate, /<input id="rate-new"[^>]*value="4\.70"/);
  assert.match(rate, /<input id="rate-years"[^>]*value="30"/);

  const chips = [...rate.matchAll(/<button\b[^>]*class="chip balance-chip[^"]*"[^>]*data-balance="(\d+)"[^>]*>([^<]+)<\/button>/g)]
    .map((m) => [m[1], m[2]]);
  assert.deepEqual(chips, [['30000', '3억'], ['40000', '4억'], ['50000', '5억'], ['70000', '7억']]);
  // 기본 잔액 5억 칩이 활성 상태
  assert.match(rate, /class="chip balance-chip is-active" data-balance="50000" aria-pressed="true">5억</);
  assert.match(rate, /<h2>주담대 금리 인상 계산기<\/h2>/);
});

test('주담대 금리 인상 탭: 고지 문구와 FAQ·기준 안내가 있다', () => {
  const html = read('index.html');
  const rate = ratePanel(html);
  assert.ok(rate.includes('단순 시뮬레이션이며 실제 이자는 월별 일수·우대금리·잔액 감소에 따라 달라집니다.'));
  assert.ok(rate.includes('원리금균등'));
  assert.ok(rate.includes('원금균등'));
  assert.equal((rate.match(/<details class="faq-item">/g) || []).length, 4);
  assert.ok(rate.includes('rate-faq-title'));
  assert.ok(rate.includes('rate-src-title'));
});

test('메인 페이지 JSON-LD: 주담대 금리 인상 기능이 들어가고 FAQ가 화면과 문구까지 일치한다', () => {
  const html = read('index.html');
  const ld = jsonLd(html);
  const graph = ld['@graph'];
  const app = graph.find((n) => n['@type'] === 'WebApplication');
  assert.ok(app.featureList.some((f) => f.includes('주담대 금리 인상')));
  assert.match(metaContent(html, 'name', 'description') ?? '', /주담대/);
  assert.match(metaContent(html, 'property', 'og:title') ?? '', /주담대 금리 인상/);
  assert.match(html.match(/<title>([^<]+)<\/title>/)[1], /주담대 금리 인상/);

  const faq = graph.find((n) => n['@type'] === 'FAQPage');
  const pairs = faqPairs(html);
  assert.equal(pairs.length, 12);
  assert.equal(faq.mainEntity.length, pairs.length);
  for (let i = 0; i < pairs.length; i++) {
    assert.equal(faq.mainEntity[i].name, pairs[i].q, `FAQ ${i + 1} 질문 불일치`);
    assert.equal(faq.mainEntity[i].acceptedAnswer.text, pairs[i].a, `FAQ ${i + 1} 답변 불일치`);
  }
});

test('app.js: rate 탭·URL 파라미터·렌더링을 처리한다', () => {
  const js = read('assets/app.js');
  assert.match(js, /rate: \$\('panel-rate'\)/);
  assert.match(js, /const hasRate = Boolean\(panels\.rate\);/);
  assert.match(js, /function calcRateHike|calcRateHike,/);
  assert.match(js, /if \(hasRate\) \{\s*\n\s*\$\('rate-form'\)/);
  assert.match(js, /if \(hasRate\) renderRate\(\);/);
  assert.match(js, /p\.set\('bal', trimNum\(input\.balance\)\);/);
  assert.match(js, /p\.set\('old', trimNum\(input\.oldRate\)\);/);
  assert.match(js, /p\.set\('new', trimNum\(input\.newRate\)\);/);
  assert.match(js, /p\.set\('term', trimNum\(input\.years\)\);/);
  assert.match(js, /setVal\('rate-balance', 'bal', 0, RATE_LIMITS\.balanceMax\);/);
  assert.match(js, /setVal\('rate-old', 'old', 0, RATE_LIMITS\.rateMax\);/);
  assert.match(js, /setVal\('rate-new', 'new', 0, RATE_LIMITS\.rateMax\);/);
  assert.match(js, /setVal\('rate-years', 'term', RATE_LIMITS\.yearsMin, RATE_LIMITS\.yearsMax\);/);
  assert.match(js, /if \(tab === 'ev' \|\| tab === 'rate' \|\| tab === 'dsr'\) return resolveTab\(tab\);/);
  assert.match(js, /if \(panels\[tab\]\) return tab;/);
});

test('llms.txt·README가 주담대 금리 인상 계산기를 안내한다', () => {
  const llms = read('llms.txt');
  assert.ok(llms.includes('tab=rate'));
  assert.ok(llms.includes('주담대 금리 인상'));
  const readme = read('README.md');
  assert.ok(readme.includes('주담대 금리 인상'));
  assert.ok(readme.includes('tab=rate'));
});

test('히어로 정리: 방어적 문구 중복을 걷어내고 기준일·간결한 설명·푸터 한 줄만 남긴다', () => {
  for (const rel of ['index.html', 'ev/index.html']) {
    const html = read(rel);
    const body = html.slice(html.indexOf('<body>'));
    assert.equal(/class="header-badge"/.test(body), false, `${rel}: 우상단 배지 제거`);
    assert.equal(/class="trust-chips"/.test(body), false, `${rel}: 특징 뱃지 4개 제거`);
    assert.equal(body.includes('100% 브라우저 계산'), false, `${rel}: 100% 브라우저 계산 문구 제거`);
    for (const phrase of ['100% 무료', '광고·추적 0', '설치·회원가입 없음', '개인정보 0']) {
      assert.equal(body.includes(phrase), false, `${rel}: "${phrase}" 문구가 본문에 남아 있음`);
    }
    assert.ok(body.includes('2026-12-27 기준'), `${rel}: 기준일 2026-12-27`);
    assert.ok(body.includes('입력값은 이 브라우저에서만 처리되며 서버로 전송·저장되지 않습니다.'), `${rel}: 푸터 안내 한 줄`);
    assert.equal((body.match(/전송·저장/g) || []).length, 1, `${rel}: 전송·저장 안내는 푸터 한 곳만`);
  }
  const body = read('index.html');
  assert.ok(body.includes('<p class="lead">대출·금리·전기차 비용을 입력 몇 번으로 바로 비교해 보세요.</p>'));
  const evBody = read('ev/index.html');
  assert.ok(evBody.includes('href="../?tab=rate"'), '/ev/ 페이지의 다른 계산기 링크에 주담대 금리 인상 추가');
});
