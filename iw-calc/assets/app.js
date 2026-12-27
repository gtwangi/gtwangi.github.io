/**
 * iw-calc — UI 연결 스크립트
 * 입력 → 계산(assets/calc.js) → 결과 표시 → URL 파라미터 동기화 / 복사
 * 모든 처리는 브라우저 로컬에서만 이뤄지며 외부로 아무것도 전송하지 않습니다.
 */
import {
  DSR_DEFAULTS,
  DSR_LIMITS,
  EV_DEFAULTS,
  EV_LIMITS,
  EV_CHARGE_PRESETS,
  RATE_DEFAULTS,
  RATE_LIMITS,
  calcStressDSR,
  calcEV,
  calcRateHike,
  getLoanType,
  getRegion,
  getTypeRatio,
  formatInt,
  formatManwon,
  formatWon,
  formatEokMan,
  formatCompactWon,
  formatNumber,
  formatSignedWon,
  formatSignedPp,
  trimNum,
} from './calc.js';

const $ = (id) => document.getElementById(id);
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

let currentTab = 'dsr';

/* ─────────────────────────── 유틸 ─────────────────────────── */

function readNumber(id) {
  const el = $(id);
  if (!el) return NaN;
  const raw = String(el.value).replace(/,/g, '').trim();
  if (raw === '') return NaN;
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

function readFinite(id, fallback = 0) {
  const v = readNumber(id);
  return Number.isFinite(v) ? v : fallback;
}

function renderWarns(container, messages) {
  container.textContent = '';
  if (!messages.length) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const message of messages) {
    const line = document.createElement('div');
    line.className = 'warn-line';
    line.textContent = message;
    container.appendChild(line);
  }
}

const msgTimers = new Map();
function flash(id, text) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  clearTimeout(msgTimers.get(id));
  msgTimers.set(id, setTimeout(() => { el.textContent = ''; }, 2600));
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (err) {
    /* 아래 fallback으로 시도 */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (err) {
    return false;
  }
}

/* ─────────────────────────── 탭 · URL ─────────────────────────── */

const tabButtons = $$('.tab[role="tab"]');
const panels = { dsr: $('panel-dsr'), rate: $('panel-rate'), ev: $('panel-ev') };
const hasDsr = Boolean(panels.dsr);
const hasRate = Boolean(panels.rate);
const hasEv = Boolean(panels.ev);
// 단독 /ev/ 페이지: EV 패널만 있는 페이지에서는 탭 파라미터 없이 EV만 동작합니다.
const standaloneEv = !hasDsr && hasEv;

function resolveTab(tab) {
  if (panels[tab]) return tab;
  if (hasDsr) return 'dsr';
  if (hasRate) return 'rate';
  if (hasEv) return 'ev';
  return 'dsr';
}

function buildParams() {
  const p = new URLSearchParams();
  if (!standaloneEv) p.set('tab', currentTab);
  if (currentTab === 'dsr') {
    const input = readDSRInput();
    p.set('income', trimNum(input.income));
    p.set('existing', trimNum(input.existingAnnual));
    p.set('region', input.region);
    p.set('type', input.loanType);
    p.set('rate', trimNum(input.baseRate));
    p.set('years', trimNum(input.years));
    p.set('dsr', trimNum(input.dsrLimit));
    p.set('stress', trimNum(input.stressRate));
  } else if (currentTab === 'rate') {
    const input = readRateInput();
    p.set('bal', trimNum(input.balance));
    p.set('old', trimNum(input.oldRate));
    p.set('new', trimNum(input.newRate));
    p.set('term', trimNum(input.years));
  } else {
    const input = readEVInput();
    p.set('km', trimNum(input.monthlyKm));
    p.set('eff', trimNum(input.evEfficiency));
    p.set('price', trimNum(input.chargePrice));
    p.set('ice', trimNum(input.iceEfficiency));
    p.set('fuel', trimNum(input.fuelPrice));
  }
  return p;
}

function currentShareUrl() {
  try {
    const url = new URL(window.location.href);
    url.search = buildParams().toString();
    url.hash = '';
    return url.href;
  } catch (err) {
    return window.location.href;
  }
}

function writeUrl() {
  try {
    const url = new URL(window.location.href);
    url.search = buildParams().toString();
    window.history.replaceState(null, '', url.href);
  } catch (err) {
    /* file:// 등 replaceState가 막힌 환경에서는 무시 */
  }
}

function setTab(tab, { updateUrl = true, focus = false } = {}) {
  const next = resolveTab(tab);
  currentTab = next;
  for (const btn of tabButtons) {
    const active = btn.dataset.tab === next;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
    if (active && focus) btn.focus();
  }
  for (const [key, panel] of Object.entries(panels)) {
    if (panel) panel.hidden = key !== next;
  }
  if (updateUrl) writeUrl();
}

