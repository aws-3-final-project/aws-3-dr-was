// Start.cjs - 시작 점
const { App } = require('./core/App.cjs')
const { ControlManager } = require('./core/Control.cjs')
const { Config } = require('./config/Config.cjs')
const { Utils } = require('./core/utils/Utils.cjs')

const SHUTDOWN_TIMEOUT_MS = 25000

class ServerStarter {
  constructor() {
    this.config = Config.load()
    this.controller = new ControlManager(this.config)
    this.app = new App(this.config, this.controller)
    this.is_stopping = false
  }

  async start() {
    const port = await this.app.start()
    this._setup_process_handlers()
    Utils.log('info', 'started', { port, mode: this.config.dr.mode })
  }

  _setup_process_handlers() {
    ['SIGTERM', 'SIGINT'].forEach((signal) => process.on(signal, () => this.stop(signal)))
  }

  // 새 요청을 받지 않고, 실행 중인 단계가 끝나기를 기다린 뒤 종료한다
  async stop(signal) {
    if (this.is_stopping) return
    this.is_stopping = true
    Utils.log('info', 'stopping', { signal })
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref()
    await this.app.stop()
    await this.controller.stop()
    process.exit(0)
  }
}

async function main() {
  try {
    await new ServerStarter().start()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}

main()
