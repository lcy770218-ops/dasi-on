# 다시 ON

양산시 공공근로·노인일자리를 한곳에서 찾는 신중년 일자리 앱(PWA) + 재능연결은행.
**학교 논문·앱 개발 발표용 시연 앱**입니다.

- **첫 화면 3묶음**
  - **일자리 찾기** (가입 없음): 내 근처 / 업종별 / 요일·시간별. 한국노인인력개발원 공공데이터의 양산 공고. ♡ 찜하기
  - **재능연결은행**: 시작하기·가입, 말로 쓰는 간편 이력서, 로그인 (가입 후에는 역할별 메뉴)
  - **내 수첩**: 찜한 일자리, 내 간편 이력서, 글자 크기·회원 정보 (하단 "내 수첩" 탭으로 어디서든 바로 이동)
- **재능연결은행** (가입: 휴대폰 번호 + 숫자 4자리 비밀번호, 문자 인증 없음)
  - 구직 회원: 경력 등록(말로/글로) → 받은 제안에 "관심 있어요" / "괜찮아요"
  - 구인 회원: 경력 검색(분야·검색어) → 일자리 제안 → 구직자가 수락하면 번호가 보여 전화
- **설치**: 안드로이드 크롬 "휴대폰에 앱 설치", 아이폰 사파리 공유 → 홈 화면에 추가

---

## 시연 서버 만들기 (항상 켜진 주소, 무료)

구성: **GitHub(코드) → Render(무료 서버, 자동 배포) + Supabase(무료 DB, 가입 정보 보관)**

코드를 고쳐 GitHub에 올리면 Render가 몇 분 안에 새 버전으로 바꿉니다. 교수님은 같은 주소로 언제든 최신 버전을 볼 수 있습니다.

### 1. Supabase (가입 정보 저장소) — 5분

Render 무료 서버는 재시작·배포 때마다 파일이 지워지므로, 회원·경력·제안은 Supabase에 둡니다.

1. supabase.com 가입 → **New project** (Region: Northeast Asia (Seoul), 비밀번호는 아무거나 기록)
2. 왼쪽 **SQL Editor** → 아래를 붙여 넣고 **Run**

   ```sql
   create table dasion_kv (
     key text primary key,
     value jsonb not null,
     updated_at timestamptz default now()
   );
   alter table dasion_kv enable row level security;
   ```
   (보안 규칙을 켜고 아무 규칙도 만들지 않으므로, 서버 전용 키로만 읽고 쓸 수 있습니다.)
3. **Project Settings → API** 에서 두 값을 복사
   - Project URL → `SUPABASE_URL`
   - `service_role` 키 → `SUPABASE_SERVICE_KEY` (**절대 앱 화면·GitHub에 넣지 말 것**, Render 환경변수에만)

### 2. 공공데이터 인증키

