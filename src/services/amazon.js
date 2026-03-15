const amazonPaapi = require('amazon-paapi');
const config = require('../config');

const commonParams = {
  AccessKey: config.amazon.accessKey,
  SecretKey: config.amazon.secretKey,
  PartnerTag: config.amazon.partnerTag,
  Host: config.amazon.host,
  Region: config.amazon.region,
};

function starRating(rating) {
  if (!rating) return '';
  const full = Math.floor(rating);
  const half = rating - full >= 0.25 && rating - full < 0.75 ? '½' : '';
  return '★'.repeat(full) + half + '☆'.repeat(5 - full - (half ? 1 : 0));
}

function parseProduct(item) {
  const listing = item.Offers?.Listings?.[0];
  return {
    asin: item.ASIN,
    name: item.ItemInfo?.Title?.DisplayValue || 'Unknown Product',
    price: listing?.Price?.Amount ?? null,
    priceDisplay: listing?.Price?.DisplayAmount || 'Price unavailable',
    currency: listing?.Price?.Currency || 'USD',
    rating: item.CustomerReviews?.StarRating?.Value ?? null,
    ratingDisplay: item.CustomerReviews?.StarRating?.Value
      ? starRating(item.CustomerReviews.StarRating.Value)
      : '',
    totalReviews: item.CustomerReviews?.Count?.Value ?? 0,
    url: item.DetailPageURL,
    imageUrl: item.Images?.Primary?.Large?.URL || null,
  };
}

async function searchProducts(keywords, options = {}) {
  const { minPrice, maxPrice, category, count = config.defaults.resultCount } = options;

  const requestParams = {
    Keywords: keywords,
    SearchIndex: category || 'All',
    ItemCount: Math.min(count, 10),
    Resources: [
      'ItemInfo.Title',
      'Offers.Listings.Price',
      'CustomerReviews.StarRating',
      'CustomerReviews.Count',
      'Images.Primary.Large',
    ],
  };

  if (minPrice != null) requestParams.MinPrice = Math.round(minPrice * 100);
  if (maxPrice != null) requestParams.MaxPrice = Math.round(maxPrice * 100);

  try {
    const data = await amazonPaapi.SearchItems(commonParams, requestParams);
    const items = data.SearchResult?.Items || [];
    return items.map(parseProduct);
  } catch (err) {
    if (err.status === 429) {
      throw new Error('Amazon API rate limit reached. Please try again in a moment.');
    }
    throw new Error(`Amazon search failed: ${err.message || err}`);
  }
}

async function getProductByAsin(asin) {
  try {
    const data = await amazonPaapi.GetItems(commonParams, {
      ItemIds: [asin],
      Resources: [
        'ItemInfo.Title',
        'Offers.Listings.Price',
        'CustomerReviews.StarRating',
        'CustomerReviews.Count',
        'Images.Primary.Large',
      ],
    });
    const item = data.ItemsResult?.Items?.[0];
    return item ? parseProduct(item) : null;
  } catch (err) {
    throw new Error(`Amazon get item failed: ${err.message || err}`);
  }
}

function formatProductList(products, offset = 0) {
  return products.map((p, i) => {
    const num = offset + i + 1;
    const stars = p.ratingDisplay ? ` ${p.ratingDisplay}` : '';
    return `${num}. ${p.name} - ${p.priceDisplay}${stars}`;
  }).join('\n');
}

function formatProductDetail(product) {
  const stars = product.ratingDisplay ? `\n${product.ratingDisplay}` : '';
  const reviews = product.totalReviews ? ` (${product.totalReviews} reviews)` : '';
  return `${product.name} - ${product.priceDisplay}${stars}${reviews}\nBuy here: ${product.url}`;
}

module.exports = { searchProducts, getProductByAsin, formatProductList, formatProductDetail };