for (const btn of tabButtons) {
  btn.addEventListener('click', () => setTab(btn.dataset.tab));
  btn.addEventListener('keydown', (event) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End'];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const idx = tabButtons.indexOf(btn);
    let nextIdx = idx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = tabButtons.length - 1;
    setTab(tabButtons[nextIdx].dataset.tab, { focus: true });
  });
}

/* ─────────────────────────── 스트레스 DSR ─────────────────────────── */

function readDSRInput() {
  const checked = document.querySelector('input[name="dsr-region"]:checked');
  const region = checked && checked.value === 'local' ? 'local' : 'metro';
  return {
    income: readFinite('dsr-income', 0),
    existingAnnual: Math.max(0, readFinite('dsr-existing', 0)),
    region,
    loanType: getLoanType($('dsr-type').value).id,
    baseRate: Math.max(0, readFinite('dsr-rate', 0)),
    years: readFinite('dsr-years', 0),
    dsrLimit: Math.max(0, readFinite('dsr-limit', 0)),
    stressRate: Math.max(0, readFinite('dsr-stress', 0)),
  };
}

function isValidDSRInput(input) {
  return input.income > 0 && input.income <= DSR_LIMITS.incomeMax
    && input.years >= DSR_LIMITS.yearsMin && input.years <= DSR_LIMITS.yearsMax
    && input.dsrLimit >= DSR_LIMITS.dsrLimitMin && input.dsrLimit <= DSR_LIMITS.dsrLimitMax
    && input.baseRate <= DSR_LIMITS.baseRateMax
    && input.stressRate <= DSR_LIMITS.stressRateMax;
}

const DSR_BD_IDS = [
  'dsr-bd-stress', 'dsr-bd-base-ratio', 'dsr-bd-type-ratio', 'dsr-bd-rate',
  'dsr-bd-annual', 'dsr-bd-monthly', 'dsr-bd-nostress', 'dsr-bd-diff',
];

function updateDSRHints(input) {
  const ratio = getTypeRatio(input.loanType, input.region);
  const stage = input.region === 'local' ? 2 : 3;
  $('dsr-type-hint').textContent = ratio === 0
    ? `적용비율 0% · 스트레스 금리 미적용 (${stage}단계 기준)`
    : `적용비율 ${Math.round(ratio * 100)}% · ${stage}단계 기준`;
  $('dsr-region-note').textContent = input.region === 'local'
    ? '지방(규제지역 외) 주담대는 산출 스트레스 금리의 50%와 2단계 비율을 적용하며, 2027년 6월 30일까지 연장됩니다.'
    : '수도권·규제지역 주담대(오피스텔 포함)는 스트레스 금리 하한 3.0% 이상, 3단계 100%가 적용됩니다.';
}

