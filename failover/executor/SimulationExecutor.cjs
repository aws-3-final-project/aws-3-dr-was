// SimulationExecutor.cjs - 인프라를 바꾸지 않고 시간만 흘려보낸다
const { setTimeout: sleep } = require('node:timers/promises')

const BACKUP_INTERVAL_MS = 15 * 60 * 1000

class SimulationExecutor {
  constructor(job_ms) {
    this.job_ms = job_ms
  }

  async run_job() {
    await sleep(this.job_ms)
  }

  get_infra({ target, detected_at, incident_open }) {
    const on_azure = target === 'AZURE'
    const on_aws = target === 'AWS' && detected_at === null && !incident_open
    const status = on_azure || on_aws ? 'UP' : 'DOWN'
    return {
      cloud: on_azure ? 'AZURE' : 'AWS',
      items: [
        { name: 'DNS', status: 'UP' },
        { name: on_azure ? 'AKS' : 'EKS', status },
        { name: 'MySQL', status },
        { name: 'Object Storage', status },
      ],
    }
  }

  get_last_backup_at(incident_at) {
    return incident_at - (incident_at % BACKUP_INTERVAL_MS)
  }
}

module.exports = { SimulationExecutor }
