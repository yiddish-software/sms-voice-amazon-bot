const mongoose = require('mongoose');

const savedProductSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  asin: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, default: null },
  priceDisplay: { type: String, default: 'Price unavailable' },
  rating: { type: Number, default: null },
  ratingDisplay: { type: String, default: '' },
  affiliateLink: { type: String, required: true },
  autoSaved: { type: Boolean, default: false },
  savedAt: { type: Date, default: Date.now },
});

savedProductSchema.index({ userId: 1, asin: 1 }, { unique: true });

module.exports = mongoose.model('SavedProduct', savedProductSchema);
