import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  DSR_DEFAULTS,
  EV_DEFAULTS,
  RATE_DEFAULTS,
  RATE_BALANCE_PRESETS,
  calcStressDSR,
  calcEV,
  calcRateHike,
  annuityLoanLimit,
  annuityMonthlyPayment,
  getTypeRatio,
  formatEokMan,
  formatCompactWon,
  formatWon,
  formatInt,
  formatNumber,
  formatManwon,
  formatSignedWon,
  formatSignedPp,
} from '../assets/calc.js';

/** 부동소수점 비교 (허용오차 0.01) */
function close(actual, expected, tolerance = 0.01) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `expected ${expected} (±${tolerance}) but got ${actual}`,
  );
}

const baseInput = () => ({ ...DSR_DEFAULTS });

/* ───────────── 스트레스 DSR 단위 테스트 ───────────── */

test('수도권 변동형: 스트레스 3.0% 그대로 100% 적용 → 가산금리 3.00%p, 적용금리 7.00%', () => {
  const r = calcStressDSR(baseInput());
  assert.equal(r.baseRatio, 1);
  assert.equal(r.typeRatio, 1);
  assert.equal(r.stage, 3);
  close(r.stressAdd, 3.0, 1e-9);
  close(r.appliedRate, 7.0, 1e-9);
  // 연소득 6,000만 × 40% = 2,400만 원/년 → 월 200만 원
  close(r.annualCapacity, 2400, 1e-9);
  close(r.monthlyCapacity, 200, 1e-9);
  // 원리금균등 PV(월 200만, 7.00%, 30년) = 30,061.51만 원
  close(r.limitStress, 30061.51, 0.02);
  // 스트레스 미적용 PV(월 200만, 4.00%, 30년) = 41,892.25만 원
  close(r.limitNoStress, 41892.25, 0.02);
  close(r.diff, 11830.73, 0.02);
  close(r.diffPct, 28.24, 0.01);
  assert.equal(r.capacityExhausted, false);
});

test('지방 혼합형 5~9년: 1.5 × 50% × 60% = 0.45%p (2단계 비율)', () => {
  const r = calcStressDSR({
    ...baseInput(),
    region: 'local',
    loanType: 'hybrid_5_9',
    stressRate: 1.5,
  });
  assert.equal(r.stage, 2);
  assert.equal(r.baseRatio, 0.5);
  assert.equal(r.typeRatio, 0.6);
  close(r.stressAdd, 1.5 * 0.5 * 0.6, 1e-12);
  close(r.stressAdd, 0.45, 1e-12);
  close(r.appliedRate, 4.45, 1e-12);
  // PV(월 200만, 4.45%, 30년) = 39,704.70만 원
  close(r.limitStress, 39704.7, 0.02);
  // 미적용 한도는 지역과 무관하게 4.00% 기준 41,892.25만 원
  close(r.limitNoStress, 41892.25, 0.02);
  close(r.diff, 41892.25 - 39704.7, 0.05);
});

test('혼합형·주기형 21년 이상은 스트레스 금리 미적용 (0%)', () => {
  for (const loanType of ['hybrid_21_plus', 'cycle_21_plus']) {
    for (const region of ['metro', 'local']) {
      const r = calcStressDSR({ ...baseInput(), region, loanType });
      assert.equal(r.typeRatio, 0);
      assert.equal(r.stressAdd, 0);
      assert.equal(r.appliedRate, 4.0);
      close(r.limitStress, r.limitNoStress, 1e-9);
      assert.equal(r.diff, 0);
      assert.equal(r.diffPct, 0);
    }
  }
});

