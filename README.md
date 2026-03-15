# SMS + Voice Amazon Shopping Bot

An automated shopping assistant that lets users search Amazon products via **SMS** (TextGrid) and **phone calls** (Twilio). Results include affiliate links so you earn commission on every purchase.

## Features

- **SMS search** — text a product query, get results with prices and ratings
- **Voice search** — call the number, speak your query, hear results read aloud
- **Send to another number** — share product links with anyone via SMS
- **Save for later** — bookmark products to your profile
- **Auto-save history** — every product you view is saved automatically
- **AI-powered parsing** — natural language understanding via OpenAI

## Architecture

```
User (SMS) → TextGrid webhook → Express backend → Amazon PA-API
User (Call) → Twilio webhook  → Express backend → Amazon PA-API
                                     ↓
                              OpenAI (intent parsing)
                              Redis (sessions)
                              MongoDB (saved products)
```

## Prerequisites

- **Node.js** 18+
- **Redis** (local or [Redis Cloud](https://redis.com/cloud/) free tier)
- **MongoDB** (local or [MongoDB Atlas](https://www.mongodb.com/atlas) free tier)
- **ngrok** (for local development — exposes your localhost to the internet)

## Required API Accounts

| Service | Purpose | Signup |
|---------|---------|--------|
| TextGrid | SMS sending/receiving | [textgrid.com](https://www.textgrid.com/) |
| Twilio | Voice calls with speech recognition | [twilio.com](https://www.twilio.com/) |
| Amazon Associates | Product search API + affiliate links | [affiliate-program.amazon.com](https://affiliate-program.amazon.com/) |
| OpenAI | Natural language intent parsing | [platform.openai.com](https://platform.openai.com/) |

## Setup

1. **Clone and install:**

```bash
cd sms-voice-amazon-bot
npm install
```

2. **Configure environment:**

```bash
cp .env.example .env
# Edit .env with your API keys
```

3. **Start Redis** (if running locally):

```bash
redis-server
```

4. **Start the server:**

```bash
npm start
# or for development with auto-restart:
npm run dev
```

5. **Expose with ngrok:**

```bash
ngrok http 3000
```

Copy the ngrok HTTPS URL (e.g. `https://abc123.ngrok.io`).

6. **Configure webhooks:**

- **TextGrid**: Set your phone number's `smsUrl` to `https://abc123.ngrok.io/sms`
- **Twilio**: Set your phone number's voice webhook to `https://abc123.ngrok.io/voice`

7. **Update `.env`:**

```
BASE_URL=https://abc123.ngrok.io
```

## Usage

### SMS Commands

| Command | Example | Description |
|---------|---------|-------------|
| Search | `headphones under $30` | Search Amazon products |
| Custom count | `show me 3 laptop stands` | Search with specific result count |
| Select | `3` | Get details + buy link for result #3 |
| More | `more` | Load next batch of results |
| Save | `save 3` or `save` | Bookmark a product |
| View saved | `my saved` | See all saved products |
| Send to friend | `send #3 to +15551234567` | SMS a product link to another number |
| Help | `help` | Show all commands |

### Voice Commands

Call the Twilio phone number and speak naturally:

- "I'm looking for wireless headphones under 30 dollars"
- "Number 3"
- "Send the link to my number"
- "Send it to 555-123-4567"
- "Save it for later"
- "Show my saved products"

## Project Structure

```
sms-voice-amazon-bot/
├── src/
│   ├── index.js              # Express server + routes
│   ├── config.js             # Environment configuration
│   ├── handlers/
│   │   ├── sms.js            # TextGrid SMS webhook handler
│   │   └── voice.js          # Twilio voice webhook handler
│   ├── services/
│   │   ├── amazon.js         # Amazon PA-API integration
│   │   ├── intent.js         # OpenAI intent parser
│   │   ├── session.js        # Redis session manager
│   │   ├── textgrid.js       # TextGrid SMS API client
│   │   └── user.js           # MongoDB user/product service
│   └── models/
│       ├── User.js           # User schema (phone number)
│       └── SavedProduct.js   # Saved product schema
├── .env.example
├── package.json
└── README.md
```

## Chat history

Agent transcripts are stored in `chat-history/` so you can continue the same conversation on another computer. In a new Cursor chat, reference the transcript (e.g. `@chat-history/da23d4e0-e097-4e17-b47c-0c0a81892c22.jsonl`) and ask to continue from that conversation.

## Environment Variables

See `.env.example` for all required variables. Key ones:

- `TEXTGRID_ACCOUNT_SID` / `TEXTGRID_AUTH_TOKEN` — TextGrid API credentials
- `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` — Twilio API credentials
- `AMAZON_ACCESS_KEY` / `AMAZON_SECRET_KEY` / `AMAZON_PARTNER_TAG` — Amazon PA-API
- `OPENAI_API_KEY` — OpenAI API key
- `REDIS_URL` — Redis connection string
- `MONGODB_URI` — MongoDB connection string
- `BASE_URL` — Your public URL (ngrok in development)
