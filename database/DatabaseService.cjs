// DatabaseService.cjs - 저장소 모음
// 장애 중에는 앱 DB 가 없어서 MySQL 을 쓰지 않는다
const { StateRepository } = require('./repository/StateRepository.cjs')

class DatabaseService {
  constructor() {
    this.states = new StateRepository()
  }
}

module.exports = { DatabaseService }