test('기존 연간 원리금 상환액 반영: 상환 여력 2,400만 → 1,200만 원', () => {
  const r = calcStressDSR({ ...baseInput(), existingAnnual: 1200 });
  close(r.annualCapacity, 1200, 1e-9);
  close(r.monthlyCapacity, 100, 1e-9);
  // PV(월 100만, 7.00%, 30년) = 15,030.76만 원
  close(r.limitStress, 15030.76, 0.02);
  // PV(월 100만, 4.00%, 30년) = 20,946.12만 원
  close(r.limitNoStress, 20946.12, 0.02);
  // 기존 부채가 없을 때의 정확히 절반
  const noDebt = calcStressDSR(baseInput());
  close(r.limitStress, noDebt.limitStress / 2, 1e-9);
});

test('0원 경계: 기존 상환액이 DSR 한도를 모두 차지하면 한도 0원', () => {
  // 6,000만 × 40% = 2,400만 원과 정확히 같은 기존 상환액
  const exact = calcStressDSR({ ...baseInput(), existingAnnual: 2400 });
  assert.equal(exact.annualCapacity, 0);
  assert.equal(exact.monthlyCapacity, 0);
  assert.equal(exact.limitStress, 0);
  assert.equal(exact.limitNoStress, 0);
  assert.equal(exact.diff, 0);
  assert.equal(exact.capacityExhausted, true);

  // 한도를 초과하는 기존 상환액 → 음수가 아니라 0으로 고정
  const over = calcStressDSR({ ...baseInput(), existingAnnual: 3000 });
  assert.equal(over.annualCapacity, 0);
  assert.equal(over.annualCapacityRaw, -600);
  assert.equal(over.limitStress, 0);
  assert.equal(over.diff, 0);

  // 소득 0 → 상환 여력 0 (기존 상환액 0이어도 0원)
  const noIncome = calcStressDSR({ ...baseInput(), income: 0 });
  assert.equal(noIncome.annualCapacity, 0);
  assert.equal(noIncome.limitStress, 0);
  assert.equal(noIncome.limitNoStress, 0);
});

test('대출유형별 적용비율 표 — 수도권 3단계 / 지방 2단계', () => {
  const expected = {
    variable: [1.0, 1.0],
    fixed_under5: [1.0, 1.0],
    hybrid_5_9: [0.8, 0.6],
    hybrid_9_15: [0.6, 0.4],
    hybrid_15_21: [0.4, 0.2],
    hybrid_21_plus: [0.0, 0.0],
    cycle_5_9: [0.4, 0.3],
    cycle_9_15: [0.3, 0.2],
    cycle_15_21: [0.2, 0.1],
    cycle_21_plus: [0.0, 0.0],
  };
  for (const [id, [metro, local]] of Object.entries(expected)) {
    assert.equal(getTypeRatio(id, 'metro'), metro, `${id} 수도권`);
    assert.equal(getTypeRatio(id, 'local'), local, `${id} 지방`);
  }
});

test('대표 조합 가산금리: 수도권 혼합 5~9년 2.40%p · 지방 주기형 5~9년 0.225%p · 지방 5년 미만 고정 0.75%p', () => {
  const a = calcStressDSR({ ...baseInput(), region: 'metro', loanType: 'hybrid_5_9', stressRate: 3.0 });
  close(a.stressAdd, 2.4, 1e-12);
  close(a.appliedRate, 6.4, 1e-12);

  const b = calcStressDSR({ ...baseInput(), region: 'local', loanType: 'cycle_5_9', stressRate: 1.5 });
  close(b.stressAdd, 0.225, 1e-12);

  const c = calcStressDSR({ ...baseInput(), region: 'local', loanType: 'fixed_under5', stressRate: 1.5 });
  close(c.stressAdd, 0.75, 1e-12);
});

test('스트레스 금리 0% 입력 시 두 한도가 같음', () => {
  const r = calcStressDSR({ ...baseInput(), stressRate: 0 });
  assert.equal(r.stressAdd, 0);
  close(r.limitStress, r.limitNoStress, 1e-9);
  assert.equal(r.diff, 0);
});

