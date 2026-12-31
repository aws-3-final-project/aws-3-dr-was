// Control.cjs - 저장소, 실행기, 서비스를 조립하고 라우트의 요청을 전달한다
const { DatabaseService } = require('../database/DatabaseService.cjs')
const { FailoverManager } = require('../failover/FailoverManager.cjs')
const { DrManager } = require('../services/DrManager.cjs')

class ControlManager {
  constructor(config, { executor } = {}) {
    // 인프라 계층
    this.database_service = new DatabaseService()
    this.failover_manager = new FailoverManager(config.dr, executor)

    // 서비스 계층
    this.dr_manager = new DrManager(config.dr, this.database_service, this.failover_manager)
  }

  get_status() {
    return this.dr_manager.get_status()
  }

  declare_incident(client_ip) {
    this.dr_manager.declare_incident(client_ip)
  }

  run_step(step, client_ip) {
    this.dr_manager.run_step(step, client_ip)
  }

  reset(client_ip) {
    this.dr_manager.reset(client_ip)
  }

  async stop() {
    await this.dr_manager.wait_until_idle()
  }
}

module.exports = { ControlManager }
