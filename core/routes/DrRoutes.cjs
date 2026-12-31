// DrRoutes.cjs - DR 상태 조회와 전환 API
// 로그인이 없으므로 LIVE 를 켜기 전에 Gateway 에서 접근을 제한해야 한다
const express = require('express')
const { HttpError } = require('../utils/HttpError.cjs')
const { ResponseHelper } = require('../utils/ResponseHelper.cjs')

class DrRoutes {
  constructor(controller) {
    this.controller = controller
    this.router = express.Router()
    this._setup_routes()
  }

  _setup_routes() {
    this.router.get('/status', this._handle_status.bind(this))
    this.router.post('/incident', this._handle_declare_incident.bind(this))
    this.router.post('/steps/:step/run', this._handle_run_step.bind(this))
    this.router.post('/reset', this._handle_reset.bind(this))
  }

  _handle_status(req, res) {
    this._send_status(res, 200)
  }

  _handle_declare_incident(req, res) {
    this.controller.declare_incident(req.ip)
    this._send_status(res, 200)
  }

  _handle_run_step(req, res) {
    const { step } = req.params
    if (!/^[1-5]$/.test(step)) throw new HttpError(404, '없는 단계입니다.')
    this.controller.run_step(Number(step), req.ip)
    this._send_status(res, 202)
  }

  _handle_reset(req, res) {
    this.controller.reset(req.ip)
    this._send_status(res, 200)
  }

  _send_status(res, status_code) {
    ResponseHelper.dr_status(res, status_code, this.controller.get_status())
  }
}

module.exports = { DrRoutes }