test('원리금균등 공식 왕복 검증: 한도 → 월 상환액 → 한도', () => {
  const limit = annuityLoanLimit(200, 7.0, 30);
  close(annuityMonthlyPayment(limit, 7.0, 30), 200, 1e-9);
  // 금리 0% 예외: 원금 = 월 상환액 × 개월 수
  assert.equal(annuityLoanLimit(100, 0, 30), 36000);
  assert.equal(annuityMonthlyPayment(36000, 0, 30), 100);
  // 상환액·만기 0이면 0
  assert.equal(annuityLoanLimit(0, 7, 30), 0);
  assert.equal(annuityLoanLimit(100, 7, 0), 0);
});

test('DSR 잘못된 입력(빈 값·NaN)이 와도 NaN 없이 0 처리', () => {
  const r = calcStressDSR({
    income: NaN,
    existingAnnual: undefined,
    region: 'unknown',
    loanType: 'nope',
    baseRate: NaN,
    years: '30',
    dsrLimit: 40,
    stressRate: NaN,
  });
  assert.equal(r.regionId, 'metro');
  assert.equal(r.loanTypeId, 'variable');
  assert.equal(r.limitStress, 0);
  assert.equal(Number.isNaN(r.stressAdd), false);
  assert.equal(Number.isNaN(r.appliedRate), false);
});

/* ───────────── EV 충전비 단위 테스트 ───────────── */

test('EV 기본값: 월 충전비 65,455원 vs 월 유류비 168,000원', () => {
  const r = calcEV({ ...EV_DEFAULTS });
  close(r.evKwh, 1200 / 5.5, 1e-9); // 218.18 kWh
  close(r.iceLiters, 100, 1e-9);
  close(r.monthlyEvCost, 65454.545, 0.01);
  close(r.monthlyIceCost, 168000, 1e-9);
  close(r.monthlySaving, 102545.455, 0.01);
  close(r.annualSaving, 1230545.455, 0.05);
  close(r.evPer100, 5454.545, 0.01);
  close(r.icePer100, 14000, 1e-9);
  close(r.per100Saving, 8545.455, 0.01);
  close(r.savingRate, 61.04, 0.01);
  assert.ok(r.monthlySaving > 0);
});

test('EV 프리셋 단가 350원·430원', () => {
  const r350 = calcEV({ ...EV_DEFAULTS, chargePrice: 350 });
  close(r350.monthlyEvCost, (1200 / 5.5) * 350, 1e-9);
  close(r350.monthlySaving, 168000 - (1200 / 5.5) * 350, 1e-9);

  const r430 = calcEV({ ...EV_DEFAULTS, chargePrice: 430 });
  close(r430.monthlyEvCost, (1200 / 5.5) * 430, 1e-9);
  close(r430.monthlySaving, 168000 - (1200 / 5.5) * 430, 1e-9);
});

test('EV 음수 절약: 충전 단가가 매우 높으면 유류비보다 비쌈', () => {
  const r = calcEV({ ...EV_DEFAULTS, chargePrice: 1500 });
  assert.ok(r.monthlySaving < 0);
  assert.ok(r.annualSaving < 0);
  assert.ok(r.savingRate < 0);
  close(r.monthlySaving, 168000 - (1200 / 5.5) * 1500, 1e-9);
});

test('EV 경계값: 전비·연비 0이면 NaN 없이 0 처리', () => {
  const r = calcEV({ ...EV_DEFAULTS, evEfficiency: 0, iceEfficiency: 0 });
  assert.equal(r.evKwh, 0);
  assert.equal(r.iceLiters, 0);
  assert.equal(r.monthlyEvCost, 0);
  assert.equal(r.monthlyIceCost, 0);
  assert.equal(r.monthlySaving, 0);
  assert.equal(r.evPer100, 0);
  assert.equal(r.icePer100, 0);
  assert.equal(Number.isNaN(r.savingRate), false);

  const zeroKm = calcEV({ ...EV_DEFAULTS, monthlyKm: 0 });
  assert.equal(zeroKm.monthlyEvCost, 0);
  assert.equal(zeroKm.monthlyIceCost, 0);
  assert.equal(zeroKm.monthlySaving, 0);
});