function renderDSR() {
  const input = readDSRInput();
  updateDSRHints(input);

  const valid = isValidDSRInput(input);
  $('dsr-empty').hidden = valid;
  $('dsr-result-body').hidden = !valid;
  if (!valid) {
    for (const id of DSR_BD_IDS) $(id).textContent = '—';
    return;
  }

  const r = calcStressDSR(input);

  // 표시 일관성: 만 원 단위로 반올림한 값으로 한도·차이·차이율을 다시 맞춥니다.
  const limitStressR = Math.round(r.limitStress);
  const limitNoStressR = Math.round(r.limitNoStress);
  const diffR = Math.max(0, limitNoStressR - limitStressR);
  const diffPctR = limitNoStressR > 0 ? (diffR / limitNoStressR) * 100 : 0;

  $('dsr-limit-big').textContent = formatEokMan(limitStressR);
  $('dsr-limit-sub').textContent = `${formatInt(limitStressR)}만 원 · 원리금균등 · 만기 ${formatNumber(input.years)}년`;

  const chip = $('dsr-diff-chip');
  if (diffR <= 0) {
    chip.classList.add('is-zero');
    chip.textContent = '스트레스 DSR 미적용 시와 추정 한도가 같습니다';
  } else {
    chip.classList.remove('is-zero');
    chip.textContent = `미적용 대비 −${formatEokMan(diffR)} (−${diffPctR.toFixed(1)}%)`;
  }

  $('dsr-rate-final').textContent = `${r.appliedRate.toFixed(2)}%`;
  $('dsr-rate-stress').textContent = `${r.stressAdd.toFixed(2)}%p`;
  $('dsr-capacity').textContent = `${formatInt(r.annualCapacity)}만 원`;

  const maxLimit = Math.max(limitStressR, limitNoStressR);
  $('dsr-bar-applied').style.width = `${maxLimit > 0 ? (limitStressR / maxLimit) * 100 : 0}%`;
  $('dsr-bar-nostress').style.width = `${maxLimit > 0 ? (limitNoStressR / maxLimit) * 100 : 0}%`;
  $('dsr-bar-applied-val').textContent = formatEokMan(limitStressR);
  $('dsr-bar-nostress-val').textContent = formatEokMan(limitNoStressR);

  $('dsr-bd-stress').textContent = `${formatNumber(input.stressRate, 2)}% × ${Math.round(r.baseRatioPct)}% × ${Math.round(r.typeRatioPct)}% = ${r.stressAdd.toFixed(2)}%p`;
  $('dsr-bd-base-ratio').textContent = `${Math.round(r.baseRatioPct)}% (${r.regionLabel} · ${r.stage}단계)`;
  $('dsr-bd-type-ratio').textContent = `${Math.round(r.typeRatioPct)}% (${r.loanTypeLabel})`;
  $('dsr-bd-rate').textContent = `${input.baseRate.toFixed(2)}% + ${r.stressAdd.toFixed(2)}%p = ${r.appliedRate.toFixed(2)}%`;
  $('dsr-bd-annual').textContent = `${formatInt(input.income)}만 원 × ${formatNumber(input.dsrLimit, 2)}% − ${formatInt(input.existingAnnual)}만 원 = ${formatInt(r.annualCapacity)}만 원`;
  $('dsr-bd-monthly').textContent = `월 ${formatInt(r.monthlyCapacity)}만 원`;
  $('dsr-bd-nostress').textContent = `${formatEokMan(limitNoStressR)} (${formatInt(limitNoStressR)}만 원)`;
  $('dsr-bd-diff').textContent = diffR <= 0 ? '차이 없음' : `−${formatEokMan(diffR)} (−${diffPctR.toFixed(2)}%)`;

  const warns = [];
  if (r.capacityExhausted) {
    warns.push('연소득 × DSR 한도를 기존 연간 원리금 상환액이 모두 차지해 추가 대출 여력이 0원입니다. 기존 상환액을 확인해 주세요.');
  }
  if (r.stressAdd === 0) {
    warns.push(r.typeRatio === 0
      ? '선택한 금리유형(21년 이상)은 스트레스 금리를 적용하지 않아, 스트레스 DSR 적용 전후 추정 한도가 같습니다.'
      : '스트레스 금리를 0%로 입력해 스트레스 DSR 적용 전후 추정 한도가 같습니다.');
  }
  renderWarns($('dsr-warn'), warns);
}

function buildDSRSummary(input, r) {
  const limitStressR = Math.round(r.limitStress);
  const limitNoStressR = Math.round(r.limitNoStress);
  const diffR = Math.max(0, limitNoStressR - limitStressR);
  const diffPctR = limitNoStressR > 0 ? (diffR / limitNoStressR) * 100 : 0;
  return [
    '[2027 상반기 스트레스 DSR 예비 계산] 참고용 · 스트레스 금리 미확정',
    `조건: ${r.regionLabel} · ${r.loanTypeLabel} · 기본금리 ${input.baseRate.toFixed(2)}% · 만기 ${formatNumber(input.years)}년 · DSR 한도 ${formatNumber(input.dsrLimit, 2)}%`,
    `적용 스트레스 가산금리: ${formatNumber(input.stressRate, 2)}% × ${Math.round(r.baseRatioPct)}% × ${Math.round(r.typeRatioPct)}% = ${r.stressAdd.toFixed(2)}%p`,
    `최종 적용금리: ${r.appliedRate.toFixed(2)}%`,
    `연간 상환 여력: ${formatManwon(r.annualCapacity)} (월 ${formatManwon(r.monthlyCapacity)})`,
    `추정 최대 대출한도: ${formatEokMan(limitStressR)} (${formatInt(limitStressR)}만 원)`,
    `스트레스 미적용 시: ${formatEokMan(limitNoStressR)} (${formatInt(limitNoStressR)}만 원)`,
    diffR > 0
      ? `한도 차이: −${formatEokMan(diffR)} (−${diffPctR.toFixed(1)}%)`
      : '한도 차이: 없음 (적용 전후 동일)',
    '출처: 금융위원회 공고 제2026-848호(2026-12-18) · 금융위원회 보도자료(2026-12-10)',
    `계산 링크: ${currentShareUrl()}`,
  ].join('\n');
}

function resetDSR() {
  $('dsr-income').value = DSR_DEFAULTS.income;
  $('dsr-existing').value = DSR_DEFAULTS.existingAnnual;
  $('dsr-region-metro').checked = true;
  $('dsr-region-local').checked = false;
  $('dsr-type').value = DSR_DEFAULTS.loanType;
  $('dsr-rate').value = DSR_DEFAULTS.baseRate;
  $('dsr-years').value = DSR_DEFAULTS.years;
  $('dsr-limit').value = DSR_DEFAULTS.dsrLimit;
  $('dsr-stress').value = DSR_DEFAULTS.stressRate;
  renderDSR();
  writeUrl();
}

