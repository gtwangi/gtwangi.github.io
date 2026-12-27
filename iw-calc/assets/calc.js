/**
 * iw-calc — 순수 계산 함수 모음
 * DOM·네트워크에 의존하지 않아 브라우저(assets/app.js)와
 * 단위 테스트(tests/calc.test.mjs)에서 함께 사용합니다.
 *
 * 금액 단위: '만 원' (소득·상환액·대출한도), 금리 단위: 연 % (연이율)
 */

/* ─────────────────────────── 스트레스 DSR ─────────────────────────── */

/** 지역별 기본 적용비율(3단계 100% / 지방 2단계 유예 50%)과 기본 스트레스 금리 하한 */
export const REGIONS = {
  metro: {
    id: 'metro',
    label: '수도권·규제지역',
    baseRatio: 1,
    defaultStressRate: 3.0,
    stage: 3,
  },
  local: {
    id: 'local',
    label: '지방(비규제)',
    baseRatio: 0.5,
    defaultStressRate: 1.5,
    stage: 2,
  },
};

/**
 * 주담대 금리유형별 적용비율
 *  - stage3: 수도권·규제지역(3단계) 적용비율
 *  - stage2: 지방(규제지역 외, 2단계 비율 적용 ~2027-06-30) 적용비율
 * 출처: 금융위원회 공고 제2026-848호(2026-12-18), 금융위원회 보도자료(2026-12-10)
 */
export const LOAN_TYPES = [
  { id: 'variable', label: '변동형', stage3: 1.0, stage2: 1.0 },
  { id: 'fixed_under5', label: '5년 미만 고정·주기형', stage3: 1.0, stage2: 1.0 },
  { id: 'hybrid_5_9', label: '혼합형 5~9년', stage3: 0.8, stage2: 0.6 },
  { id: 'hybrid_9_15', label: '혼합형 9~15년', stage3: 0.6, stage2: 0.4 },
  { id: 'hybrid_15_21', label: '혼합형 15~21년', stage3: 0.4, stage2: 0.2 },
  { id: 'hybrid_21_plus', label: '혼합형 21년 이상', stage3: 0.0, stage2: 0.0 },
  { id: 'cycle_5_9', label: '주기형 5~9년', stage3: 0.4, stage2: 0.3 },
  { id: 'cycle_9_15', label: '주기형 9~15년', stage3: 0.3, stage2: 0.2 },
  { id: 'cycle_15_21', label: '주기형 15~21년', stage3: 0.2, stage2: 0.1 },
  { id: 'cycle_21_plus', label: '주기형 21년 이상', stage3: 0.0, stage2: 0.0 },
];

export const DSR_DEFAULTS = {
  income: 6000,
  existingAnnual: 0,
  region: 'metro',
  loanType: 'variable',
  baseRate: 4.0,
  years: 30,
  dsrLimit: 40,
  stressRate: 3.0,
};

export const DSR_LIMITS = {
  incomeMax: 1000000, // 만 원
  baseRateMax: 30,
  yearsMin: 1,
  yearsMax: 60,
  dsrLimitMin: 1,
  dsrLimitMax: 100,
  stressRateMax: 20,
};

export function getRegion(id) {
  return REGIONS[id] ?? REGIONS.metro;
}

export function getLoanType(id) {
  return LOAN_TYPES.find((t) => t.id === id) ?? LOAN_TYPES[0];
}

/** 대출유형별 적용비율 — 지방(규제지역 외)은 2단계 비율, 그 외는 3단계 비율 */
export function getTypeRatio(loanTypeId, regionId) {
  const type = getLoanType(loanTypeId);
  return regionId === 'local' ? type.stage2 : type.stage3;
}

/**
 * 원리금균등 상환: 월 상환액
 * @param {number} principal 대출원금
 * @param {number} annualRatePct 연이율(%)
 * @param {number} years 만기(년)
 */
export function annuityMonthlyPayment(principal, annualRatePct, years) {
  if (!(principal > 0) || !(years > 0)) return 0;
  const r = annualRatePct / 100 / 12;
  const n = Math.round(years * 12);
  if (n <= 0) return 0;
  if (r <= 0) return principal / n;
  return (principal * r) / (1 - Math.pow(1 + r, -n));
}

/**
 * 원리금균등 상환: 월 상환액으로부터 역산한 대출원금(최대 대출한도)
 * PV = M × (1 − (1 + r)^−n) / r   (r = 연이율/12, n = 만기×12)
 */