/* ───────────── 주담대 금리 인상 단위 테스트 ───────────── */

test('주담대 금리 인상 기본값: 5억 원·4.17%→4.70%·30년 → +0.53%p, 월 +220,833원, 연 +2,650,000원', () => {
  assert.equal(RATE_DEFAULTS.balance, 50000);
  assert.equal(RATE_DEFAULTS.oldRate, 4.17);
  assert.equal(RATE_DEFAULTS.newRate, 4.7);
  assert.equal(RATE_DEFAULTS.years, 30);
  assert.deepEqual(RATE_BALANCE_PRESETS.map((p) => p.balance), [30000, 40000, 50000, 70000]);

  const r = calcRateHike({ ...RATE_DEFAULTS });
  assert.equal(r.direction, 'up');
  close(r.deltaPctP, 0.53, 1e-9);
  assert.equal(r.principal, 500000000);
  assert.equal(r.months, 360);
  // 단순 연이자 기준: 5억 × 4.17% ÷ 12 = 1,737,500원 / 5억 × 4.70% ÷ 12 = 1,958,333.33원
  close(r.oldMonthlySimple, 1737500, 0.01);
  close(r.newMonthlySimple, 1958333.33, 0.01);
  close(r.monthlyExtra, 220833.33, 0.01);
  close(r.annualExtra, 2650000, 0.01);
  // 원리금균등: 기존 2,436,338.99원 → 변경 2,593,189.05원, 차이 +156,850.06원
  close(r.annuityOld, 2436338.99, 0.02);
  close(r.annuityNew, 2593189.05, 0.02);
  close(r.annuityDiff, 156850.06, 0.02);
  // 원금균등 첫 달: 월 원금 1,388,888.89원 + 첫 달 이자
  close(r.equalPrincipalMonthly, 1388888.89, 0.01);
  close(r.equalFirstOld, 3126388.89, 0.01);
  close(r.equalFirstNew, 3347222.22, 0.01);
  close(r.equalFirstDiff, 220833.33, 0.01);
});

test('주담대 잔액 칩 3억·4억·7억: 단순 월/연 추가 부담', () => {
  const expected = [
    [30000, 132500, 1590000],
    [40000, 176666.67, 2120000],
    [70000, 309166.67, 3710000],
  ];
  for (const [balance, monthly, annual] of expected) {
    const r = calcRateHike({ ...RATE_DEFAULTS, balance });
    close(r.monthlyExtra, monthly, 0.02);
    close(r.annualExtra, annual, 0.02);
    assert.equal(r.direction, 'up');
  }
});

test('주담대 금리 인하: 4.70%→4.17%는 부호가 반대이고 direction=down', () => {
  const r = calcRateHike({ ...RATE_DEFAULTS, oldRate: 4.7, newRate: 4.17 });
  assert.equal(r.direction, 'down');
  close(r.deltaPctP, -0.53, 1e-9);
  close(r.monthlyExtra, -220833.33, 0.01);
  close(r.annualExtra, -2650000, 0.01);
  close(r.annuityDiff, -156850.06, 0.02);
  close(r.equalFirstDiff, -220833.33, 0.01);
});

test('주담대 금리 동일: 변동 없음(direction=same, 차이 0)', () => {
  const r = calcRateHike({ ...RATE_DEFAULTS, newRate: 4.17 });
  assert.equal(r.direction, 'same');
  assert.equal(r.deltaPctP, 0);
  assert.equal(r.monthlyExtra, 0);
  assert.equal(r.annualExtra, 0);
  assert.equal(r.annuityDiff, 0);
  assert.equal(r.equalFirstDiff, 0);
});

