const twilio = require('twilio');
const { parseIntent } = require('../services/intent');
const { searchProducts, formatProductDetail } = require('../services/amazon');
const session = require('../services/session');
const userService = require('../services/user');
const textgrid = require('../services/textgrid');
const config = require('../config');

const VoiceResponse = twilio.twiml.VoiceResponse;

function gather(twiml, prompt) {
  const g = twiml.gather({
    input: 'speech',
    action: `${config.baseUrl}/voice/gather`,
    method: 'POST',
    speechTimeout: 'auto',
    language: 'en-US',
  });
  g.say({ voice: 'Polly.Joanna' }, prompt);
  twiml.say({ voice: 'Polly.Joanna' }, "I didn't catch that. Goodbye!");
}

async function incoming(req, res) {
  const twiml = new VoiceResponse();
  const from = req.body.From || req.body.Caller;

  await session.update(from, { channel: 'voice' });

  gather(twiml, 'Welcome to ShopBot. What are you looking for today?');
  res.type('text/xml').send(twiml.toString());
}

async function handleGather(req, res) {
  const twiml = new VoiceResponse();
  const speechResult = req.body.SpeechResult;
  const from = req.body.From || req.body.Caller;

  if (!speechResult) {
    gather(twiml, "I didn't catch that. What are you looking for?");
    return res.type('text/xml').send(twiml.toString());
  }

  try {
    const reply = await processVoice(from, speechResult, twiml);
    if (reply) {
      gather(twiml, reply);
    }
  } catch (err) {
    console.error('Voice handler error:', err);
    gather(twiml, 'Sorry, something went wrong. What would you like to search for?');
  }

  res.type('text/xml').send(twiml.toString());
}

async function processVoice(phone, message, twiml) {
  const intent = await parseIntent(message);
  const sess = (await session.get(phone)) || {};

  switch (intent.intent) {
    case 'search':
      return voiceSearch(phone, intent);
    case 'select':
      return voiceSelect(phone, intent, sess);
    case 'more':
      return voiceMore(phone, sess);
    case 'save':
      return voiceSave(phone, intent, sess);
    case 'send_to':
      return voiceSendTo(phone, intent, sess);
    case 'my_saved':
      return voiceMySaved(phone);
    case 'help':
      return 'You can say things like: search for headphones under 30 dollars, number 3, save it, send to a number, or show my saved products. What would you like to do?';
    default:
      return "I didn't understand that. You can search for a product, pick a number, or say help. What would you like?";
  }
}

async function voiceSearch(phone, intent) {
  const count = intent.count || config.defaults.resultCount;
  const products = await searchProducts(intent.keywords, {
    minPrice: intent.minPrice,
    maxPrice: intent.maxPrice,
    category: intent.category,
    count,
  });

  if (products.length === 0) {
    return `I couldn't find any results for ${intent.keywords}. Try a different search.`;
  }

  await session.update(phone, {
    lastResults: products,
    lastKeywords: intent.keywords,
    offset: 0,
    searchOptions: { minPrice: intent.minPrice, maxPrice: intent.maxPrice, category: intent.category },
  });

  const lines = products.map((p, i) => {
    const stars = p.rating ? `, rated ${p.rating} stars` : '';
    return `Number ${i + 1}: ${p.name} for ${p.priceDisplay}${stars}`;
  });

  return `I found ${products.length} options. ${lines.join('. ')}. Say a number for details, or say more results.`;
}

async function voiceSelect(phone, intent, sess) {
  const results = sess.lastResults;
  if (!results || results.length === 0) {
    return 'You need to search for something first. What are you looking for?';
  }

  const idx = intent.number - 1;
  if (idx < 0 || idx >= results.length) {
    return `Please say a number between 1 and ${results.length}.`;
  }

  const product = results[idx];

  try {
    await userService.saveProduct(phone, product, true);
  } catch (err) {
    console.error('Auto-save failed:', err.message);
  }

  await session.update(phone, { lastSelected: product });

  const stars = product.rating ? `, ${product.rating} stars` : '';
  return `${product.name}, ${product.priceDisplay}${stars}. Would you like me to send the link to your number, send it to another number, or save it for later?`;
}

async function voiceMore(phone, sess) {
  if (!sess.lastKeywords) {
    return 'Nothing to show more of. What would you like to search for?';
  }

  const currentResults = sess.lastResults || [];
  const newCount = currentResults.length + config.defaults.resultCount;
  const products = await searchProducts(sess.lastKeywords, {
    ...sess.searchOptions,
    count: Math.min(newCount, 10),
  });

  if (products.length <= currentResults.length) {
    return 'No more results available. Try a different search.';
  }

  await session.update(phone, { lastResults: products });

  const newProducts = products.slice(currentResults.length);
  const lines = newProducts.map((p, i) => {
    const num = currentResults.length + i + 1;
    const stars = p.rating ? `, rated ${p.rating} stars` : '';
    return `Number ${num}: ${p.name} for ${p.priceDisplay}${stars}`;
  });

  return `More results: ${lines.join('. ')}. Say a number for details.`;
}

async function voiceSave(phone, intent, sess) {
  let product;
  if (intent.number) {
    const results = sess.lastResults || [];
    const idx = intent.number - 1;
    if (idx < 0 || idx >= results.length) return `Invalid number. Say a number between 1 and ${results.length}.`;
    product = results[idx];
  } else {
    product = sess.lastSelected;
  }

  if (!product) return 'Nothing to save. Search and select a product first.';

  await userService.saveProduct(phone, product, false);
  const saved = await userService.getSavedProducts(phone);
  return `Saved! You have ${saved.length} saved products. You can text "my saved" to see them anytime, or say "my saved products" on your next call. What else can I help you find?`;
}

async function voiceSendTo(phone, intent, sess) {
  let product;
  if (intent.number) {
    const results = sess.lastResults || [];
    const idx = intent.number - 1;
    if (idx < 0 || idx >= results.length) return `Invalid number. Say a number between 1 and ${results.length}.`;
    product = results[idx];
  } else {
    product = sess.lastSelected;
  }

  if (!product) return 'No product selected. Search and pick a product first.';

  let targetPhone = intent.phone;
  if (!targetPhone) {
    targetPhone = phone;
  }

  try {
    await userService.saveProduct(phone, product, true);
  } catch (err) {
    console.error('Auto-save failed:', err.message);
  }

  const msg = `Check out: ${product.name} - ${product.priceDisplay}\n${product.url}`;
  await textgrid.sendSms(targetPhone, msg);

  if (targetPhone === phone) {
    return `Done! I sent the link to your phone. This product has been saved to your history. What else can I help you find?`;
  }
  return `Done! I sent the link to ${targetPhone}. This product has been saved to your history. What else can I help you find?`;
}

async function voiceMySaved(phone) {
  const saved = await userService.getSavedProducts(phone);
  if (saved.length === 0) {
    return 'You have no saved products yet. Tell me what you\'re looking for!';
  }

  await session.update(phone, {
    lastResults: saved.map((s) => ({
      asin: s.asin,
      name: s.name,
      price: s.price,
      priceDisplay: s.priceDisplay,
      rating: s.rating,
      ratingDisplay: s.ratingDisplay,
      url: s.affiliateLink,
    })),
  });

  const lines = saved.map((p, i) => {
    const stars = p.rating ? `, ${p.rating} stars` : '';
    return `Number ${i + 1}: ${p.name}, ${p.priceDisplay}${stars}`;
  });

  return `You have ${saved.length} saved products. ${lines.join('. ')}. Say a number to get the link, or say "send number 2 to" followed by a phone number.`;
}

module.exports = { incoming, gather: handleGather };
