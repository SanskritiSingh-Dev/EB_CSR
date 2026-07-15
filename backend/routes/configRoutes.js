const express = require('express');
const router = express.Router();

// Public: returns the canonical admin URL key so the frontend can
// detect a key change in .env and reconcile/redirect accordingly.
router.get('/config', (req, res) => {
  res.json({ adminUrlKey: process.env.ADMIN_URL_KEY || '' });
});

module.exports = router;
