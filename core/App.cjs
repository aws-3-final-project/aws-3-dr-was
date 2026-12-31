// App.cjs - Express 설정, 라우트 등록, HTTP 서버 시작과 종료
const express = require('express')
const { HealthRoutes } = require('./routes/HealthRoutes.cjs')
const { AuthRoutes } = require('./routes/AuthRoutes.cjs')
const { DrRoutes } = require('./routes/DrRoutes.cjs')
const { CsrfHelper } = require('./utils/CsrfHelper.cjs')
const { HttpError } = require('./utils/HttpError.cjs')
const { ResponseHelper } = require('./utils/ResponseHelper.cjs')
const { Utils } = require('./utils/Utils.cjs')

class App {
  constructor(config, controller) {
    this.config = config
    this.controller = controller
    this.server = null
    this.csrf_helper = new CsrfHelper(config.server.cookie_secure)
    this.app = express()
    this._setup_middlewares()
    this._setup_routes()
    this._setup_error_handlers()
  }

  _setup_middlewares() {
    this.app.disable('x-powered-by')
    this.app.set('trust proxy', this.config.server.trust_proxy)
    this.app.use('/health', new HealthRoutes().router)
    this.app.use('/drapi', (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      next()
    })
    this.app.use('/drapi', this.csrf_helper.verify.bind(this.csrf_helper))
  }

  _setup_routes() {
    this.app.use('/drapi/auth', new AuthRoutes(this.csrf_helper).router)
    this.app.use('/drapi/dr', new DrRoutes(this.controller).router)
  }

  _setup_error_handlers() {
    this.app.use(() => {
      throw new HttpError(404, '없는 주소입니다.')
    })
    this.app.use((error, req, res, next) => {
      if (res.headersSent) return next(error)
      if (error instanceof HttpError) return ResponseHelper.problem(res, error.status, error.message)
      // 주소 형식 오류 등 express 가 만든 4xx
      if (error.status >= 400 && error.status < 500) {
        return ResponseHelper.problem(res, error.status, '잘못된 요청입니다.')
      }
      Utils.log('error', 'unhandled-error', { method: req.method, path: req.path, error: error.stack })
      ResponseHelper.problem(res, 500, '서버 오류가 발생했습니다.')
    })
  }

  start() {
    return new Promise((resolve, reject) => {
      this.server = this.app.listen(this.config.server.port, (error) => {
        if (error) reject(error)
        else resolve(this.server.address().port)
      })
    })
  }

  stop() {
    return new Promise((resolve) => this.server.close(resolve))
  }
}

module.exports = { App }
