// DrManager.cjs - 단계 순서 관리와 실행
const { HttpError } = require('../core/utils/HttpError.cjs')
const { Utils } = require('../core/utils/Utils.cjs')
const { DrSteps } = require('../failover/DrSteps.cjs')

class DrManager {
  constructor({ mode, notice_url }, database_service, failover_manager) {
    this.mode = mode
    this.notice_url = notice_url
    this.state = database_service.states
    this.failover = failover_manager
    this.current_run = Promise.resolve()
    if (mode === 'SIMULATION') this._simulate_detection()
  }

  get_status() {
    return {
      mode: this.mode,
      state: this.state,
      infra: this.failover.get_infra(this.state),
      notice_url: this.notice_url,
      now: Date.now(),
    }
  }

  // 자동 감지는 의심까지만 한다. 전환은 관리자가 선언해야 시작할 수 있다
  declare_incident(client_ip) {
    if (this.state.incident_open) throw new HttpError(409, '이미 진행 중인 장애가 있습니다.')
    const { detected_at } = this.state
    const started_at = detected_at ?? Date.now()
    this.state.declare_incident({
      started_at,
      last_backup_at: detected_at === null ? this.failover.get_last_backup_at(started_at) : this.state.last_backup_at,
    })
    this._audit('incident-declared', { client_ip, detected: detected_at !== null })
  }

  // 검사부터 start_job 까지 await 가 없어 요청이 동시에 와도 한 번만 시작된다
  run_step(step, client_ip) {
    const definition = DrSteps.get(step)
    if (!definition) throw new HttpError(404, '없는 단계입니다.')
    if (this.state.incident_started_at === null) throw new HttpError(409, '진행 중인 장애가 없습니다.')
    if (this.state.running) throw new HttpError(409, '다른 작업이 실행 중입니다.')
    if (step !== this.state.completed_steps + 1) throw new HttpError(409, '지금 실행할 수 있는 단계가 아닙니다.')

    const job = definition.jobs[this.state.next_job_index]
    this._audit('step-started', { step, client_ip, from_job: job.id })
    this.state.start_job(step, job)
    this.current_run = this._run_jobs(definition, client_ip)
  }

  reset(client_ip) {
    if (this.mode !== 'SIMULATION') throw new HttpError(409, '실제 전환 모드에서는 초기화할 수 없습니다.')
    if (this.state.running) throw new HttpError(409, '작업이 끝난 뒤 초기화해 주세요.')
    this.state.reset()
    this._simulate_detection()
    this._audit('reset', { client_ip })
  }

  async wait_until_idle() {
    await this.current_run
  }

  async _run_jobs(definition, client_ip) {
    const { step, jobs } = definition
    const first = this.state.next_job_index
    for (let index = first; index < jobs.length; index += 1) {
      const job = jobs[index]
      // 첫 작업은 run_step 에서 이미 시작 상태로 바꿨다
      if (index !== first) this.state.start_job(step, job)
      try {
        await this.failover.run_job(job, { set_message: (message) => this.state.set_running_message(message) })
      } catch (error) {
        // 내부 오류 내용은 서버 로그에만 남긴다
        Utils.log('error', 'job-failed', { step, job: job.id, error: error.stack })
        this.state.fail_job(step, job, '작업에 실패했습니다. 서버 로그를 확인한 뒤 다시 시도해 주세요.')
        return
      }
      this.state.complete_job()
    }
    this.state.complete_step(definition)
    this._audit('step-completed', { step, client_ip })
  }

  _simulate_detection() {
    const now = Date.now()
    this.state.detect_incident({
      detected_at: now,
      last_backup_at: this.failover.get_last_backup_at(now),
      message: 'AWS 서울 리전 장애 감지',
    })
  }

  _audit(event, fields) {
    Utils.log('info', event, { mode: this.mode, ...fields })
  }
}

module.exports = { DrManager }
