# iw-calc — 무료 계산기 허브

2027년 상반기 스트레스 DSR 예비 대출한도와 전기차(EV) 충전비 vs 내연기관 유류비를 비교하는 **100% 정적·무료(0원)·개인정보 0개** 계산기 사이트입니다.

- 라이브: https://gtwangi.github.io/iw-calc/
- 저장소: https://github.com/gtwangi/iw-calc

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 두 계산기 탭(부동산·자동차), FAQ, 출처, JSON-LD(WebApplication·FAQPage), Open Graph |
| `ev/index.html` | 전기차 충전비 계산기 단독 페이지(`/iw-calc/ev/`) — 전용 title·description·canonical·OG·JSON-LD(WebApplication·FAQPage·BreadcrumbList), 같은 `assets/app.js` 재사용 |
| `assets/styles.css` | 밝은 라이트 톤 반응형 스타일 (`word-break: keep-all`) |
| `assets/calc.js` | 순수 계산 함수 (스트레스 DSR·EV·포맷터). DOM·네트워크 의존 없음 |
| `assets/app.js` | UI 연결, 결과 복사, URL 파라미터 공유 |
| `assets/fonts/` | Noto Sans KR 400·700·800 서브셋 (OFL) |
| `assets/og.png`, `assets/favicon.svg` | Open Graph 이미지·파비콘 |
| `robots.txt`, `sitemap.xml`, `llms.txt` | 검색·AI 크롤러용 안내 |
| `tests/calc.test.mjs` | Node 단위 테스트 (`node --test`) |

## 계산기

### 1) 2027 상반기 스트레스 DSR 예비 계산기
- 입력: 연소득(만 원), 기존 연간 원리금 상환액(만 원), 지역(수도권·규제지역 / 지방(비규제)), 금리유형, 기본 대출금리(연 %), 만기(년), DSR 한도(%), 스트레스 금리(%)
- 공식
  - `최종 스트레스 가산금리 = 스트레스 금리 × 기본 적용비율 × 대출유형별 적용비율`
    - 기본 적용비율: 수도권·규제지역 `100%`, 지방(규제지역 외) `50%`
    - 대출유형별 적용비율(3단계 / 지방 2단계): 변동형·5년 미만 고정·주기형 `100/100%`, 혼합형 `80/60 · 60/40 · 40/20 · 0/0%`, 주기형 `40/30 · 30/20 · 20/10 · 0/0%`
  - `적용금리 = 기본 대출금리 + 최종 스트레스 가산금리`
  - `연간 상환 여력 = max(0, 연소득 × DSR 한도 − 기존 연간 상환액)`
  - `추정 최대 대출한도 = 원리금균등 역산 PV = M × (1 − (1 + r)^−n) / r` (r=연이율/12, n=만기×12, r=0이면 M×n)
  - 스트레스 미적용 한도 대비 차이를 함께 표시
- 고지: 2027년 상반기 은행연합회 스트레스 금리는 12월 말 최종 고시 예정(미확정). 실제 한도는 금융회사 심사·LTV·신용대출 잔액 등에 따라 달라질 수 있음.
- 출처(확인일 2026-12-26)
  - 금융위원회 공고 제2026-848호 “스트레스DSR 3단계 행정지도 변경시행 예고” (2026-12-18) — https://better.fsc.go.kr/fsc_new/status/adminMap/PrvntcDetail.do?muNo=144&postNo=5563&stNo=11
  - 금융위원회 보도자료 (2026-12-10) — https://www.fsc.go.kr/no010101/88341

### 2) 전기차(EV) 충전비 vs 내연기관 유류비 비교 계산기
- 단독 URL: https://gtwangi.github.io/iw-calc/ev/ (`ev/index.html`) · 기존 `/?tab=ev`도 그대로 동작
- 입력: 월 주행거리(km), 전기차 전비(km/kWh), 충전 단가(원/kWh, 프리셋 300/350/430원 — 모두 예시 기본값), 비교 내연기관 연비(km/L), 휘발유 가격(원/L)
- 출력: 월 충전비·월 유류비·월/연 절약 금액·100km당 비용, CSS 가로 막대 비교 차트
- 에너지 비용만 비교합니다(세금·보험·정비·감가상각 제외).

## 원칙
- 도메인·유료 API·서버·DB 없음. 모든 계산은 브라우저 JS 로컬 처리.
- 개인정보 수집 0건(분석 도구·쿠키·광고 없음). 공유 링크에는 입력값이 URL 파라미터로만 담김.
- 외부 요청 없음(폰트·스크립트 모두 저장소 내 로컬 파일).

## 테스트 · 배포
```bash
npm test                 # Node 22+ (node --test tests/calc.test.mjs)
```
GitHub Pages: `main` 브랜치 루트를 그대로 배포합니다(빌드 단계 없음).
