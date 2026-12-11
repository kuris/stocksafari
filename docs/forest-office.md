# 증권의 숲 관리사무소 운영 안내

## 유지 및 개인정보

- 일반 방문자는 기존 시장·사파리·광고를 그대로 이용합니다. 관리사무소에는 광고 및 Vercel 방문자 픽셀을 넣지 않았습니다.
- 관리자 권한은 검증된 Supabase Google ID와 서버의 `FOREST_ADMIN_EMAILS`를 비교합니다. 인증 코드는 PKCE로 교환하고 구글 이메일 검증을 확인한 뒤 숲 전용 HttpOnly 세션을 발급합니다. 관리자 작업은 POST·같은 출처·CSRF 확인 필수입니다.
- DB는 `stock_forest` 전용 스키마와 최소 권한 역할만 사용합니다. 기존 플레이한자 테이블·세션·상품을 사용하지 않습니다.
- 관리자 테스트 모드 기본 ON, 일반 로그인과 결제 기본 OFF. 별도 `FOREST_PUBLIC_RELEASE`가 없으면 설정 화면에서도 공개할 수 없습니다.
- 후원권은 특정 월드에 종속되지 않습니다. 공개 콘텐츠 자체는 후원 여부와 무관합니다.

## 서버 환경 변수

- `FOREST_ORIGIN`: 운영 `https://stock.chatgpts.kr`. 인증 콜백 `https://stock.chatgpts.kr/auth/callback`만 Supabase Redirect URLs에 추가. Site URL과 기존 리디렉션은 유지.
- `FOREST_SUPABASE_URL`, `FOREST_SUPABASE_PUBLISHABLE_KEY`: 기존 Auth 서비스 공개 주소와 publishable key.
- `FOREST_SIGNING_KEY`: 암호학적 난수 32바이트 이상.
- `FOREST_DATABASE_URL`: `stock_forest_app`으로 연결하는 전용 DSN. `db/stock_forest.sql`, `db/stock_forest_role.sql` 적용 필요. 비밀값은 Vercel 서버 환경 변수만 사용.
- `FOREST_ADMIN_EMAILS`: 테스트 관리자 이메일의 서버측 명시 목록.
- `FOREST_TESTER_EMAILS`, `FOREST_TESTER_UNTIL`: 만료일이 있는 별도 초대 계정. 설정된 계정만 관리자 테스트 모드에서 `/auth/test`로 로그인합니다. 관리사무소와 관리자 API는 열리지 않으며 구매 및 일반 로그인 토글에는 영향을 주지 않습니다.
- 운영 통계: 서버의 `FOREST_ANALYTICS_TOKEN` 및 별도 읽기 전용 `FOREST_ADSENSE_ACCOUNT`, `FOREST_ADSENSE_CLIENT_ID`, `FOREST_ADSENSE_CLIENT_SECRET`, `FOREST_ADSENSE_REFRESH_TOKEN`. Vercel Analytics에서 정확한 동시 접속, 체류시간, 신규/재방문은 지원 확인 전 미연동. 증권의 숲 도메인만 분석합니다.
- 판매 원장: 읽기 전용 Sheets API 서비스 계정과 비공개 Littly 연결 시트의 `FOREST_SALES_LEDGER=true`, `FOREST_SHEET_ID`, `FOREST_SHEET_TAB`, `FOREST_LEDGER_CLIENT`, `FOREST_LEDGER_KEY`, `FOREST_LEDGER_STATUS_HEADER`, `FOREST_LEDGER_PAID`, `FOREST_LEDGER_REFUNDED`, `FOREST_LEDGER_CATEGORY`, `FOREST_LEDGER_START`. 선택 비고 열 형식이 실제와 다르면 어댑터 검증부터. 1000행을 초과하는 경우 자동 연결을 일단 중단하고 페이지 분할을 구현합니다. URL 변수 `FOREST_LITTLY_MONTHLY_URL` / `FOREST_LITTLY_ANNUAL_URL`.
- 연결된 리틀리 시트 형식: `FOREST_LEDGER_STATUS_HEADER=정산 여부`, `FOREST_LEDGER_PAID=정산 예정`, `FOREST_LEDGER_REFUNDED=결제 취소`, `FOREST_LEDGER_CATEGORY=판매`. 읽기 전용 계정에만 주문 시트 접근을 부여하고 서비스 계정 인증값은 서버의 암호화된 환경 변수에 저장하세요. 날짜가 붙는 정산 예정/완료와 결제 취소는 처리하지만 빈 상태 및 별도 0원 테스트 상품은 실제 유료 후원권을 부여하지 않습니다. 운영 공개 잠금과 원장 연결은 별도입니다.
- 리틀리 구매완료 후 돌아오는 브라우저 링크는 결제 증명으로 사용하지 않습니다. 공식 API/웹훅은 확인되지 않았습니다. 결제·취소 상태 열이 실제로 자동 갱신되는 신뢰할 수 있는 원장이 확보돼야 자동 광고 제거를 활성화합니다. 구매 로그인 이메일과 주문 이메일이 같아야 합니다.
- 유효한 별도 결제는 개별 기간으로 기록되며, 동시 기간은 합산하지 않고 가장 늦은 유효 만료일까지 적용됩니다. 동일 주문 ID의 중복·충돌 처리는 보수적으로 차단하며 실제 환불은 어댑터 반영 시 권한 철회됩니다. 공개 전 제품 안내에 중복 구매를 피하라는 안내를 넣으세요.

## 실제 결제 없는 관리자 검증

1. `/admin`에서 지정 Google 계정으로 로그인. 터미널/시크릿 브라우저에서 비로그인 상태로 접속 시 관리 데이터 및 작업이 차단되는지 확인.
2. 관리자 이메일에 월간 또는 연간 수동 후원권 부여. 일반 화면이 아닌 로그인한 브라우저에서 숲으로 돌아가 일반 광고 로더 요청과 광고 슬롯이 빠지는지 개발자 도구에서 확인합니다. 광고는 클릭하지 않습니다.
3. 관리사무소 후원회원 명부에서 시험 후원권을 회수하고 숲을 새로고침. 다른 유효 후원권이 없으면 기존 광고 로더와 슬롯이 복귀합니다. 실제 광고 크리에이티브 노출은 광고 차단·AdSense 인벤토리 등의 영향을 받습니다. 탭을 그대로 열어두면 최대 약 1분 내 또는 다시 활성화할 때 상태를 조회합니다.
4. 새 테스트 후원권은 만료일을 시작일 이후로만 변경할 수 있습니다. 실제 결제 환불과는 별도로 테스트합니다.
5. 일반 방문자, 모바일, KOSPI/KOSDAQ 전환 및 로그아웃 확인 후에도 판매·로그인 설정은 공개하지 않습니다.
6. 정식 공개는 운영자 승인 후에만 합니다. 주문 원장의 결제·취소 상태를 실측 검증하고, 리틀리 판매 블록 공개 시점과 맞춰 공개 잠금, 관리자 테스트 모드, 일반 로그인, 판매 설정을 순서대로 변경합니다.
