const axios = require('axios');

const AIRTABLE_AUTHORIZE_URL = 'https://airtable.com/oauth2/v1/authorize';
const AIRTABLE_TOKEN_URL = 'https://airtable.com/oauth2/v1/token';
const AIRTABLE_API_BASE_URL = 'https://api.airtable.com/v0';

function buildAuthorizeUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.AIRTABLE_CLIENT_ID,
    redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
    response_type: 'code',
    scope: process.env.AIRTABLE_SCOPES || 'data.records:read data.records:write schema.bases:read',
    state,
  });
  return `${AIRTABLE_AUTHORIZE_URL}?${params.toString()}`;
}

async function exchangeCodeForToken(code) {
  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    client_id: process.env.AIRTABLE_CLIENT_ID,
    client_secret: process.env.AIRTABLE_CLIENT_SECRET,
    redirect_uri: process.env.AIRTABLE_REDIRECT_URI,
  });

  const res = await axios.post(AIRTABLE_TOKEN_URL, params.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  return res.data;
}

async function refreshAccessToken(refreshToken) {
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: process.env.AIRTABLE_CLIENT_ID,
    client_secret: process.env.AIRTABLE_CLIENT_SECRET,
  });

  const res = await axios.post(AIRTABLE_TOKEN_URL, params.toString(), {
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
  });

  return res.data;
}

function airtableClient(accessToken) {
  return axios.create({
    baseURL: AIRTABLE_API_BASE_URL,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  });
}

module.exports = {
  AIRTABLE_API_BASE_URL,
  buildAuthorizeUrl,
  exchangeCodeForToken,
  refreshAccessToken,
  airtableClient,
};


