// HttpError.cjs - 응답 코드를 가진 오류. message 는 화면에 그대로 보여 줄 한국어 문구다
class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'HttpError'
    this.status = status
  }
}

module.exports = { HttpError }
