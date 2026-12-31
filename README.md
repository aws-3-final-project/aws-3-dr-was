# aws-3-dr-was

VitaPet DR 운영 대시보드(`aws-3-dr-web`)의 API입니다. Node.js 22.16.0, npm 10.9.2, Express 5, CommonJS(`.cjs`)로 만들었습니다.

지금은 `SIMULATION` 모드만 있습니다. 인프라를 바꾸지 않고 단계 진행만 흉내 냅니다. `DR_MODE=LIVE`로 켜면 시작하지 않습니다.

## 실행

```bash
npm ci
cp .env.example .env
npm run dev
```

| 명령 | 설명 |
| --- | --- |
| `npm test` | API 테스트 |
| `npm run build` | 소스와 의존성을 `dist/Start.cjs` 하나로 묶음 |
| `npm start` | 묶은 파일 실행 |

## 구조

```
aws-3-dr-was/
├── Start.cjs                     # 진입점
├── config/Config.cjs             # 환경 변수 읽기와 검증
├── core/
│   ├── App.cjs                   # Express 설정, 라우트 등록, 서버 시작과 종료
│   ├── Control.cjs               # 저장소, 실행기, 서비스 조립
│   ├── routes/                   # AuthRoutes, DrRoutes, HealthRoutes
│   └── utils/                    # ResponseHelper, CsrfHelper, HttpError, Utils
├── services/                     # DrManager
├── failover/
│   ├── FailoverManager.cjs       # 모드에 맞는 실행기 선택
│   ├── DrSteps.cjs               # 1~5단계와 작업 정의
│   └── executor/                 # SimulationExecutor
├── database/
│   ├── DatabaseService.cjs       # 저장소 모음
│   └── repository/               # StateRepository
└── test/
```

MVC로 보면 Model은 `services`, `failover`, `database`, View는 `core/utils/ResponseHelper.cjs`, Controller는 `core/routes`와 `core/Control.cjs`입니다.

## 배포할 때

- 포트는 `8000`, liveness는 `/health/live`, readiness는 `/health/ready`입니다.
- replica는 1개여야 하고, 배포 전략은 `Recreate`여야 합니다. 진행 상태가 메모리에 있어서 재시작하면 초기화됩니다.
- 필요한 Secret은 없습니다.
- 앞에 있는 프록시 수를 `TRUST_PROXY`에 맞춥니다. 실행 로그에 남는 접속 IP가 이 값으로 정해집니다.

## 접근 제한

로그인이 없어서 주소에 접속할 수 있으면 누구나 단계를 실행할 수 있습니다. CSRF 검사는 다른 사이트를 거친 요청만 막습니다.

`LIVE`를 켜기 전에 Gateway에서 팀 IP만 허용하는 등 접근 제한을 먼저 적용해야 합니다.
