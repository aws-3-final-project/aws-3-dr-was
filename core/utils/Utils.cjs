// Utils.cjs - 공통 함수
const { createHash, timingSafeEqual } = require('node:crypto')

const KST_OFFSET_MS = 9 * 60 * 60 * 1000

class Utils {
  // 한 줄 JSON 로그
  static log(level, event, fields = {}) {
    console[level](JSON.stringify({ at: new Date().toISOString(), level, event, ...fields }))
  }

  // 예: 2026-12-30T19:49:40+09:00
  static to_kst(ms) {
    return ms === null ? null : `${new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 19)}+09:00`
  }

  // 비교 시간으로 값을 알아낼 수 없게 비교한다
  static safe_equal(a, b) {
    const digest = (value) => createHash('sha256').update(value).digest()
    return timingSafeEqual(digest(a), digest(b))
  }
}

module.exports = { Utils }
