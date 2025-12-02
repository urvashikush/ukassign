const express = require('express');
const { authRequired } = require('../middleware/auth');
const { airtableClient } = require('../config/airtable');
const Form = require('../models/Form');
const ResponseModel = require('../models/Response');

const router = express.Router();

router.post('/forms/:formId/submit', authRequired, async (req, res) => {
  try {
    const { formId } = req.params;
    const answers = req.body.answers || {};

    const form = await Form.findById(formId).lean();
    if (!form) return res.status(404).json({ error: 'Form not found' });

    // Validate answers
    for (const q of form.questions) {
      const value = answers[q.questionKey];

      if (q.required && (value === undefined || value === null || value === '')) {
        return res.status(400).json({ error: `Missing required field: ${q.label}`, field: q.questionKey });
      }

      if (value == null) continue; // nothing to validate if optional and missing

      if (q.type === 'singleSelect') {
        if (!q.options.includes(value)) {
          return res.status(400).json({ error: `Invalid option for ${q.label}`, field: q.questionKey });
        }
      }

      if (q.type === 'multiSelect') {
        if (!Array.isArray(value)) {
          return res.status(400).json({ error: `Expected array for ${q.label}`, field: q.questionKey });
        }
        const invalid = value.filter((v) => !q.options.includes(v));
        if (invalid.length > 0) {
          return res.status(400).json({ error: `Invalid multi-select values for ${q.label}`, field: q.questionKey });
        }
      }
    }

    // Map answers to Airtable fields
    const fieldsPayload = {};
    for (const q of form.questions) {
      if (!(q.questionKey in answers)) continue;
      fieldsPayload[q.airtableFieldId] = answers[q.questionKey];
    }

    const client = airtableClient(req.user.accessToken);
    const airtableRes = await client.post(`/${form.airtableBaseId}/${form.airtableTableId}`, {
      fields: fieldsPayload,
    });

    const airtableRecord = airtableRes.data;

    const response = new ResponseModel({
      formId: form._id,
      airtableRecordId: airtableRecord.id,
      answers,
      status: 'active',
    });
    await response.save();

    res.status(201).json(response);
  } catch (e) {
    console.error('Submit form error', e.response?.data || e);
    res.status(500).json({ error: 'Failed to submit form' });
  }
});

module.exports = router;


