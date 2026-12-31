// AuthRoutes.cjs - CSRF 토큰 발급
const express = require('express')

class AuthRoutes {
  constructor(csrf_helper) {
    this.csrf_helper = csrf_helper
    this.router = express.Router()
    this.router.get('/csrf', this._handle_csrf.bind(this))
  }

  _handle_csrf(req, res) {
    res.json(this.csrf_helper.issue(req, res))
  }
}

module.exports = { AuthRoutes }