export function annuityLoanLimit(monthlyPayment, annualRatePct, years) {
  if (!(monthlyPayment > 0) || !(years > 0)) return 0;
  const r = annualRatePct / 100 / 12;
  const n = Math.round(years * 12);
  if (n <= 0) return 0;
  if (r <= 0) return monthlyPayment * n;
  return (monthlyPayment * (1 - Math.pow(1 + r, -n))) / r;
}

/**
 * 2027 상반기 스트레스 DSR 예비 계산
 * @param {object} input
 * @param {number} input.income 연소득(만 원)
 * @param {number} input.existingAnnual 기존 연간 원리금 상환액(만 원)
 * @param {'metro'|'local'} input.region
 * @param {string} input.loanType LOAN_TYPES의 id
 * @param {number} input.baseRate 기본 대출금리(연 %)
 * @param {number} input.years 만기(년)
 * @param {number} input.dsrLimit DSR 한도(%)
 * @param {number} input.stressRate 스트레스 금리(연 %)
 */
export function calcStressDSR(input) {
  const region = getRegion(input.region);
  const loanType = getLoanType(input.loanType);
  const income = Math.max(0, Number(input.income) || 0);
  const existingAnnual = Math.max(0, Number(input.existingAnnual) || 0);
  const baseRate = Math.max(0, Number(input.baseRate) || 0);
  const years = Math.max(0, Number(input.years) || 0);
  const dsrLimit = Math.max(0, Number(input.dsrLimit) || 0);
  const stressRate = Math.max(0, Number(input.stressRate) || 0);

  const baseRatio = region.baseRatio; // 수도권 100% / 지방 50%
  const typeRatio = getTypeRatio(loanType.id, region.id); // 대출유형별 적용비율
  const stage = region.stage; // 3 또는 2

  // 최종 스트레스 가산금리 = 입력 스트레스 금리 × 기본 적용비율 × 대출유형별 적용비율
  const stressAdd = stressRate * baseRatio * typeRatio; // %p
  const appliedRate = baseRate + stressAdd; // 연 %

  // 가계대출 총 DSR 한도 안에서 신규 대출에 쓸 수 있는 연간 상환 여력
  const annualCapacityRaw = income * (dsrLimit / 100) - existingAnnual;
  const annualCapacity = Math.max(0, annualCapacityRaw);
  const monthlyCapacity = annualCapacity / 12; // 만 원/월

  const limitStress = annuityLoanLimit(monthlyCapacity, appliedRate, years); // 만 원
  const limitNoStress = annuityLoanLimit(monthlyCapacity, baseRate, years); // 만 원
  const diff = Math.max(0, limitNoStress - limitStress);
  const diffPct = limitNoStress > 0 ? (diff / limitNoStress) * 100 : 0;

  return {
    regionId: region.id,
    regionLabel: region.label,
    loanTypeId: loanType.id,
    loanTypeLabel: loanType.label,
    stage,
    baseRatio,
    typeRatio,
    baseRatioPct: baseRatio * 100,
    typeRatioPct: typeRatio * 100,
    stressRate,
    stressAdd,
    baseRate,
    appliedRate,
    income,
    existingAnnual,
    dsrLimit,
    years,
    annualCapacity,
    annualCapacityRaw,
    monthlyCapacity,
    limitStress,
    limitNoStress,
    diff,
    diffPct,
    capacityExhausted: annualCapacity <= 0 && annualCapacityRaw <= 0 && income > 0,
  };
}

/* ─────────────────────────── EV 충전비 vs 유류비 ─────────────────────────── */

export const EV_DEFAULTS = {
  monthlyKm: 1200,
  evEfficiency: 5.5, // km/kWh
  chargePrice: 300, // 원/kWh
  iceEfficiency: 12, // km/L
  fuelPrice: 1680, // 원/L
};

/** 충전 단가 프리셋 — 모두 '예시 기본값'이며 직접 수정 가능 */
export const EV_CHARGE_PRESETS = [
  { price: 300, label: '완속/집밥 300원' },
  { price: 350, label: '공용 완속 350원' },
  { price: 430, label: '수퍼차저·급속 430원' },
];

export const EV_LIMITS = {
  monthlyKmMax: 100000,
  evEfficiencyMax: 50,
  chargePriceMax: 10000,
  iceEfficiencyMax: 100,
  fuelPriceMax: 10000,
};

