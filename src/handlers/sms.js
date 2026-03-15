const { parseIntent } = require('../services/intent');
const { searchProducts, formatProductList, formatProductDetail } = require('../services/amazon');
const session = require('../services/session');
const userService = require('../services/user');
const textgrid = require('../services/textgrid');
const config = require('../config');

async function handleSms(req, res) {
  const signature = req.headers['x-textgrid-signature'];
  const fullUrl = config.baseUrl + req.originalUrl;
  if (!textgrid.verifyWebhook(signature, fullUrl, req.body)) {
    console.warn('Invalid TextGrid webhook signature');
    return res.status(403).send('Forbidden');
  }

  const { Body: body, From: from } = req.body;

  if (!body || !from) {
    return res.type('text/xml').send(textgrid.twimlResponse('Something went wrong. Try again.'));
  }

  try {
    const reply = await processMessage(from, body.trim());
    res.type('text/xml').send(textgrid.twimlResponse(reply));
  } catch (err) {
    console.error('SMS handler error:', err);
    res.type('text/xml').send(textgrid.twimlResponse('Sorry, something went wrong. Please try again.'));
  }
}

async function processMessage(phone, message) {
  const intent = await parseIntent(message);
  const sess = (await session.get(phone)) || {};

  switch (intent.intent) {
    case 'search':
      return handleSearch(phone, intent, sess);
    case 'select':
      return handleSelect(phone, intent, sess);
    case 'more':
      return handleMore(phone, sess);
    case 'save':
      return handleSave(phone, intent, sess);
    case 'send_to':
      return handleSendTo(phone, intent, sess);
    case 'my_saved':
      return handleMySaved(phone);
    case 'help':
      return getHelpText();
    default:
      return 'I didn\'t understand that. Text "help" for a list of commands, or just tell me what you\'re looking for!';
  }
}

async function handleSearch(phone, intent, sess) {
  const count = intent.count || config.defaults.resultCount;
  const products = await searchProducts(intent.keywords, {
    minPrice: intent.minPrice,
    maxPrice: intent.maxPrice,
    category: intent.category,
    count,
  });

  if (products.length === 0) {
    return `No results found for "${intent.keywords}". Try different keywords or a broader search.`;
  }

  await session.update(phone, {
    lastResults: products,
    lastKeywords: intent.keywords,
    offset: 0,
    searchOptions: { minPrice: intent.minPrice, maxPrice: intent.maxPrice, category: intent.category },
  });

  const list = formatProductList(products);
  return `Results for "${intent.keywords}":\n\n${list}\n\nReply 1-${products.length} for details + buy link\nReply "more" for next results`;
}

async function handleSelect(phone, intent, sess) {
  const results = sess.lastResults;
  if (!results || results.length === 0) {
    return 'No search results to select from. Tell me what you\'re looking for first!';
  }

  const idx = intent.number - 1;
  if (idx < 0 || idx >= results.length) {
    return `Please pick a number between 1 and ${results.length}.`;
  }

  const product = results[idx];

  try {
    await userService.saveProduct(phone, product, true);
  } catch (err) {
    console.error('Auto-save failed:', err.message);
  }

  await session.update(phone, { lastSelected: product });

  return `${formatProductDetail(product)}\n\nReply "save" to bookmark it\nSend to another number: "send to +1234567890"`;
}

async function handleMore(phone, sess) {
  if (!sess.lastKeywords) {
    return 'Nothing to show more of. Search for something first!';
  }

  const currentResults = sess.lastResults || [];
  const newCount = currentResults.length + config.defaults.resultCount;

  const products = await searchProducts(sess.lastKeywords, {
    ...sess.searchOptions,
    count: Math.min(newCount, 10),
  });

  if (products.length <= currentResults.length) {
    return 'No more results available. Try a different search!';
  }

  await session.update(phone, { lastResults: products });

  const newProducts = products.slice(currentResults.length);
  const list = formatProductList(newProducts, currentResults.length);
  return `More results:\n\n${list}\n\nReply with a number for details`;
}

async function handleSave(phone, intent, sess) {
  let product;
  if (intent.number) {
    const results = sess.lastResults || [];
    const idx = intent.number - 1;
    if (idx < 0 || idx >= results.length) {
      return `Invalid number. Pick between 1 and ${results.length}.`;
    }
    product = results[idx];
  } else {
    product = sess.lastSelected;
  }

  if (!product) {
    return 'Nothing to save. Search for a product and select one first!';
  }

  await userService.saveProduct(phone, product, false);
  const saved = await userService.getSavedProducts(phone);
  return `Saved! You now have ${saved.length} saved product${saved.length > 1 ? 's' : ''}. Text "my saved" to see them.`;
}

async function handleSendTo(phone, intent, sess) {
  let product;
  if (intent.number) {
    const results = sess.lastResults || [];
    const idx = intent.number - 1;
    if (idx < 0 || idx >= results.length) {
      return `Invalid number. Pick between 1 and ${results.length}.`;
    }
    product = results[idx];
  } else {
    product = sess.lastSelected;
  }

  if (!product) {
    return 'No product selected. Search and pick one first!';
  }

  if (!intent.phone) {
    return 'Please include the phone number. Example: "send #3 to +15551234567"';
  }

  const msg = `Check out: ${product.name} - ${product.priceDisplay}\n${product.url}`;
  await textgrid.sendSms(intent.phone, msg);
  return `Sent! ${product.name} link sent to ${intent.phone}`;
}

async function handleMySaved(phone) {
  const saved = await userService.getSavedProducts(phone);
  if (saved.length === 0) {
    return 'You have no saved products yet. Search for something and save it!';
  }

  const list = saved.map((p, i) => {
    const date = p.savedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const stars = p.ratingDisplay ? ` ${p.ratingDisplay}` : '';
    return `${i + 1}. ${p.name} - ${p.priceDisplay}${stars} (saved ${date})`;
  }).join('\n');

  return `Your saved products:\n\n${list}\n\nReply a number to get the link\n"send 1 to +1234567890" to share`;
}

function getHelpText() {
  return [
    'ShopBot Commands:',
    '',
    'Search: just text what you want',
    '  e.g. "headphones under $30"',
    '  e.g. "show me 3 laptop stands"',
    '',
    'Pick a result: reply with the number',
    'More results: "more"',
    'Save a product: "save 3" or "save"',
    'See saved: "my saved"',
    'Send to friend: "send #3 to +1234567890"',
    'This help: "help"',
  ].join('\n');
}

module.exports = handleSms;
