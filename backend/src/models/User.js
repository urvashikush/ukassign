const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  airtableUserId: { type: String, required: true, unique: true },
  email: { type: String },
  name: { type: String },
  accessToken: { type: String, required: true },
  refreshToken: { type: String },
  tokenExpiresAt: { type: Date },
  lastLoginAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);