/**
 * 전기차 충전비 vs 내연기관 유류비 비교
 * @param {object} input
 * @param {number} input.monthlyKm 월 주행거리(km)
 * @param {number} input.evEfficiency 전기차 전비(km/kWh)
 * @param {number} input.chargePrice 충전 단가(원/kWh)
 * @param {number} input.iceEfficiency 비교 내연기관 연비(km/L)
 * @param {number} input.fuelPrice 휘발유 가격(원/L)
 */
export function calcEV(input) {
  const monthlyKm = Math.max(0, Number(input.monthlyKm) || 0);
  const evEfficiency = Math.max(0, Number(input.evEfficiency) || 0);
  const chargePrice = Math.max(0, Number(input.chargePrice) || 0);
  const iceEfficiency = Math.max(0, Number(input.iceEfficiency) || 0);
  const fuelPrice = Math.max(0, Number(input.fuelPrice) || 0);

  const evKwh = evEfficiency > 0 ? monthlyKm / evEfficiency : 0;
  const iceLiters = iceEfficiency > 0 ? monthlyKm / iceEfficiency : 0;

  const monthlyEvCost = evKwh * chargePrice;
  const monthlyIceCost = iceLiters * fuelPrice;
  const monthlySaving = monthlyIceCost - monthlyEvCost;
  const annualSaving = monthlySaving * 12;
  const savingRate = monthlyIceCost > 0 ? (monthlySaving / monthlyIceCost) * 100 : 0;

  const evPer100 = evEfficiency > 0 ? (100 / evEfficiency) * chargePrice : 0;
  const icePer100 = iceEfficiency > 0 ? (100 / iceEfficiency) * fuelPrice : 0;

  return {
    monthlyKm,
    evEfficiency,
    chargePrice,
    iceEfficiency,
    fuelPrice,
    evKwh,
    iceLiters,
    monthlyEvCost,
    monthlyIceCost,
    monthlySaving,
    annualSaving,
    savingRate,
    evPer100,
    icePer100,
    per100Saving: icePer100 - evPer100,
  };
}

/* ─────────────────────────── 주담대 금리 인상 ─────────────────────────── */

export const RATE_DEFAULTS = {
  balance: 50000, // 만 원 (5억 원)
  oldRate: 4.17, // 기존 연금리(%)
  newRate: 4.7, // 변경 연금리(%)
  years: 30, // 남은 만기(년)
};

/** 대출 잔액 빠른 선택 칩 — 만 원 단위 */
export const RATE_BALANCE_PRESETS = [
  { balance: 30000, label: '3억' },
  { balance: 40000, label: '4억' },
  { balance: 50000, label: '5억' },
  { balance: 70000, label: '7억' },
];

export const RATE_LIMITS = {
  balanceMax: 1000000, // 만 원 (100억 원)
  rateMax: 30, // 연 %
  yearsMin: 1,
  yearsMax: 60,
};

/**
 * 주담대 금리 변동(인상·인하) 시 이자·월 상환액 부담 변화
 * 금액 단위: 원. 단순 이자는 잔액이 그대로인 상태에서
 *   연이자 = 잔액 × 연금리, 월 이자 = 연이자 ÷ 12
 * @param {object} input
 * @param {number} input.balance 대출 잔액(만 원)
 * @param {number} input.oldRate 기존 연금리(%)
 * @param {number} input.newRate 변경 연금리(%)
 * @param {number} input.years 남은 만기(년)
 */