// 단독 /ev/ 페이지에는 DSR 패널이 없으므로 DSR 이벤트는 DSR 패널이 있을 때만 연결합니다.
if (hasDsr) {
  $('dsr-form').addEventListener('submit', (event) => event.preventDefault());
  $('dsr-form').addEventListener('input', () => { renderDSR(); writeUrl(); });
  $('dsr-form').addEventListener('change', () => { renderDSR(); writeUrl(); });
  $('dsr-reset').addEventListener('click', resetDSR);

  // 지역을 바꾸면 스트레스 금리를 해당 지역 기본 하한값으로 다시 채웁니다.
  for (const radio of $$('input[name="dsr-region"]')) {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      $('dsr-stress').value = trimNum(getRegion(radio.value).defaultStressRate);
    });
  }

  $('dsr-copy-result').addEventListener('click', async () => {
    const input = readDSRInput();
    if (!isValidDSRInput(input)) {
      flash('dsr-msg', '입력값을 확인해 주세요');
      return;
    }
    const ok = await copyText(buildDSRSummary(input, calcStressDSR(input)));
    flash('dsr-msg', ok ? '결과를 복사했습니다' : '복사에 실패했습니다');
  });

  $('dsr-copy-link').addEventListener('click', async () => {
    const ok = await copyText(currentShareUrl());
    flash('dsr-msg', ok ? '링크를 복사했습니다' : '링크 복사에 실패했습니다');
  });
}

/* ─────────────────────────── EV 충전비 ─────────────────────────── */

function readEVInput() {
  return {
    monthlyKm: Math.max(0, readFinite('ev-km', 0)),
    evEfficiency: Math.max(0, readFinite('ev-eff', 0)),
    chargePrice: Math.max(0, readFinite('ev-price', 0)),
    iceEfficiency: Math.max(0, readFinite('ev-ice-eff', 0)),
    fuelPrice: Math.max(0, readFinite('ev-fuel', 0)),
  };
}

function isValidEVInput(input) {
  return input.monthlyKm > 0 && input.monthlyKm <= EV_LIMITS.monthlyKmMax
    && input.evEfficiency > 0 && input.evEfficiency <= EV_LIMITS.evEfficiencyMax
    && input.iceEfficiency > 0 && input.iceEfficiency <= EV_LIMITS.iceEfficiencyMax
    && input.chargePrice <= EV_LIMITS.chargePriceMax
    && input.fuelPrice <= EV_LIMITS.fuelPriceMax;
}

const EV_BD_IDS = [
  'ev-bd-kwh', 'ev-bd-monthly-ev', 'ev-bd-liters', 'ev-bd-monthly-ice',
  'ev-bd-per100-ev', 'ev-bd-per100-ice', 'ev-bd-saving', 'ev-bd-annual',
];

