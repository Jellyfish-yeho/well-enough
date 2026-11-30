# Well Enough (충분히 강녕한가요?)

WHO 2020 신체활동 가이드라인으로 지난 7일 운동량을 진단하고, 부족분을 채우는 주간 플랜과 주간 리포트를 주는 웹서비스입니다.

> 현재 상태: 진단(설문 → 판정 → 결과)을 만들었고, 배포를 준비하고 있습니다.

## 주요 기능

- 로그인 없이 약 1분 진단 (국제 신체활동 설문 IPAQ 단축형 7문항 + 근력운동 1문항)
- 맞춤 주간 플랜
- 익명 비교 통계 (표본 수와 오차 범위 함께 표시)
- 주간 리포트 (화면 + 이메일)
- 한국어·영어, 다크·라이트 모드, WCAG 2.2 AA 기준

## 기술 스택

| 영역 | 선택 |
| --- | --- |
| 프론트엔드 | Next.js (TypeScript), next-intl, CSS Modules, Vercel |
| 백엔드 | Spring Boot (Java), JdbcClient, Railway |
| DB | PostgreSQL 18, Flyway, Railway |
| 보안 | 요청마다 nonce를 쓰는 CSP, 프록시 비밀값, 요청 횟수 제한, Cloudflare Turnstile |
| 테스트·리뷰 | JUnit, Testcontainers, Vitest, Playwright, axe, GitHub Actions, CodeRabbit |

## 레포 구조

| 폴더 | 내용 |
| --- | --- |
| `frontend/` | Next.js |
| `backend/` | Spring Boot |
| `design/` | 디자인 토큰, 와이어프레임 |
| `docs/` | 기획서 |

## 로컬 실행 방법

필요한 것: Node.js 26, Java 25(`JAVA_HOME`이 JDK 25를 가리켜야 합니다), [Docker Desktop](https://docs.docker.com/desktop/).

### 1. 접속 정보 파일 만들기

레포 루트에서 한 번만 실행합니다. `.env`는 Git에 올라가지 않습니다.

```bash
cp .env.example .env
```

8080 포트를 다른 프로그램이 쓰고 있으면 `.env`의 `BACKEND_PORT`를 바꿉니다.

### 2. DB 켜기

Docker Desktop을 켠 뒤 레포 루트에서 실행합니다.

```bash
docker compose up -d --wait
```

| 명령 | 하는 일 |
| --- | --- |
| `docker compose ps` | 상태 보기 |
| `docker compose stop` | 끄기 (데이터 유지) |
| `docker compose down` | 컨테이너 삭제 (데이터 유지) |
| `docker compose down -v` | 컨테이너와 **데이터까지 삭제** |

`.env`의 DB 이름·사용자·비밀번호는 DB를 처음 만들 때만 적용됩니다. 나중에 바꾸려면 데이터를 삭제하고 다시 켜야 합니다.

DBeaver 같은 도구로 접속할 때는 호스트 `localhost`와 `.env`의 값을 씁니다.

### 3. 백엔드

```bash
cd backend
./gradlew bootRun --args='--spring.profiles.active=local'
```

| 명령 | 하는 일 |
| --- | --- |
| `./gradlew test` | 테스트 (Docker가 켜져 있어야 합니다. 로컬 DB와 별도의 테스트용 DB를 씁니다) |
| `./gradlew build` | 테스트 + 배포용 jar 생성 |

헬스 체크: `GET /actuator/health`

### DB 구조 변경

DB 구조는 Flyway 마이그레이션 파일로만 바꿉니다. 백엔드를 시작하면 아직 적용하지 않은 파일이 순서대로 실행됩니다.

- 위치: `backend/src/main/resources/db/migration`
- 이름: `V{번호}__{설명}.sql` (예: `V2__add_user.sql`)
- 이미 적용된 파일은 고치지 않고, 새 번호의 파일을 추가합니다.

### 4. 프론트엔드

```bash
cd frontend
npm ci
npm run dev
```

| 명령 | 하는 일 |
| --- | --- |
| `npm run lint` | 코드 규칙 검사 |
| `npm run typecheck` | 타입 검사 |
| `npm run test:run` | 단위 테스트 1회 실행 |
| `npm run build` | 배포용 빌드 |
| `npm run test:e2e` | 화면 동작 테스트 (아래 참고) |

프론트는 레포 루트의 `.env`에서 백엔드 주소와 비밀값을 읽습니다.

### 5. 화면 동작 테스트 (Playwright)

DB와 백엔드를 켠 상태에서 실행합니다. 프론트는 운영 빌드로 띄워서 실제 배포와 같은 보안 헤더로 확인합니다.

```bash
cd frontend
npx playwright install chromium   # 처음 한 번
npm run build
npm run test:e2e
```

키보드만으로 진단을 끝까지 하는지, 접근성 자동 검사(axe, WCAG 2.2 AA 규칙)에 걸리는 것이 없는지 확인합니다. PR마다 GitHub Actions의 `e2e` 작업에서도 실행됩니다.

## 문서

- [PRD](docs/PRD.md)
- [배포 안내](docs/DEPLOY.md)
- [디자인 토큰](design/tokens.css)

## 출처와 라이선스

이 레포의 코드는 [MIT 라이선스](LICENSE)를 따릅니다. 설문 문항은 제외됩니다.

- 설문 문항: [국제 신체활동 설문(IPAQ)](https://sites.google.com/view/ipaq), CC BY 4.0
- 판정 기준: [WHO 2020 신체활동 가이드라인](https://www.ncbi.nlm.nih.gov/books/NBK566048/)

이 서비스의 결과는 의료 조언이 아닙니다.
