require('dotenv').config();

module.exports = {
  port: parseInt(process.env.PORT, 10) || 3000,
  baseUrl: process.env.BASE_URL || 'http://localhost:3000',

  textgrid: {
    accountSid: process.env.TEXTGRID_ACCOUNT_SID,
    authToken: process.env.TEXTGRID_AUTH_TOKEN,
    phoneNumber: process.env.TEXTGRID_PHONE_NUMBER,
    webhookSecret: process.env.TEXTGRID_WEBHOOK_SECRET,
    baseUrl: 'https://api.textgrid.com/2010-04-01',
  },

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID,
    authToken: process.env.TWILIO_AUTH_TOKEN,
    phoneNumber: process.env.TWILIO_PHONE_NUMBER,
  },

  amazon: {
    accessKey: process.env.AMAZON_ACCESS_KEY,
    secretKey: process.env.AMAZON_SECRET_KEY,
    partnerTag: process.env.AMAZON_PARTNER_TAG,
    host: process.env.AMAZON_HOST || 'webservices.amazon.com',
    region: process.env.AMAZON_REGION || 'us-east-1',
  },

  openai: {
    apiKey: process.env.OPENAI_API_KEY,
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  mongodb: {
    uri: process.env.MONGODB_URI,
  },

  defaults: {
    resultCount: 5,
    sessionTtlSeconds: 1800, // 30 minutes
  },
};