function syncPresets(price) {
  for (const btn of $$('.preset')) {
    const active = Number(btn.dataset.price) === Number(price);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function renderEV() {
  const input = readEVInput();
  syncPresets(input.chargePrice);

  const valid = isValidEVInput(input);
  $('ev-empty').hidden = valid;
  $('ev-result-body').hidden = !valid;
  if (!valid) {
    for (const id of EV_BD_IDS) $(id).textContent = '—';
    return;
  }

  const r = calcEV(input);
  const positive = r.monthlySaving >= 0;

  $('ev-saving-label').textContent = positive ? '예상 월 절약 금액' : '예상 월 추가 비용';
  const big = $('ev-saving-big');
  big.textContent = `월 ${formatWon(Math.abs(r.monthlySaving))}`;
  big.classList.toggle('is-negative', !positive);

  if (r.monthlySaving > 0) {
    $('ev-saving-sub').textContent = `연 ${formatWon(r.annualSaving)} 절약 · 유류비 대비 ${r.savingRate.toFixed(1)}% 절약`;
  } else if (r.monthlySaving < 0) {
    $('ev-saving-sub').textContent = `전기차 충전비가 내연기관 유류비보다 월 ${formatWon(-r.monthlySaving)} 더 비쌉니다`;
  } else {
    $('ev-saving-sub').textContent = '두 비용이 같습니다';
  }

  $('ev-per100-ev').textContent = formatWon(r.evPer100);
  $('ev-per100-ice').textContent = formatWon(r.icePer100);
  $('ev-annual-saving').textContent = formatCompactWon(r.annualSaving);
  $('ev-annual-k').textContent = positive ? '연간 절약' : '연간 추가';

  const maxCost = Math.max(r.monthlyEvCost, r.monthlyIceCost);
  $('ev-bar-ev').style.width = `${maxCost > 0 ? (r.monthlyEvCost / maxCost) * 100 : 0}%`;
  $('ev-bar-ice').style.width = `${maxCost > 0 ? (r.monthlyIceCost / maxCost) * 100 : 0}%`;
  $('ev-val-ev').textContent = formatWon(r.monthlyEvCost);
  $('ev-val-ice').textContent = formatWon(r.monthlyIceCost);
  $('ev-note-ev').textContent = `${formatNumber(r.evKwh, 1)} kWh`;
  $('ev-note-ice').textContent = `${formatNumber(r.iceLiters, 1)} L`;

  $('ev-bd-kwh').textContent = `${formatInt(input.monthlyKm)}km ÷ ${formatNumber(input.evEfficiency, 2)}km/kWh = ${formatNumber(r.evKwh, 1)} kWh`;
  $('ev-bd-monthly-ev').textContent = `${formatNumber(r.evKwh, 1)} kWh × ${formatInt(input.chargePrice)}원 = ${formatWon(r.monthlyEvCost)}`;
  $('ev-bd-liters').textContent = `${formatInt(input.monthlyKm)}km ÷ ${formatNumber(input.iceEfficiency, 2)}km/L = ${formatNumber(r.iceLiters, 1)} L`;
  $('ev-bd-monthly-ice').textContent = `${formatNumber(r.iceLiters, 1)} L × ${formatInt(input.fuelPrice)}원 = ${formatWon(r.monthlyIceCost)}`;
  $('ev-bd-per100-ev').textContent = `${formatNumber(100 / input.evEfficiency, 1)} kWh × ${formatInt(input.chargePrice)}원 = ${formatWon(r.evPer100)}`;
  $('ev-bd-per100-ice').textContent = `${formatNumber(100 / input.iceEfficiency, 1)} L × ${formatInt(input.fuelPrice)}원 = ${formatWon(r.icePer100)}`;
  $('ev-bd-saving').textContent = formatWon(r.monthlySaving);
  $('ev-bd-annual').textContent = formatWon(r.annualSaving);

  const warns = [];
  if (r.monthlySaving < 0) {
    warns.push('입력한 조건에서는 전기차 충전비가 내연기관 유류비보다 비쌉니다. 충전 단가·전비·연비를 확인해 보세요.');
  }
  renderWarns($('ev-warn'), warns);
}

function buildEVSummary(input, r) {
  const savingLine = r.monthlySaving >= 0
    ? `월 절약: ${formatWon(r.monthlySaving)} · 연 절약: ${formatWon(r.annualSaving)}`
    : `월 추가 비용: ${formatWon(-r.monthlySaving)} · 연 추가 비용: ${formatWon(-r.annualSaving)}`;
  return [
    '[전기차 충전비 vs 내연기관 유류비 비교] 단가는 예시 기본값',
    `조건: 월 ${formatInt(input.monthlyKm)}km · 전비 ${formatNumber(input.evEfficiency, 2)}km/kWh · 충전 ${formatInt(input.chargePrice)}원/kWh · 연비 ${formatNumber(input.iceEfficiency, 2)}km/L · 휘발유 ${formatInt(input.fuelPrice)}원/L`,
    `월 충전비: ${formatWon(r.monthlyEvCost)} (${formatNumber(r.evKwh, 1)}kWh)`,
    `월 유류비: ${formatWon(r.monthlyIceCost)} (${formatNumber(r.iceLiters, 1)}L)`,
    savingLine,
    `100km당: 전기차 ${formatWon(r.evPer100)} vs 내연기관 ${formatWon(r.icePer100)}`,
    `계산 링크: ${currentShareUrl()}`,
  ].join('\n');
}

function resetEV() {
  $('ev-km').value = EV_DEFAULTS.monthlyKm;
  $('ev-eff').value = EV_DEFAULTS.evEfficiency;
  $('ev-price').value = EV_DEFAULTS.chargePrice;
  $('ev-ice-eff').value = EV_DEFAULTS.iceEfficiency;
  $('ev-fuel').value = EV_DEFAULTS.fuelPrice;
  renderEV();
  writeUrl();
}

if (hasEv) {
  $('ev-form').addEventListener('submit', (event) => event.preventDefault());
  $('ev-form').addEventListener('input', () => { renderEV(); writeUrl(); });
  $('ev-form').addEventListener('change', () => { renderEV(); writeUrl(); });
  $('ev-reset').addEventListener('click', resetEV);

  for (const btn of $$('.preset')) {
    btn.addEventListener('click', () => {
      $('ev-price').value = btn.dataset.price;
      renderEV();
      writeUrl();
    });
  }

  $('ev-copy-result').addEventListener('click', async () => {
    const input = readEVInput();
    if (!isValidEVInput(input)) {
      flash('ev-msg', '입력값을 확인해 주세요');
      return;
    }
    const ok = await copyText(buildEVSummary(input, calcEV(input)));
    flash('ev-msg', ok ? '결과를 복사했습니다' : '복사에 실패했습니다');
  });

  $('ev-copy-link').addEventListener('click', async () => {
    const ok = await copyText(currentShareUrl());
    flash('ev-msg', ok ? '링크를 복사했습니다' : '링크 복사에 실패했습니다');
  });
}

/* ─────────────────────────── 주담대 금리 인상 ─────────────────────────── */

function readRateInput() {
  return {
    balance: Math.max(0, readFinite('rate-balance', 0)), // 만 원
    oldRate: Math.max(0, readFinite('rate-old', 0)),
    newRate: Math.max(0, readFinite('rate-new', 0)),
    years: readFinite('rate-years', 0),
  };
}

function isValidRateInput(input) {
  return input.balance > 0 && input.balance <= RATE_LIMITS.balanceMax
    && input.oldRate <= RATE_LIMITS.rateMax
    && input.newRate <= RATE_LIMITS.rateMax
    && input.years >= RATE_LIMITS.yearsMin && input.years <= RATE_LIMITS.yearsMax;
}

const RATE_BD_IDS = [
  'rate-bd-delta', 'rate-bd-old-monthly', 'rate-bd-new-monthly', 'rate-bd-monthly-extra',
  'rate-bd-annual-extra', 'rate-bd-annuity', 'rate-bd-equal', 'rate-bd-term',
];

/** +265만 원 / −265만 원 / 0원 */
function signedCompactWon(v) {
  const n = Math.round(Number(v) || 0);
  if (n === 0) return '0원';
  return `${n > 0 ? '+' : '−'}${formatCompactWon(Math.abs(n))}`;
}

function syncBalanceChips(balance) {
  for (const btn of $$('.balance-chip')) {
    const active = Number(btn.dataset.balance) === Number(balance);
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function setDeltaRow(rowId, diff) {
  const row = $(rowId);
  row.classList.toggle('is-down', diff < 0);
  row.classList.toggle('is-zero', Math.round(diff) === 0);
}

function renderRate() {
  const input = readRateInput();
  syncBalanceChips(input.balance);

  const valid = isValidRateInput(input);
  $('rate-empty').hidden = valid;
  $('rate-result-body').hidden = !valid;
  if (!valid) {
    for (const id of RATE_BD_IDS) $(id).textContent = '—';
    return;
  }

  const r = calcRateHike(input);
  const dir = r.direction;

  $('rate-kicker').textContent = dir === 'up'
    ? '월 이자 추가 부담 (단순 연이자 기준)'
    : dir === 'down'
      ? '월 이자 감소액 (단순 연이자 기준)'
      : '월 이자 변화 (단순 연이자 기준)';

  const big = $('rate-big');
  big.classList.toggle('is-negative', dir === 'up');
  big.classList.toggle('is-saving', dir === 'down');
  if (dir === 'same') {
    big.textContent = '변동 없음';
    $('rate-sub').textContent = '기존 금리와 변경 금리가 같아 추가 부담이 없습니다';
  } else {
    big.textContent = `월 ${formatSignedWon(r.monthlyExtra)}`;
    $('rate-sub').textContent = `연 ${formatSignedWon(r.annualExtra)} · 단순 연이자 ÷ 12 기준`;
  }

  const chip = $('rate-delta-chip');
  chip.classList.toggle('is-zero', dir === 'same');
  chip.textContent = dir === 'same'
    ? `금리 변동 없음 (${input.oldRate.toFixed(2)}%)`
    : `금리 변동 폭 ${formatSignedPp(r.deltaPctP)} (${input.oldRate.toFixed(2)}% → ${input.newRate.toFixed(2)}%)`;

  $('rate-old-interest').textContent = formatCompactWon(r.oldMonthlySimple);
  $('rate-new-interest').textContent = formatCompactWon(r.newMonthlySimple);
  $('rate-annual-k').textContent = dir === 'down' ? '연 절감액' : dir === 'up' ? '연 추가 부담' : '연 이자 변화';
  $('rate-annual-extra').textContent = signedCompactWon(r.annualExtra);

  const maxInterest = Math.max(r.oldMonthlySimple, r.newMonthlySimple);
  $('rate-bar-old').style.width = `${maxInterest > 0 ? (r.oldMonthlySimple / maxInterest) * 100 : 0}%`;
  $('rate-bar-new').style.width = `${maxInterest > 0 ? (r.newMonthlySimple / maxInterest) * 100 : 0}%`;
  $('rate-val-old').textContent = formatCompactWon(r.oldMonthlySimple);
  $('rate-val-new').textContent = formatCompactWon(r.newMonthlySimple);
  $('rate-note-old').textContent = `${input.oldRate.toFixed(2)}%`;
  $('rate-note-new').textContent = `${input.newRate.toFixed(2)}%`;

  $('rate-compare-note').textContent = `남은 만기 ${formatNumber(input.years)}년 · ${r.months}개월 기준`;
  $('rate-annuity-old').textContent = formatWon(r.annuityOld);
  $('rate-annuity-new').textContent = formatWon(r.annuityNew);
  $('rate-annuity-diff').textContent = formatSignedWon(r.annuityDiff);
  setDeltaRow('rate-annuity-delta-row', r.annuityDiff);
  $('rate-equal-old').textContent = formatWon(r.equalFirstOld);
  $('rate-equal-new').textContent = formatWon(r.equalFirstNew);
  $('rate-equal-diff').textContent = formatSignedWon(r.equalFirstDiff);
  setDeltaRow('rate-equal-delta-row', r.equalFirstDiff);

  const monthlyLabel = dir === 'down' ? '월 절감 이자' : dir === 'up' ? '월 추가 부담' : '월 이자 변화';
  const annualLabel = dir === 'down' ? '연 절감 이자' : dir === 'up' ? '연 추가 부담' : '연 이자 변화';
  $('rate-bd-monthly-k').textContent = `${monthlyLabel} (단순)`;
  $('rate-bd-annual-k').textContent = `${annualLabel} (단순)`;
  $('rate-bd-delta').textContent = `${input.newRate.toFixed(2)}% − ${input.oldRate.toFixed(2)}% = ${formatSignedPp(r.deltaPctP)}`;
  $('rate-bd-old-monthly').textContent = `${formatEokMan(r.balanceMan)} × ${input.oldRate.toFixed(2)}% ÷ 12 = ${formatWon(r.oldMonthlySimple)}`;
  $('rate-bd-new-monthly').textContent = `${formatEokMan(r.balanceMan)} × ${input.newRate.toFixed(2)}% ÷ 12 = ${formatWon(r.newMonthlySimple)}`;
  $('rate-bd-monthly-extra').textContent = formatSignedWon(r.monthlyExtra);
  $('rate-bd-annual-extra').textContent = formatSignedWon(r.annualExtra);
  $('rate-bd-annuity').textContent = `${formatWon(r.annuityOld)} → ${formatWon(r.annuityNew)} (차이 ${formatSignedWon(r.annuityDiff)})`;
  $('rate-bd-equal').textContent = `${formatWon(r.equalFirstOld)} → ${formatWon(r.equalFirstNew)} (차이 ${formatSignedWon(r.equalFirstDiff)})`;
  $('rate-bd-term').textContent = `${formatNumber(input.years)}년 (${r.months}개월)`;

  const warns = [];
  if (dir === 'same') {
    warns.push('기존 금리와 변경 금리가 같습니다. 변경 연금리를 바꿔 입력하면 부담 변화가 표시됩니다.');
  }
  renderWarns($('rate-warn'), warns);
}

function buildRateSummary(input, r) {
  return [
    '[주담대 금리 변동 시뮬레이션] 참고용 · 단순 시뮬레이션',
    `조건: 대출 잔액 ${formatEokMan(r.balanceMan)} (${formatInt(r.balanceMan)}만 원) · 기존 ${input.oldRate.toFixed(2)}% → 변경 ${input.newRate.toFixed(2)}% · 남은 만기 ${formatNumber(input.years)}년`,
    `금리 변동 폭: ${formatSignedPp(r.deltaPctP)}`,
    `단순 연이자 기준: 월 ${formatSignedWon(r.monthlyExtra)} · 연 ${formatSignedWon(r.annualExtra)}`,
    `월 이자: 기존 ${formatWon(r.oldMonthlySimple)} → 변경 ${formatWon(r.newMonthlySimple)}`,
    `원리금균등 월 상환액: ${formatWon(r.annuityOld)} → ${formatWon(r.annuityNew)} (차이 ${formatSignedWon(r.annuityDiff)})`,
    `원금균등 첫 달 상환액: ${formatWon(r.equalFirstOld)} → ${formatWon(r.equalFirstNew)} (차이 ${formatSignedWon(r.equalFirstDiff)})`,
    '단순 시뮬레이션이며 실제 이자는 월별 일수·우대금리·잔액 감소에 따라 달라집니다.',
    `계산 링크: ${currentShareUrl()}`,
  ].join('\n');
}

function resetRate() {
  $('rate-balance').value = RATE_DEFAULTS.balance;
  $('rate-old').value = RATE_DEFAULTS.oldRate.toFixed(2);
  $('rate-new').value = RATE_DEFAULTS.newRate.toFixed(2);
  $('rate-years').value = RATE_DEFAULTS.years;
  renderRate();
  writeUrl();
}

if (hasRate) {
  $('rate-form').addEventListener('submit', (event) => event.preventDefault());
  $('rate-form').addEventListener('input', () => { renderRate(); writeUrl(); });
  $('rate-form').addEventListener('change', () => { renderRate(); writeUrl(); });
  $('rate-reset').addEventListener('click', resetRate);

  for (const btn of $$('.balance-chip')) {
    btn.addEventListener('click', () => {
      $('rate-balance').value = btn.dataset.balance;
      renderRate();
      writeUrl();
    });
  }

  $('rate-copy-result').addEventListener('click', async () => {
    const input = readRateInput();
    if (!isValidRateInput(input)) {
      flash('rate-msg', '입력값을 확인해 주세요');
      return;
    }
    const ok = await copyText(buildRateSummary(input, calcRateHike(input)));
    flash('rate-msg', ok ? '결과를 복사했습니다' : '복사에 실패했습니다');
  });

  $('rate-copy-link').addEventListener('click', async () => {
    const ok = await copyText(currentShareUrl());
    flash('rate-msg', ok ? '링크를 복사했습니다' : '링크 복사에 실패했습니다');
  });
}

/* ─────────────────────────── URL 파라미터 → 입력값 ─────────────────────────── */

function applyParams() {
  const p = new URLSearchParams(window.location.search);

  const setVal = (id, key, min, max) => {
    if (!p.has(key)) return;
    const v = Number(p.get(key));
    if (!Number.isFinite(v)) return;
    $(id).value = String(Math.min(max, Math.max(min, v)));
  };

  // 부동산 · 스트레스 DSR (단독 /ev/ 페이지에는 DSR 패널이 없음)
  if (hasDsr) {
    const region = p.get('region');
    if (region === 'metro' || region === 'local') {
      $('dsr-region-metro').checked = region === 'metro';
      $('dsr-region-local').checked = region === 'local';
    }
    setVal('dsr-income', 'income', 0, DSR_LIMITS.incomeMax);
    setVal('dsr-existing', 'existing', 0, DSR_LIMITS.incomeMax);
    const type = p.get('type');
    if (type && getLoanType(type).id === type) $('dsr-type').value = type;
    setVal('dsr-rate', 'rate', 0, DSR_LIMITS.baseRateMax);
    setVal('dsr-years', 'years', DSR_LIMITS.yearsMin, DSR_LIMITS.yearsMax);
    setVal('dsr-limit', 'dsr', DSR_LIMITS.dsrLimitMin, DSR_LIMITS.dsrLimitMax);
    if (p.has('stress')) {
      setVal('dsr-stress', 'stress', 0, DSR_LIMITS.stressRateMax);
    } else if (region === 'metro' || region === 'local') {
      $('dsr-stress').value = trimNum(getRegion(region).defaultStressRate);
    }
  }

  // 주담대 금리 인상
  if (hasRate) {
    setVal('rate-balance', 'bal', 0, RATE_LIMITS.balanceMax);
    setVal('rate-old', 'old', 0, RATE_LIMITS.rateMax);
    setVal('rate-new', 'new', 0, RATE_LIMITS.rateMax);
    setVal('rate-years', 'term', RATE_LIMITS.yearsMin, RATE_LIMITS.yearsMax);
  }

  // 자동차 · EV 충전비
  if (hasEv) {
    setVal('ev-km', 'km', 0, EV_LIMITS.monthlyKmMax);
    setVal('ev-eff', 'eff', 0, EV_LIMITS.evEfficiencyMax);
    setVal('ev-price', 'price', 0, EV_LIMITS.chargePriceMax);
    setVal('ev-ice-eff', 'ice', 0, EV_LIMITS.iceEfficiencyMax);
    setVal('ev-fuel', 'fuel', 0, EV_LIMITS.fuelPriceMax);
  }

  if (!hasDsr) return 'ev';
  const tab = p.get('tab');
  if (tab === 'ev' || tab === 'rate' || tab === 'dsr') return resolveTab(tab);
  return 'dsr';
}

/* ─────────────────────────── 초기화 ─────────────────────────── */

const initialTab = applyParams();
if (hasDsr) renderDSR();
if (hasRate) renderRate();
if (hasEv) renderEV();
setTab(initialTab, { updateUrl: false });

// EV 프리셋 금액 목록이 calc.js의 EV_CHARGE_PRESETS와 일치하는지 방어적으로 확인
if (hasEv) {
  for (const preset of EV_CHARGE_PRESETS) {
    if (!$$('.preset').some((btn) => Number(btn.dataset.price) === preset.price)) {
      console.warn('EV preset mismatch:', preset.price);
    }
  }
}
