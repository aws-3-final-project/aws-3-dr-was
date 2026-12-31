const { after, before, beforeEach, test } = require('node:test')
const assert = require('node:assert/strict')
const { App } = require('../core/App.cjs')
const { ControlManager } = require('../core/Control.cjs')
const { Config } = require('../config/Config.cjs')
const { Utils } = require('../core/utils/Utils.cjs')
const { SimulationExecutor } = require('../failover/executor/SimulationExecutor.cjs')

const env = { COOKIE_SECURE: 'false', PORT: '0' }
let app
let base
let dr
let failJobId
let ran

class TestExecutor extends SimulationExecutor {
  async run_job(job) {
    ran.push(job.id)
    await super.run_job(job)
    if (job.id === failJobId) throw new Error('internal detail')
  }
}

before(() => {
  Utils.log = () => {}
})

beforeEach(async () => {
  await app?.stop()
  failJobId = null
  ran = []
  const config = Config.load(env)
  const controller = new ControlManager(config, { executor: new TestExecutor(5) })
  dr = controller.dr_manager
  app = new App(config, controller)
  base = `http://127.0.0.1:${await app.start()}`
})

after(() => app?.stop())

function client() {
  let cookie = ''
  let csrf = {}
  const request = async (method, path, body, headers = csrf) => {
    const res = await fetch(base + path, {
      method,
      headers: { cookie, ...headers, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body && JSON.stringify(body),
    })
    const setCookie = res.headers.getSetCookie()[0]
    if (setCookie) cookie = setCookie.split(';')[0]
    const text = await res.text()
    return { status: res.status, type: res.headers.get('content-type'), body: text ? JSON.parse(text) : null, cookie }
  }
  const refreshCsrf = async () => {
    const { body } = await request('GET', '/drapi/auth/csrf')
    csrf = { [body.headerName]: body.token }
  }
  return { request, refreshCsrf }
}

test('로그인 없이 상태를 볼 수 있고 로그인 API는 없다', async () => {
  const c = client()
  assert.equal((await c.request('GET', '/drapi/dr/status')).status, 200)
  await c.refreshCsrf()
  assert.equal((await c.request('POST', '/drapi/auth/login', { loginId: 'admin' })).status, 404)
  assert.equal((await c.request('GET', '/drapi/auth/me')).status, 404)
})

test('CSRF 토큰이 없거나 틀리면 403이고 실행되지 않는다', async () => {
  const c = client()
  await c.refreshCsrf()
  assert.equal((await c.request('POST', '/drapi/dr/steps/1/run', null, {})).status, 403)
  assert.equal((await c.request('POST', '/drapi/dr/steps/1/run', null, { 'X-CSRF-TOKEN': 'wrong' })).status, 403)
  assert.equal(ran.length, 0)
})

test('CSRF 토큰은 다시 받아도 같고, 쿠키 없이 헤더만 보내면 403이다', async () => {
  const c = client()
  const first = (await c.request('GET', '/drapi/auth/csrf')).body
  assert.deepEqual((await c.request('GET', '/drapi/auth/csrf')).body, first)
  const headers = { [first.headerName]: first.token }
  assert.equal((await fetch(`${base}/drapi/dr/reset`, { method: 'POST', headers })).status, 403)
  assert.equal((await fetch(`${base}/drapi/dr/reset`, { method: 'POST', headers: { ...headers, cookie: 'DRCSRF=' } })).status, 403)
  assert.equal((await c.request('POST', '/drapi/dr/reset', null, headers)).status, 200)
})

test('COOKIE_SECURE=true이면 __Host- 쿠키를 쓴다', async () => {
  await app.stop()
  const config = Config.load({ PORT: '0' })
  app = new App(config, new ControlManager(config))
  const res = await fetch(`http://127.0.0.1:${await app.start()}/drapi/auth/csrf`)
  assert.match(res.headers.get('set-cookie'), /^__Host-DRCSRF=[\w-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict$/)
})

test('상태는 규격의 필드를 모두 담는다', async () => {
  const c = client()
  await c.refreshCsrf()
  const { status, body } = await c.request('GET', '/drapi/dr/status')
  assert.equal(status, 200)
  assert.deepEqual(Object.keys(body).sort(), ['completedSteps', 'detectedAt', 'failed', 'incidentStartedAt', 'infra', 'lastBackupAt', 'logs', 'mode', 'noticeUrl', 'recoveredAt', 'running', 'serverTime', 'target'])
  assert.equal(body.mode, 'SIMULATION')
  assert.equal(body.target, 'AWS')
  assert.equal(body.infra.items[1].status, 'DOWN')
  assert.equal(body.incidentStartedAt, null)
  assert.match(body.detectedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+09:00$/)
  const lag = Date.parse(body.detectedAt) - Date.parse(body.lastBackupAt)
  assert.ok(lag >= 0 && lag < 15 * 60 * 1000)
})

test('장애를 선언해야 단계를 실행할 수 있고 두 번 선언하면 409이다', async () => {
  const c = client()
  assert.equal((await c.request('POST', '/drapi/dr/incident')).status, 403)
  await c.refreshCsrf()
  assert.equal((await c.request('POST', '/drapi/dr/steps/1/run')).status, 409)
  const before_declare = (await c.request('GET', '/drapi/dr/status')).body
  const { status, body } = await c.request('POST', '/drapi/dr/incident')
  assert.equal(status, 200)
  assert.equal(body.incidentStartedAt, before_declare.detectedAt)
  assert.equal(body.detectedAt, before_declare.detectedAt)
  assert.equal(body.lastBackupAt, before_declare.lastBackupAt)
  assert.equal(body.infra.items[1].status, 'DOWN')
  assert.equal((await c.request('POST', '/drapi/dr/incident')).status, 409)
  dr.run_step(1, 'test')
  assert.equal((await c.request('POST', '/drapi/dr/incident')).status, 409)
  await dr.wait_until_idle()
})

test('5단계가 끝나면 감지 없이도 다시 선언할 수 있다', async () => {
  const c = client()
  await c.refreshCsrf()
  dr.declare_incident('test')
  for (let step = 1; step <= 5; step += 1) {
    dr.run_step(step, 'test')
    await dr.wait_until_idle()
  }
  const done = (await c.request('GET', '/drapi/dr/status')).body
  assert.equal(done.detectedAt, null)
  assert.notEqual(done.incidentStartedAt, null)

  const called_at = Math.floor(Date.now() / 1000) * 1000
  const { status, body } = await c.request('POST', '/drapi/dr/incident')
  assert.equal(status, 200)
  assert.equal(body.completedSteps, 0)
  assert.equal(body.recoveredAt, null)
  assert.equal(body.detectedAt, null)
  assert.ok(Date.parse(body.incidentStartedAt) >= called_at)
  assert.notEqual(body.lastBackupAt, null)
  assert.equal(body.infra.items[1].status, 'DOWN')
  assert.ok(body.logs.length > done.logs.length)
  assert.equal((await c.request('POST', '/drapi/dr/steps/1/run')).status, 202)
  await dr.wait_until_idle()
})

test('1~5단계를 순서대로 끝까지 실행한다', async () => {
  const c = client()
  await c.refreshCsrf()
  await c.request('POST', '/drapi/dr/incident')
  const expected = [['NOTICE', 'AWS', 'DOWN'], ['NOTICE', 'AWS', 'DOWN'], ['AZURE', 'AZURE', 'UP'], ['AZURE', 'AZURE', 'UP'], ['AWS', 'AWS', 'UP']]
  for (let step = 1; step <= 5; step += 1) {
    const started = await c.request('POST', `/drapi/dr/steps/${step}/run`)
    assert.equal(started.status, 202)
    assert.equal(started.body.running.step, step)
    await dr.wait_until_idle()
    const { body } = await c.request('GET', '/drapi/dr/status')
    assert.equal(body.completedSteps, step)
    assert.equal(body.running, null)
    assert.deepEqual([body.target, body.infra.cloud, body.infra.items[1].status], expected[step - 1])
    assert.equal(body.recoveredAt !== null, step >= 3)
  }
  assert.equal(ran.length, 14)
  assert.equal((await c.request('POST', '/drapi/dr/steps/5/run')).status, 409)
})

test('순서가 틀리거나 동시에 누르면 409, 없는 단계는 404이다', async () => {
  const c = client()
  await c.refreshCsrf()
  dr.declare_incident('test')
  assert.equal((await c.request('POST', '/drapi/dr/steps/2/run')).status, 409)
  for (const bad of ['0', '6', 'x', '1.0']) assert.equal((await c.request('POST', `/drapi/dr/steps/${bad}/run`)).status, 404)
  const results = await Promise.all([1, 2, 3].map(() => c.request('POST', '/drapi/dr/steps/1/run')))
  await dr.wait_until_idle()
  assert.equal(results.filter((r) => r.status === 202).length, 1)
  assert.deepEqual(ran, ['dns-to-notice'])
})

test('실패하면 그 작업부터 재시도하고 내부 오류는 숨긴다', async () => {
  const c = client()
  await c.refreshCsrf()
  dr.declare_incident('test')
  await c.request('POST', '/drapi/dr/steps/1/run')
  await dr.wait_until_idle()
  failJobId = 'mysql-restore'
  await c.request('POST', '/drapi/dr/steps/2/run')
  await dr.wait_until_idle()
  const { body } = await c.request('GET', '/drapi/dr/status')
  assert.equal(body.completedSteps, 1)
  assert.equal(body.running, null)
  assert.equal(body.failed.job, 'MySQL 백업 복원')
  assert.ok(!JSON.stringify(body).includes('internal detail'))

  failJobId = null
  ran = []
  const retry = await c.request('POST', '/drapi/dr/steps/2/run')
  assert.equal(retry.body.failed, null)
  assert.equal(retry.body.running.job, 'MySQL 백업 복원')
  await dr.wait_until_idle()
  assert.deepEqual(ran, ['mysql-restore', 'deploy-workloads', 'verify-service'])
  assert.equal((await c.request('GET', '/drapi/dr/status')).body.completedSteps, 2)
})

test('초기화는 작업 중에는 409, 끝나면 처음 상태로 돌아간다', async () => {
  const c = client()
  await c.refreshCsrf()
  dr.declare_incident('test')
  dr.run_step(1, 'test')
  assert.throws(() => dr.reset('test'), { status: 409 })
  await dr.wait_until_idle()
  const { status, body } = await c.request('POST', '/drapi/dr/reset')
  assert.equal(status, 200)
  assert.equal(body.completedSteps, 0)
  assert.equal(body.target, 'AWS')
  assert.equal(body.logs.length, 1)
  assert.notEqual(body.detectedAt, null)
  assert.equal(body.incidentStartedAt, null)
})

test('이전 /api 주소는 404이다', async () => {
  const c = client()
  await c.refreshCsrf()
  assert.equal((await c.request('GET', '/api/dr/status')).status, 404)
  assert.equal((await c.request('GET', '/api/auth/csrf')).status, 404)
  assert.equal((await c.request('POST', '/api/dr/incident')).status, 404)
  assert.equal((await c.request('POST', '/api/dr/steps/1/run')).status, 404)
})

test('없는 주소는 problem+json으로 응답한다', async () => {
  const c = client()
  const missing = await c.request('GET', '/nope')
  assert.equal(missing.status, 404)
  assert.match(missing.type, /problem\+json/)
  assert.equal((await fetch(`${base}/health/ready`)).status, 200)
})

test('설정이 잘못되거나 LIVE면 시작하지 않는다', () => {
  assert.throws(() => Config.load({ PORT: 'x' }), /PORT/)
  assert.throws(() => Config.load({ DR_MODE: 'live' }), /DR_MODE/)
  assert.throws(() => new ControlManager(Config.load({ ...env, DR_MODE: 'LIVE' })), /구현되지/)
})
