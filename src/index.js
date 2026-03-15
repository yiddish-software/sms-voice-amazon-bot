const express = require('express');
const mongoose = require('mongoose');
const config = require('./config');
const session = require('./services/session');
const smsHandler = require('./handlers/sms');
const voiceHandler = require('./handlers/voice');

const app = express();

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.post('/sms', smsHandler);

app.post('/voice', voiceHandler.incoming);
app.post('/voice/gather', voiceHandler.gather);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

async function start() {
  await session.connect();

  try {
    await mongoose.connect(config.mongodb.uri);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    console.log('Continuing without MongoDB - saved products will not work');
  }

  app.listen(config.port, () => {
    console.log(`Server running on port ${config.port}`);
    console.log(`SMS webhook:   ${config.baseUrl}/sms`);
    console.log(`Voice webhook: ${config.baseUrl}/voice`);
  });
}

start();
