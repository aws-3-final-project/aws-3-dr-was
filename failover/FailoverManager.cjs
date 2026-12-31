// FailoverManager.cjs - 모드에 맞는 실행기를 골라 작업을 맡긴다
const { SimulationExecutor } = require('./executor/SimulationExecutor.cjs')

class FailoverManager {
  constructor({ mode, simulation_job_ms }, executor) {
    // 시뮬레이션이 실제 전환처럼 보이지 않도록, 구현 전에는 시작하지 않는다
    if (mode === 'LIVE') throw new Error('DR_MODE=LIVE 는 아직 구현되지 않았습니다')
    this.executor = executor ?? new SimulationExecutor(simulation_job_ms)
  }

  // 예외를 던지면 그 작업은 실패로 기록된다
  run_job(job, context) {
    return this.executor.run_job(job, context)
  }

  get_infra(state) {
    return this.executor.get_infra(state)
  }

  get_last_backup_at(incident_at) {
    return this.executor.get_last_backup_at(incident_at)
  }
}

module.exports = { FailoverManager }