export function calcRateHike(input) {
  const balanceMan = Math.max(0, Number(input.balance) || 0);
  const oldRate = Math.max(0, Number(input.oldRate) || 0);
  const newRate = Math.max(0, Number(input.newRate) || 0);
  const years = Math.max(0, Number(input.years) || 0);
  const principal = balanceMan * 10000; // 원
  const months = Math.round(years * 12);

  const deltaPctP = newRate - oldRate;
  const oldMonthlySimple = (principal * (oldRate / 100)) / 12;
  const newMonthlySimple = (principal * (newRate / 100)) / 12;
  const monthlyExtra = newMonthlySimple - oldMonthlySimple;
  const annualExtra = monthlyExtra * 12;

  // 원리금균등: 매월 같은 금액(원금+이자)
  const annuityOld = annuityMonthlyPayment(principal, oldRate, years);
  const annuityNew = annuityMonthlyPayment(principal, newRate, years);
  const annuityDiff = annuityNew - annuityOld;

  // 원금균등: 첫 달 상환액 = 월 원금(잔액 ÷ 개월 수) + 첫 달 이자(잔액 × 연금리 ÷ 12)
  const equalPrincipalMonthly = months > 0 ? principal / months : 0;
  const equalFirstOld = months > 0 ? equalPrincipalMonthly + oldMonthlySimple : 0;
  const equalFirstNew = months > 0 ? equalPrincipalMonthly + newMonthlySimple : 0;
  const equalFirstDiff = equalFirstNew - equalFirstOld;

  const direction = deltaPctP > 0 ? 'up' : deltaPctP < 0 ? 'down' : 'same';

  return {
    balanceMan,
    principal,
    oldRate,
    newRate,
    years,
    months,
    deltaPctP,
    oldMonthlySimple,
    newMonthlySimple,
    monthlyExtra,
    annualExtra,
    annuityOld,
    annuityNew,
    annuityDiff,
    equalPrincipalMonthly,
    equalFirstOld,
    equalFirstNew,
    equalFirstDiff,
    direction,
  };
}

/* ─────────────────────────── 표시용 포맷터 ─────────────────────────── */

export function formatInt(v) {
  const n = Math.round(Number(v) || 0);
  return n.toLocaleString('ko-KR');
}

/** 30,061 → "30,061만 원" */
export function formatManwon(v) {
  return `${formatInt(v)}만 원`;
}

/** 102545 → "102,545원" */
export function formatWon(v) {
  const n = Math.round(Number(v) || 0);
  const sign = n < 0 ? '−' : '';
  return `${sign}${Math.abs(n).toLocaleString('ko-KR')}원`;
}

/**
 * 만 원 단위 금액을 억/만 원으로 풀어 표기
 * 30061 → "3억 61만 원", 41889 → "4억 1,889만 원", 8500 → "8,500만 원"
 */
export function formatEokMan(manwon) {
  const rounded = Math.round(Number(manwon) || 0);
  const sign = rounded < 0 ? '−' : '';
  const abs = Math.abs(rounded);
  const eok = Math.floor(abs / 10000);
  const man = abs % 10000;
  if (eok > 0 && man > 0) return `${sign}${eok}억 ${formatInt(man)}만 원`;
  if (eok > 0) return `${sign}${eok}억 원`;
  return `${sign}${formatInt(man)}만 원`;
}

/** 1230545 → "123.1만 원", 5000 → "5,000원" (타일용 짧은 표기) */
export function formatCompactWon(v) {
  const n = Math.round(Number(v) || 0);
  const sign = n < 0 ? '−' : '';
  const abs = Math.abs(n);
  if (abs >= 100000000) return `${sign}${formatNumber(abs / 100000000, 2)}억 원`;
  if (abs >= 10000) return `${sign}${formatNumber(abs / 10000, 1)}만 원`;
  return `${sign}${abs.toLocaleString('ko-KR')}원`;
}

/** 부호 포함 원화 — 220833 → "+220,833원", -2650000 → "−2,650,000원", 0 → "0원" */
export function formatSignedWon(v) {
  const n = Math.round(Number(v) || 0);
  if (n === 0) return '0원';
  return `${n > 0 ? '+' : '−'}${Math.abs(n).toLocaleString('ko-KR')}원`;
}

/** 부호 포함 %p — 0.53 → "+0.53%p", -0.53 → "−0.53%p", 0 → "0.00%p" */
export function formatSignedPp(v) {
  const n = Number(v) || 0;
  const abs = Math.abs(n).toFixed(2);
  if (Number(abs) === 0) return '0.00%p';
  return `${n > 0 ? '+' : '−'}${abs}%p`;
}

/** 소수점 자르기 — 30 → "30", 30.5 → "30.5" */
export function formatNumber(v, digits = 1) {
  const n = Number(v) || 0;
  const factor = 10 ** digits;
  const rounded = Math.round(n * factor) / factor;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
}

/** URL 파라미터·input 값에 넣을 깔끔한 숫자 문자열 */
export function trimNum(v, digits = 4) {
  const n = Number(v);
  if (!Number.isFinite(n)) return '';
  const factor = 10 ** digits;
  return String(Math.round(n * factor) / factor);
}
