const User = require('../models/User');
const SavedProduct = require('../models/SavedProduct');

async function getOrCreateUser(phone) {
  let user = await User.findOne({ phone });
  if (!user) {
    user = await User.create({ phone });
  }
  return user;
}

async function saveProduct(phone, product, autoSaved = false) {
  const user = await getOrCreateUser(phone);
  return SavedProduct.findOneAndUpdate(
    { userId: user._id, asin: product.asin },
    {
      userId: user._id,
      asin: product.asin,
      name: product.name,
      price: product.price,
      priceDisplay: product.priceDisplay,
      rating: product.rating,
      ratingDisplay: product.ratingDisplay,
      affiliateLink: product.url,
      autoSaved,
      savedAt: new Date(),
    },
    { upsert: true, new: true }
  );
}

async function getSavedProducts(phone) {
  const user = await User.findOne({ phone });
  if (!user) return [];
  return SavedProduct.find({ userId: user._id }).sort({ savedAt: -1 });
}

async function getSavedProductByIndex(phone, index) {
  const products = await getSavedProducts(phone);
  return products[index] || null;
}

module.exports = { getOrCreateUser, saveProduct, getSavedProducts, getSavedProductByIndex };