[공공데이터포털 – 한국노인인력개발원 노인 구인정보](https://www.data.go.kr/data/15015153/openapi.do) → 활용신청 → 마이페이지에서 일반 인증키 복사 → `DATA_GO_KR_KEY`

### 3. GitHub

코드를 GitHub 저장소(비공개 가능)에 올립니다. `.env`, `data/` 는 올라가지 않게 막혀 있습니다.

### 4. Render

1. render.com 에 GitHub 계정으로 가입
2. **New → Blueprint** → 저장소 선택 (이 폴더의 `render.yaml` 설정이 그대로 적용: 무료, 싱가포르, 자동 배포)
3. 물어보는 값 3개 입력: `DATA_GO_KR_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_KEY`
4. 몇 분 뒤 `https://dasi-on-xxxx.onrender.com` 주소가 생깁니다.
5. 서비스 → **Environment** 에서 자동으로 만들어진 `ADMIN_TOKEN` 값을 확인해 둡니다 (공고 업로드에 씀).

### 5. 잠들지 않게 하기 (선택, 권장)

Render 무료 서버는 15분 동안 접속이 없으면 잠들고, 다음 접속 때 깨어나는 데 1분 가까이 걸립니다. 교수님이 언제 열어도 바로 뜨게 하려면:

- uptimerobot.com 가입 → New Monitor → HTTP(s) → URL `https://(내 주소)/api/health`, 간격 5분

### 6. 확인

- `https://(주소)/api/health` → `{"ok":true}`
- Render **Logs**:
  - `저장 장소: supabase` ← Supabase 연결됨
  - `노인일자리 수집 완료: … '양산' N건` ← 실제 공고 연결됨
  - `노인일자리 수집 실패: …` 가 계속 나오면 아래 **예비 방법**

### 예비 방법: 서버에서 공공데이터가 막힐 때

Render 서버는 해외(싱가포르)에 있습니다. 공공데이터포털이 해외 호출을 막는다면, 국내에 있는 내 노트북에서 모아 서버로 올립니다. 노트북 `.env` 에 `DATA_GO_KR_KEY` 와 Render의 `ADMIN_TOKEN` 을 넣고:

```bash
node scripts/collect.js --push https://내주소.onrender.com
```

올린 공고는 Supabase에 저장되어 서버가 재시작돼도 남습니다. 발표 전이나 하루 한 번 실행하면 됩니다.

---

## 테스터 시연 시나리오 (2명 이상)

| 순서 | 구직 테스터 (예: 어르신 역할) | 구인 테스터 (예: 복지관 담당자 역할) |
|---|---|---|
| 1 | 홈 → 재능연결은행 → **일자리를 찾아요** → 동의 → 이름·번호·비밀번호 4자리 | 홈 → 재능연결은행 → **사람을 구해요** → 동의 → 기관명·이름·번호·비밀번호 |
| 2 | **말로 경력 등록** (예: "시내버스 운전 30년 했어요") | |
| 3 | | **인재 찾기**에서 분야·검색어로 찾기 → **이 분께 일자리 제안하기** |
| 4 | **새 제안 확인하기** → 제안 보고 **관심 있어요** | |
| 5 | (또는 **구인자에게 전화하기**) | **보낸 제안** → 구직자 번호 확인 → **구직자에게 전화하기** |

- 개인정보 원칙: 구인자에게는 "김\*수 · 60대"와 경력만 보이고, 구직자 번호는 **구직자가 수락한 구인자에게만** 보입니다.
- 테스터에게는 **가명과 가짜 번호**(예: 010-1111-2222)를 쓰게 하세요. 실제 개인정보를 모으지 않아도 모든 기능이 동작합니다. 실제 정보로 사용성 평가를 하려면 학교 연구윤리(IRB) 확인이 필요할 수 있습니다.
- 전화 버튼은 휴대폰 전화 앱을 엽니다. 가짜 번호면 실제로 걸리지 않으니, 시연에서는 번호가 공개되는 장면까지 보여 주면 됩니다.

---

## 내 컴퓨터에서 실행 (개발용)

Node.js 20 이상만 있으면 됩니다. 설치할 패키지는 없습니다.

```bash
cp .env.example .env
npm start
```

`http://localhost:8080` . Supabase 값을 비워 두면 `data/` 폴더에 저장합니다.

```bash
npm test
```

## 설정값 (.env / Render Environment)

| 이름 | 설명 |
|---|---|
| `DATA_GO_KR_KEY` | 공공데이터 인증키. 없으면 예시 데이터(“예시” 표시) |
| `REGION_KEYWORD` | 모을 지역 (기본 `양산`) |
| `AUTH_MODE` | `pin`(기본, 번호+4자리) 또는 `sms`(문자 인증, `SMS_WEBHOOK_URL` 필요) |
| `SESSION_SECRET` | 긴 임의 문자열. 바꾸면 모두 다시 로그인 |
| `ADMIN_TOKEN` | 공고 업로드, `/admin.html` 비밀번호 |
| `SUPABASE_URL`, `SUPABASE_SERVICE_KEY` | 둘 다 있으면 Supabase에 저장 |

## 공공데이터 수집 방식 (`lib/senuri.js`)

- `getJobList` 로 전국 공고 → **접수중**만 → 기관명·근무지·제목에 `양산` 이 있으면 후보, 근무지가 비어 있으면 `getJobInfo`(상세)로 주소 확인(갱신마다 최대 150건, 결과 기억).
- 요일·시간·급여는 공고 글에서 뽑고, **없으면 "공고에서 확인"** (지어내지 않음).
- 동 지역 도로명 주소에는 동 이름이 없는 경우가 많아, 읍·면·동을 못 찾은 공고는 "양산시 전체"에서만 보입니다.
- 필드 이름은 공개된 활용 사례 기준입니다. 활용신청 후 받은 명세서와 다르면 `FIELD_MAP` 만 고치면 됩니다.

## 한계 (발표 때 "향후 과제"로)

- 가입 시 번호 본인 확인(문자 인증) 없음 — 시연용 선택. 실제 운영은 `AUTH_MODE=sms` + 문자 업체 계약.
- 안심번호(050) 미연동 — 통신사 계약 필요. 지금은 수락한 상대에게 실제 번호가 보이는 방식.
- 양산시청 공공근로 게시판·hwpx 공고는 공개 API가 없어 미수집.
- 음성 입력은 안드로이드 크롬·삼성 인터넷에서 동작, 아이폰은 불안정.

## 파일

```
server.js              서버 (정적 파일 + API)
lib/senuri.js          노인일자리 공공데이터 수집·정규화
lib/storage.js         저장 장소 (파일 / Supabase)
lib/store.js           회원·경력·제안 데이터
lib/sms.js             문자 발송 (AUTH_MODE=sms 일 때)
scripts/collect.js     노트북에서 공고 모아 서버로 올리기
public/                앱 (index.html, app.js, app.css, sw.js, manifest, icons, admin.html)
render.yaml            Render 설정
test/                  자동 테스트 (node --test)
```
