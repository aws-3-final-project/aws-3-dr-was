// DrSteps.cjs - 전환 단계와 작업. label 은 화면에 그대로 나온다
// 4, 5단계 작업은 Failback 방식이 정해지면 바뀔 수 있다
const STEPS = [
  {
    step: 1,
    title: '장애 안내 페이지 활성화',
    target: 'NOTICE',
    jobs: [{ id: 'dns-to-notice', label: 'DNS 전환' }],
  },
  {
    step: 2,
    title: 'Failover 실행',
    jobs: [
      { id: 'aks-scale-out', label: 'AKS 노드 확장' },
      { id: 'mysql-restore', label: 'MySQL 백업 복원' },
      { id: 'deploy-workloads', label: 'WEB · WAS 배포' },
      { id: 'verify-service', label: '예약 및 로그인 검증' },
    ],
  },
  {
    step: 3,
    title: 'Azure 서비스 전환',
    target: 'AZURE',
    jobs: [{ id: 'dns-to-azure', label: 'Azure 연결 확인' }],
  },
  {
    step: 4,
    title: 'Failback 준비 및 검증',
    jobs: [
      { id: 'check-aws', label: 'AWS 서울 리전 정상화 확인' },
      { id: 'compare-baseline', label: '복원 기준점 대조' },
      { id: 'reverse-sync', label: 'binlog 역이관 및 사전 검증' },
    ],
  },
  {
    step: 5,
    title: 'AWS 서비스 전환',
    target: 'AWS',
    jobs: [
      { id: 'azure-write-block', label: 'Azure 쓰기 차단' },
      { id: 'final-sync', label: '최종 binlog 반영' },
      { id: 'verify-consistency', label: '정합성 검증' },
      { id: 'dns-to-aws', label: 'AWS 전환 및 쓰기 재개' },
      { id: 'azure-cleanup', label: 'Azure 임시 리소스 정리' },
    ],
  },
]

class DrSteps {
  static get(step) {
    return STEPS[step - 1]
  }
}

module.exports = { DrSteps }
