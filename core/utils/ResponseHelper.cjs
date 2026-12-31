// ResponseHelper.cjs - 응답 JSON 모양
const { STATUS_CODES } = require('node:http')
const { Utils } = require('./Utils.cjs')

class ResponseHelper {
  static problem(res, status, detail) {
    res
      .status(status)
      .type('application/problem+json')
      .send(JSON.stringify({ status, title: STATUS_CODES[status], detail }))
  }

  static dr_status(res, status_code, { mode, state, infra, notice_url, now }) {
    res.status(status_code).json({
      mode,
      completedSteps: state.completed_steps,
      running: state.running,
      failed: state.failed,
      target: state.target,
      infra,
      detectedAt: Utils.to_kst(state.detected_at),
      incidentStartedAt: Utils.to_kst(state.incident_started_at),
      recoveredAt: Utils.to_kst(state.recovered_at),
      lastBackupAt: Utils.to_kst(state.last_backup_at),
      logs: state.logs.map(({ at, message }) => ({ at: Utils.to_kst(at), message })),
      noticeUrl: notice_url,
      serverTime: Utils.to_kst(now),
    })
  }
}

module.exports = { ResponseHelper }
