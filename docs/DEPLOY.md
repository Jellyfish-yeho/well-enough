# 배포 안내

운영 구성은 아래와 같습니다. 브라우저는 Vercel의 Next.js와만 통신하고, Next.js가 `/api` 요청을 Railway의 백엔드로 전달합니다.

```
브라우저 ─▶ Vercel (well-enough.haepari.dev, Next.js)
              │  /api 요청 + X-Proxy-Secret + 사용자 IP
              ▼
           Railway 백엔드 (Spring Boot, Docker) ─▶ Railway PostgreSQL
              │
              └─▶ Cloudflare Turnstile (토큰 검증)
```

아래 순서대로 진행합니다. 각 단계의 값은 다음 단계에서 씁니다.

## 1. 비밀값 만들기

프론트와 백엔드가 같은 값을 써야 하는 `BACKEND_PROXY_SECRET`을 하나 만듭니다. 로컬의 `.env` 값과 다르게, 추측할 수 없는 값을 씁니다.

PowerShell:

```powershell
$bytes = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes); [Convert]::ToBase64String($bytes)
```

bash:

```bash
openssl rand -base64 32
```

이 값은 Railway와 Vercel의 환경변수에만 넣고, 레포나 채팅에 올리지 않습니다.

## 2. Cloudflare Turnstile 위젯

1. Cloudflare 대시보드 → Turnstile → 위젯 추가
2. 호스트 이름: `well-enough.haepari.dev`
3. 만들어진 **사이트 키**와 **비밀 키**를 적어 둡니다.

