// Config.cjs - 환경 변수를 읽고 검증한다. 잘못된 값이면 서버를 시작하지 않는다
class Config {
  static load(env = process.env) {
    const reader = new Config(env)
    const config = {
      server: reader._server_config(),
      dr: reader._dr_config(),
    }
    if (reader.errors.length) throw new Error(`설정 오류\n- ${reader.errors.join('\n- ')}`)
    return config
  }

  constructor(env) {
    this.env = env
    this.errors = []
  }

  _server_config() {
    return {
      port: this._integer('PORT', 8000, 0, 65535),
      trust_proxy: this._integer('TRUST_PROXY', 1, 0, 10),
      cookie_secure: this._one_of('COOKIE_SECURE', 'true', ['true', 'false']) === 'true',
    }
  }

  _dr_config() {
    return {
      mode: this._one_of('DR_MODE', 'SIMULATION', ['SIMULATION', 'LIVE']),
      simulation_job_ms: this._integer('SIMULATION_JOB_MS', 1100, 0, 60000),
      notice_url: this.env.NOTICE_URL?.trim() || null,
    }
  }

  _integer(name, fallback, min, max) {
    const raw = this.env[name]?.trim()
    const value = raw ? Number(raw) : fallback
    if (!Number.isInteger(value) || value < min || value > max) {
      this.errors.push(`${name} 은 ${min}~${max} 사이의 정수여야 합니다`)
    }
    return value
  }

  _one_of(name, fallback, allowed) {
    const value = this.env[name]?.trim() || fallback
    if (!allowed.includes(value)) this.errors.push(`${name} 은 ${allowed.join(', ')} 중 하나여야 합니다`)
    return value
  }
}

module.exports = { Config }
