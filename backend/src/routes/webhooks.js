const express = require('express');
const Response = require('../models/Response');

const router = express.Router();

// Airtable webhook receiver
router.post('/webhooks/airtable', async (req, res) => {
  try {
    const payload = req.body;

    // Structure of Airtable webhook events can vary; we assume a basic format here:
    // { base: string, tableId: string, records: [{ id, fields, action }] }

    const records = payload.records || [];
    for (const record of records) {
      const { id, fields, action } = record;

      if (!id) continue;

      if (action === 'delete') {
        await Response.updateMany(
          { airtableRecordId: id },
          { $set: { status: 'deletedInAirtable' } },
        );
      } else if (action === 'update') {
        await Response.updateMany(
          { airtableRecordId: id },
          { $set: { status: 'updated', answers: fields } },
        );
      }
    }

    res.status(200).json({ ok: true });
  } catch (e) {
    console.error('Webhook handler error', e);
    res.status(500).json({ error: 'Failed to handle webhook' });
  }
});

module.exports = router;


