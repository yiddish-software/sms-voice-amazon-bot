const OpenAI = require('openai');
const config = require('../config');

let _openai;
function getClient() {
  if (!_openai) _openai = new OpenAI({ apiKey: config.openai.apiKey });
  return _openai;
}

const SYSTEM_PROMPT = `You are an intent parser for a shopping assistant. Given a user message, extract the intent and parameters as JSON.

Possible intents:
- "search": User wants to find products. Extract: keywords, minPrice, maxPrice, category, count (default 5).
- "select": User picks a product by number. Extract: number (integer).
- "more": User wants more results.
- "save": User wants to save a product. Extract: number (integer, optional - if not given, save the last selected).
- "send_to": User wants to send a product link to another phone number. Extract: number (integer, optional), phone (string with country code).
- "my_saved": User wants to see their saved products.
- "help": User is confused or asking for help.
- "unknown": Cannot determine intent.

Rules:
- For "search", always include keywords. Parse price ranges like "under $30" as maxPrice=30, "between $10 and $50" as minPrice=10 maxPrice=50.
- For "select", parse "3", "number 3", "#3", "the third one" all as number=3.
- For "send_to", parse "send #3 to +15551234567" as number=3, phone="+15551234567". Also handle "send to 555-123-4567".
- For "save", parse "save 3" as number=3, "save it" or just "save" as no number.
- "count" is only for search — "show me 10 headphones" means count=10, keywords="headphones".

Respond ONLY with valid JSON. No markdown, no explanation.`;

async function parseIntent(userMessage) {
  try {
    const response = await getClient().chat.completions.create({
      model: 'gpt-4o-mini',
      temperature: 0,
      max_tokens: 200,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userMessage },
      ],
    });

    const text = response.choices[0]?.message?.content?.trim();
    return JSON.parse(text);
  } catch (err) {
    console.error('Intent parse error:', err.message);
    return { intent: 'unknown' };
  }
}

module.exports = { parseIntent };
