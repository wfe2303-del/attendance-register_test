# ClassAround 결제내역 자동 수집 데모

ClassAround 관리자 페이지에서 **결제 내역 CSV를 1시간마다 자동 다운로드**하고, **현금결제는 수동 등록/CSV 업로드**로 합쳐 관리하는 시범운행용 로컬 웹앱입니다.

## 핵심 기능
- 프로그램 자체 로그인 (`.env` 기반)
- 대상 사이트(ClassAround) 로그인 정보 별도 저장
- 1시간마다 자동 수집 (`cron` 변경 가능)
- 즉시 동기화 버튼
- CSV 다운로드 후 자동 파싱 및 중복 방지 upsert
- 현금결제 단건 등록
- 현금결제 CSV 업로드
- 통합 CSV 다시 내보내기
- 동기화 실행 로그 확인

## 기술 스택
- Node.js + Express
- Playwright
- PapaParse
- node-cron
- 파일 기반 JSON 저장소

> 이 버전은 **시범운행용**입니다. 
> 운영 전환 때는 JSON 저장소를 **Supabase/Postgres**로 교체하는 것을 권장합니다.

---

## 1. 설치
```bash
npm install
npx playwright install chromium
```

## 2. 환경변수 설정
`.env.example`을 복사해서 `.env` 생성:

```bash
cp .env.example .env
```

예시:
```env
PORT=3100
SESSION_SECRET=change_this_to_a_long_random_string
APP_LOGIN_ID=admin
APP_LOGIN_PASSWORD=1234
DEFAULT_CRON=0 * * * *
HEADLESS=true
TZ=Asia/Seoul
```

## 3. 실행
```bash
npm run dev
```

브라우저에서:
```text
http://localhost:3100
```

---

## 4. 프로그램 로그인
프로그램 로그인은 `.env`의 아래 값으로 합니다.
- `APP_LOGIN_ID`
- `APP_LOGIN_PASSWORD`

이 로그인은 **프로그램 접근용**이고,
ClassAround 관리자 페이지 ID/PW는 앱 내부의 **대상 사이트 설정**에서 따로 저장합니다.

---

## 5. 테스트 순서
1. 프로그램 로그인
2. 대상 사이트 설정 저장
   - URL: `https://admin.classaround.kr/`
   - 대상 사이트 아이디
   - 대상 사이트 비밀번호
   - cron: `0 * * * *` (매 정시)
3. `지금 동기화` 클릭
4. 결제내역 / 실행로그 확인
5. 현금결제는 수동 등록 또는 CSV 업로드

---

## 6. CSV 파싱 규칙
자동/수동 CSV 모두 아래 헤더를 최대한 유연하게 매핑합니다.

### 자동 감지 대상 예시
- 구매자 / 이름 / 회원명 / 주문자
- 전화번호 / 휴대폰 / 연락처
- 강의명 / 상품명 / 클래스명
- 결제금액 / 실결제금액 / 금액
- 환불금액 / 취소금액
- 결제일 / 결제일시 / 주문일
- 환불일 / 환불일시 / 취소일
- 상태 / 결제상태 / 수강여부 / 비고
- 주문번호 / 결제번호 / 거래번호

### 권장 현금결제 CSV 헤더
```text
구매자,전화번호,강의명,결제금액,결제일,비고,상태
```

---

## 7. 셀렉터 조정 포인트
사이트 구조가 다르면 아래 파일만 고치면 됩니다.

```text
src/config/selectors.json
```

현재 기본값은 스크린샷 흐름 기준입니다.
- 로그인
- 결제관리 메뉴 클릭
- 결제 내역 클릭
- CSV 내보내기 클릭

실제 DOM이 다르면 Playwright locator를 한번 수정해야 할 수 있습니다.

---

## 8. 프로젝트 구조
```text
classaround-payment-sync-demo/
├─ data/                       # 로컬 저장소(JSON/다운로드)
├─ public/                     # 프런트엔드 정적 파일
├─ scripts/
│  └─ run-sync.js              # CLI 즉시 동기화
├─ src/
│  ├─ config/
│  │  └─ selectors.json        # 자동화 셀렉터 설정
│  ├─ lib/
│  │  ├─ fileStore.js          # JSON 저장소 유틸
│  │  └─ helpers.js            # 공통 유틸
│  ├─ middleware/
│  │  └─ auth.js               # 프로그램 로그인 보호
│  ├─ routes/
│  │  ├─ apiRoutes.js          # 앱 API
│  │  └─ authRoutes.js         # 로그인 API
│  ├─ services/
│  │  ├─ csvParser.js          # CSV 파싱
│  │  ├─ paymentService.js     # 결제 데이터 upsert
│  │  ├─ playwrightDownloader.js
│  │  ├─ settingsService.js
│  │  ├─ syncRunService.js
│  │  └─ syncService.js        # 수집 + 스케줄러
│  ├─ config.js
│  └─ server.js
├─ .env.example
├─ package.json
└─ README.md
```

---

## 9. 운영 전환 권장 변경점
- JSON 저장소 → Supabase/Postgres
- 대상 사이트 비밀번호 로컬 평문 저장 제거
- 사용자 권한/강사별 권한 분리
- 실결제/환불/부분환불 상태 표준화
- CSV 원본 보관 테이블 분리
- 동기화 실패 알림(메일/슬랙)

---

## 10. 주의사항
- 본 데모는 **사용자 제공 계정으로 로그인 자동화**하는 구조입니다.
- 사이트에서 2차 인증/캡차가 걸리면 추가 조정이 필요합니다.
- Playwright 첫 실행 전 `npx playwright install chromium`이 필요합니다.
- GitHub 업로드 전 `.env`, `data/*.json`, 다운로드 파일은 제외하세요.

---

## 11. 빠른 점검 체크리스트
- [ ] `.env` 생성 완료
- [ ] `npm install` 완료
- [ ] `npx playwright install chromium` 완료
- [ ] 프로그램 로그인 성공
- [ ] 대상 사이트 설정 저장 성공
- [ ] 수동 동기화 1회 성공
- [ ] 결제내역 표시 확인
- [ ] 현금결제 단건 등록 확인
- [ ] 현금결제 CSV 업로드 확인

