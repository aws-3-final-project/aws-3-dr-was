// StateRepository.cjs - 전환 진행 상태. 지금은 메모리에만 두므로 재시작하면 초기화된다
// LIVE 를 만들 때는 재시작해도 남도록 외부 저장소에 저장해야 한다
const MAX_LOGS = 100

class StateRepository {
  constructor() {
    this.logs = []
    this._clear()
  }

  // 5단계가 끝나도 복구 지표를 보여 주려고 incident_started_at 은 남아 있다
  get incident_open() {
    return this.incident_started_at !== null && this.completed_steps < 5
  }

  _clear() {
    this.completed_steps = 0
    this.running = null
    this.failed = null
    this.next_job_index = 0 // 실패한 작업부터 다시 시작하기 위한 위치
    this.target = 'AWS'
    this.detected_at = null
    this.incident_started_at = null
    this.recovered_at = null
    this.last_backup_at = null
  }

  reset() {
    this._clear()
    this.logs = []
  }

  detect_incident({ detected_at, last_backup_at, message }) {
    this.detected_at = detected_at
    this.last_backup_at = last_backup_at
    this._add_log(message)
  }

  // 이전 장애의 진행 상태는 지우고 로그와 감지 시각은 남긴다
  declare_incident({ started_at, last_backup_at }) {
    const { detected_at } = this
    this._clear()
    this.detected_at = detected_at
    this.incident_started_at = started_at
    this.last_backup_at = last_backup_at
    this._add_log('장애 선언')
  }

  start_job(step, job) {
    this.failed = null
    this.running = { step, job: job.label, message: null }
    this._add_log(`${job.label} 진행 중`)
  }

  set_running_message(message) {
    if (this.running) this.running.message = message
  }

  complete_job() {
    this.next_job_index += 1
  }

  fail_job(step, job, message) {
    this.running = null
    this.failed = { step, job: job.label, message }
    this._add_log(`${job.label} 실패`)
  }

  complete_step({ step, title, target }) {
    this.running = null
    this.next_job_index = 0
    this.completed_steps = step
    if (target) this.target = target
    if (step === 3) this.recovered_at = Date.now()
    if (step === 5) this.detected_at = null
    this._add_log(`${title} 완료`)
  }

  _add_log(message) {
    this.logs.unshift({ at: Date.now(), message })
    this.logs.length = Math.min(this.logs.length, MAX_LOGS)
  }
}

module.exports = { StateRepository }
