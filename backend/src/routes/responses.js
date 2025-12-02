const express = require('express');
const { authRequired } = require('../middleware/auth');
const Response = require('../models/Response');

const router = express.Router();

router.use(authRequired);

router.get('/forms/:formId/responses', async (req, res) => {
  try {
    const { formId } = req.params;
    const responses = await Response.find({ formId }).sort({ createdAt: -1 }).lean();
    res.json(responses);
  } catch (e) {
    console.error('List responses error', e);
    res.status(500).json({ error: 'Failed to list responses' });
  }
});

module.exports = router;