- 사이트 키 → Vercel `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- 비밀 키 → Railway `TURNSTILE_SECRET_KEY`

운영 비밀 키는 테스트 토큰을 거절합니다([Turnstile 테스트 문서](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)). 로컬과 CI는 `.env.example`의 테스트 키를 그대로 씁니다.

## 3. Railway: PostgreSQL + 백엔드

### PostgreSQL

1. 새 프로젝트 → PostgreSQL 추가
2. 버전 확인: Railway 템플릿의 기본 이미지(`:latest`)는 PostgreSQL 16입니다([postgres-ssl README](https://github.com/railwayapp-templates/postgres-ssl)). 로컬은 18입니다. 스키마는 16에서도 동작하지만, 버전을 맞추려면 Railway 화면에서 18로 바꾸는 방법을 확인합니다(확인 필요).

### 백엔드 서비스

1. 같은 프로젝트에 GitHub 레포 `well-enough`로 서비스 추가
2. Settings
   - **Root Directory**: `/backend` (이 폴더의 `Dockerfile`로 빌드합니다)
   - **Watch Paths**: `/backend/**` (프론트만 바뀐 커밋에는 다시 배포하지 않습니다)
   - **Healthcheck Path**: `/actuator/health`
   - **Serverless**: 켜기. 요청이 없으면 잠들고, 요청이 오면 깨어납니다. 깨어나는 첫 요청은 실패할 수 있습니다([Railway Serverless](https://docs.railway.com/reference/app-sleeping)).
   - **Networking → Generate Domain**: 공개 주소(`https://….up.railway.app`)를 만듭니다. Vercel이 이 주소로 요청합니다.
3. Variables (`${{Postgres.…}}`는 Railway가 PostgreSQL 서비스의 값으로 바꿔 넣습니다. 서비스 이름이 `Postgres`가 아니면 그 이름으로 바꿉니다)

| 이름 | 값 |
| --- | --- |
| `SPRING_DATASOURCE_URL` | `jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}` |
| `SPRING_DATASOURCE_USERNAME` | `${{Postgres.PGUSER}}` |
| `SPRING_DATASOURCE_PASSWORD` | `${{Postgres.PGPASSWORD}}` |
| `BACKEND_PROXY_SECRET` | 1단계에서 만든 값 |
| `TURNSTILE_SECRET_KEY` | 2단계의 비밀 키 |

`PORT`는 Railway가 넣어 주므로 따로 만들지 않습니다. 비밀값이 하나라도 없으면 백엔드는 시작하지 않습니다.

### 확인

- `https://<Railway 주소>/actuator/health` → `{"status":"UP",…}`
- `https://<Railway 주소>/api/diagnoses/00000000-0000-4000-8000-000000000000` → **403** (비밀값 없는 직접 호출은 막혀야 정상)

## 4. Vercel: 프론트

1. Add New → Project → GitHub 레포 `well-enough` 가져오기
2. **Root Directory**: `frontend` (Next.js로 자동 인식, Node.js 버전은 `package.json`의 `engines`(26.x)를 따릅니다)
3. Environment Variables (Production)

| 이름 | 값 |
| --- | --- |
| `BACKEND_URL` | 3단계의 Railway 공개 주소 (`https://….up.railway.app`) |
| `BACKEND_PROXY_SECRET` | 1단계에서 만든 값 (Railway와 같은 값) |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | 2단계의 사이트 키 |

`NEXT_PUBLIC_`로 시작하는 값은 빌드할 때 화면 코드에 들어갑니다. 값을 바꾸면 다시 배포해야 합니다.

**Preview 배포(PR마다 생기는 `*.vercel.app` 주소)는 화면 확인용입니다.** 위 세 값을 Production에만 넣으면 Preview에서는 다음처럼 동작합니다.

| 화면 | Preview에서 |
| --- | --- |
| 랜딩, 근거 안내, 설문 문항 이동 | 동작 |
| 진단 제출 | 실패, "지금은 결과를 계산할 수 없어요" 안내(백엔드 주소·비밀값 없음) |
| 결과 화면 | 오류 화면(백엔드 주소·비밀값 없음) |
| 자동 제출 방지 확인 | 위젯이 뜨지 않음(사이트 키 없음) |

Preview에서도 제출까지 확인하려면 세 값을 Preview 환경에도 넣고, Turnstile 위젯의 호스트 이름에 Preview 주소를 추가해야 합니다. 이 경우 Preview의 진단도 운영 DB에 저장되므로 권하지 않습니다. 언어 대체 링크 주소를 Preview 주소로 바꾸려면 `SITE_URL`을 넣습니다(선택).

## 5. 도메인: well-enough.haepari.dev

1. Vercel 프로젝트 → Settings → Domains → `well-enough.haepari.dev` 추가
2. Vercel이 보여 주는 DNS 레코드(서브도메인은 CNAME)를 Cloudflare DNS에 그대로 추가합니다([Vercel 커스텀 도메인](https://vercel.com/docs/domains/set-up-custom-domain)).
3. Cloudflare 프록시(주황 구름)를 켤지 끌지는 Vercel 화면의 안내를 따릅니다(이 문서에서는 공식 권장을 확인하지 못했습니다).
4. Vercel에서 도메인이 Valid로 바뀌고 인증서가 발급되면 끝입니다.

## 6. 배포 후 확인

- [ ] `https://well-enough.haepari.dev` → `/ko` 또는 `/en`으로 이동
- [ ] 진단을 끝까지 하고 결과가 보임
- [ ] 결과 주소를 다른 브라우저(시크릿 창)에서 열면 "페이지를 찾을 수 없어요"
- [ ] 개발자 도구 콘솔에 CSP 오류가 없음
- [ ] Railway 주소로 `/api`를 직접 부르면 403
- [ ] 며칠 뒤 Railway 사용량 확인(HAE-34)

## 운영 설정 요약

| 항목 | 값 | 이유 |
| --- | --- | --- |
| DB 연결 풀 | 최소 0개, 쉬는 연결 60초 뒤 닫기, 최대 5개 | 열린 연결이 있으면 Railway가 잠들지 않음 |
| DB 연결 대기 | 5초 | DB가 멈췄을 때 30초씩 기다리지 않음 |
| JVM 힙 | 컨테이너 메모리의 75% | Railway 무료 플랜 0.5GB 안에서 실행(로컬 측정 약 220MB) |
| 실행 계정 | `app` (관리자 아님) | 컨테이너가 뚫려도 피해를 줄임 |
| 익명 ID 쿠키 | `Secure` 켜짐 | HTTPS에서만 전송 |
| 요청 횟수 기록 | 서버 메모리 | 서버가 잠들었다 깨거나 다시 배포하면 초기화됩니다. 저장은 Turnstile이 따로 막습니다 |
