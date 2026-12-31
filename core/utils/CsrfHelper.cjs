// CsrfHelper.cjs - CSRF 토큰 발급과 검사
// 쿠키와 헤더의 토큰이 같아야 통과한다. 다른 사이트는 쿠키 값을 읽을 수 없어 헤더를 맞출 수 없다
const { randomBytes } = require('node:crypto')
const { HttpError } = require('./HttpError.cjs')
const { Utils } = require('./Utils.cjs')

const HEADER_NAME = 'X-CSRF-TOKEN'
const SAFE_METHODS = ['GET', 'HEAD', 'OPTIONS']
const TOKEN_PATTERN = /^[\w-]{43}$/

class CsrfHelper {
  constructor(cookie_secure) {
    this.cookie_secure = cookie_secure
    // __Host- 는 다른 하위 도메인이 이 쿠키를 덮어쓰지 못하게 한다. HTTPS 에서만 쓸 수 있다
    this.cookie_name = cookie_secure ? '__Host-DRCSRF' : 'DRCSRF'
  }

  // 이미 받은 토큰이 있으면 그대로 써서 탭을 여러 개 열어도 서로 무효가 되지 않는다
  issue(req, res) {
    const token = this._read_cookie(req) ?? randomBytes(32).toString('base64url')
    res.cookie(this.cookie_name, token, {
      httpOnly: true,
      secure: this.cookie_secure,
      sameSite: 'strict',
      path: '/',
    })
    return { headerName: HEADER_NAME, token }
  }

  verify(req, res, next) {
    if (SAFE_METHODS.includes(req.method)) return next()
    const token = this._read_cookie(req)
    if (!token || !Utils.safe_equal(token, req.get(HEADER_NAME) ?? '')) {
      throw new HttpError(403, '요청을 확인할 수 없습니다. 새로고침한 뒤 다시 시도해 주세요.')
    }
    next()
  }

  _read_cookie(req) {
    const prefix = `${this.cookie_name}=`
    const pair = (req.get('cookie') ?? '').split(/; */).find((item) => item.startsWith(prefix))
    const token = pair?.slice(prefix.length)
    return TOKEN_PATTERN.test(token) ? token : null
  }
}

module.exports = { CsrfHelper }
