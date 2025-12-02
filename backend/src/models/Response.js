const mongoose = require('mongoose');

const responseSchema = new mongoose.Schema({
  formId: { type: mongoose.Schema.Types.ObjectId, ref: 'Form', required: true },
  airtableRecordId: { type: String, required: true },
  answers: { type: mongoose.Schema.Types.Mixed, required: true },
  status: { type: String, enum: ['active', 'updated', 'deletedInAirtable'], default: 'active' },
}, { timestamps: true });

module.exports = mongoose.model('Response', responseSchema);