test('주담대 경계값: 잔액 0·만기 0·빈 값이 와도 NaN 없이 0 처리', () => {
  const zeroBalance = calcRateHike({ ...RATE_DEFAULTS, balance: 0 });
  assert.equal(zeroBalance.principal, 0);
  assert.equal(zeroBalance.monthlyExtra, 0);
  assert.equal(zeroBalance.annuityOld, 0);
  assert.equal(zeroBalance.equalFirstOld, 0);

  const zeroYears = calcRateHike({ ...RATE_DEFAULTS, years: 0 });
  assert.equal(zeroYears.months, 0);
  assert.equal(zeroYears.annuityOld, 0);
  assert.equal(zeroYears.annuityNew, 0);
  assert.equal(zeroYears.equalFirstOld, 0);
  // 단순 이자는 만기와 무관하게 계산
  close(zeroYears.monthlyExtra, 220833.33, 0.01);

  const zeroRates = calcRateHike({ ...RATE_DEFAULTS, oldRate: 0, newRate: 0 });
  assert.equal(zeroRates.direction, 'same');
  assert.equal(zeroRates.monthlyExtra, 0);
  // 0% 원리금균등은 원금 ÷ 개월 수
  close(zeroRates.annuityOld, 500000000 / 360, 0.01);
  close(zeroRates.equalFirstOld, 500000000 / 360, 0.01);

  const bad = calcRateHike({ balance: NaN, oldRate: undefined, newRate: NaN, years: '30' });
  assert.equal(bad.balanceMan, 0);
  assert.equal(bad.oldRate, 0);
  assert.equal(bad.newRate, 0);
  assert.equal(bad.years, 30);
  assert.equal(Number.isNaN(bad.monthlyExtra), false);
  assert.equal(Number.isNaN(bad.annuityDiff), false);
});

/* ───────────── 표시용 포맷터 ───────────── */

test('포맷터: 억/만 원, 원, 숫자', () => {
  assert.equal(formatEokMan(30061), '3억 61만 원');
  assert.equal(formatEokMan(41889), '4억 1,889만 원');
  assert.equal(formatEokMan(10000), '1억 원');
  assert.equal(formatEokMan(8500), '8,500만 원');
  assert.equal(formatEokMan(0), '0만 원');
  assert.equal(formatEokMan(-11831), '−1억 1,831만 원');

  assert.equal(formatWon(102545), '102,545원');
  assert.equal(formatWon(-12345), '−12,345원');
  assert.equal(formatWon(0), '0원');

  assert.equal(formatCompactWon(1230545), '123.1만 원');
  assert.equal(formatCompactWon(102545), '10.3만 원');
  assert.equal(formatCompactWon(-120000), '−12만 원');
  assert.equal(formatCompactWon(5000), '5,000원');
  assert.equal(formatCompactWon(0), '0원');

  assert.equal(formatInt(1234567), '1,234,567');
  assert.equal(formatManwon(2400), '2,400만 원');

  assert.equal(formatNumber(30), '30');
  assert.equal(formatNumber(30.5), '30.5');
  assert.equal(formatNumber(5.5), '5.5');
  assert.equal(formatNumber(12.0), '12');
});

test('부호 포함 포맷터: 원·%p', () => {
  assert.equal(formatSignedWon(220833.33), '+220,833원');
  assert.equal(formatSignedWon(2650000), '+2,650,000원');
  assert.equal(formatSignedWon(-220833.33), '−220,833원');
  assert.equal(formatSignedWon(-0.2), '0원');
  assert.equal(formatSignedWon(0), '0원');

  assert.equal(formatSignedPp(0.53), '+0.53%p');
  assert.equal(formatSignedPp(-0.53), '−0.53%p');
  assert.equal(formatSignedPp(0), '0.00%p');
  assert.equal(formatSignedPp(-0.0001), '0.00%p');
});
