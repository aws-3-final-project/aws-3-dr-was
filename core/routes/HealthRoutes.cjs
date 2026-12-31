// HealthRoutes.cjs - Kubernetes liveness, readiness
const express = require('express')

class HealthRoutes {
  constructor() {
    this.router = express.Router()
    this.router.get(['/live', '/ready'], (req, res) => res.json({ status: 'UP' }))
  }
}

module.exports = { HealthRoutes }
