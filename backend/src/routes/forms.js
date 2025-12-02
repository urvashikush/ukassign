const express = require('express');
const { authRequired } = require('../middleware/auth');
const { airtableClient } = require('../config/airtable');
const Form = require('../models/Form');

const router = express.Router();

// Utility: ensure supported Airtable field types
const SUPPORTED_TYPES = ['singleLineText', 'multilineText', 'singleSelect', 'multipleSelects', 'multipleAttachments'];

function mapAirtableTypeToQuestionType(field) {
  switch (field.type) {
    case 'singleLineText':
      return 'shortText';
    case 'multilineText':
      return 'longText';
    case 'singleSelect':
      return 'singleSelect';
    case 'multipleSelects':
      return 'multiSelect';
    case 'multipleAttachments':
      return 'attachment';
    default:
      return null;
  }
}

router.use(authRequired);

router.get('/airtable/bases', async (req, res) => {
  try {
    const client = airtableClient(req.user.accessToken);
    const response = await client.get('/meta/bases');
    res.json(response.data);
  } catch (e) {
    console.error('List bases error', e.response?.data || e);
    res.status(500).json({ error: 'Failed to list bases' });
  }
});

router.get('/airtable/bases/:baseId/tables', async (req, res) => {
  try {
    const client = airtableClient(req.user.accessToken);
    const response = await client.get(`/meta/bases/${req.params.baseId}/tables`);
    res.json(response.data);
  } catch (e) {
    console.error('List tables error', e.response?.data || e);
    res.status(500).json({ error: 'Failed to list tables' });
  }
});

router.get('/airtable/bases/:baseId/tables/:tableId/fields', async (req, res) => {
  try {
    const client = airtableClient(req.user.accessToken);
    const response = await client.get(`/meta/bases/${req.params.baseId}/tables`);
    const table = response.data.tables.find((t) => t.id === req.params.tableId);
    if (!table) return res.status(404).json({ error: 'Table not found' });

    const fields = table.fields.filter((f) => SUPPORTED_TYPES.includes(f.type));
    res.json({ fields });
  } catch (e) {
    console.error('List fields error', e.response?.data || e);
    res.status(500).json({ error: 'Failed to list fields' });
  }
});

// Create form
router.post('/', async (req, res) => {
  try {
    const { name, airtableBaseId, airtableTableId, questions } = req.body;

    if (!name || !airtableBaseId || !airtableTableId) {
      return res.status(400).json({ error: 'Missing required form properties' });
    }

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ error: 'Form must have at least one question' });
    }

    const form = new Form({
      owner: req.user._id,
      name,
      airtableBaseId,
      airtableTableId,
      questions,
    });

    await form.save();
    res.status(201).json(form);
  } catch (e) {
    console.error('Create form error', e);
    res.status(500).json({ error: 'Failed to create form' });
  }
});

// Get form definition
router.get('/:formId', async (req, res) => {
  try {
    const form = await Form.findById(req.params.formId).lean();
    if (!form) return res.status(404).json({ error: 'Form not found' });
    res.json(form);
  } catch (e) {
    console.error('Get form error', e);
    res.status(500).json({ error: 'Failed to get form' });
  }
});

// Simple list of forms for dashboard
router.get('/', async (req, res) => {
  try {
    const forms = await Form.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(forms);
  } catch (e) {
    console.error('List forms error', e);
    res.status(500).json({ error: 'Failed to list forms' });
  }
});

module.exports = router;


