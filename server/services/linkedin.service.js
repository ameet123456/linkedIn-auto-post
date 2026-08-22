const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const linkedinConfig = require('../config/linkedin');
const OAuthState = require('../models/OAuthState');

/**
 * Creates a random, single-use "state" value tied to the logged-in user,
 * stores it, and returns it. This protects the OAuth flow from CSRF and
 * lets the callback know which application user initiated the connection.
 */
async function createOAuthState(userId) {
  const state = uuidv4();
  await OAuthState.create({ state, user_id: userId });
  return state;
}

async function consumeOAuthState(state) {
  // findOneAndDelete is atomic — one lookup, deleted as soon as it's read,
  // same single-use guarantee the old SELECT-then-DELETE pair gave us.
  const row = await OAuthState.findOneAndDelete({ state });
  return row; // null if not found / already used
}

function buildAuthorizationUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: linkedinConfig.clientId,
    redirect_uri: linkedinConfig.redirectUri,
    state,
    scope: linkedinConfig.scopes,
  });
  return `${linkedinConfig.authorizationUrl}?${params.toString()}`;
}

async function exchangeCodeForToken(code) {
  const params = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: linkedinConfig.redirectUri,
    client_id: linkedinConfig.clientId,
    client_secret: linkedinConfig.clientSecret,
  });

  const { data } = await axios.post(linkedinConfig.tokenUrl, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  // data: { access_token, expires_in, refresh_token?, id_token, scope }
  return data;
}

/**
 * Exchanges a still-valid refresh_token for a new access_token. LinkedIn's
 * OpenID Connect implementation issues refresh tokens with a much longer
 * lifetime than access tokens (typically ~1 year vs ~60 days) as long as
 * the app has the "Sign In with LinkedIn using OpenID Connect" and
 * offline_access-equivalent product access — if the app/token combination
 * doesn't support refresh, LinkedIn returns an error here and the caller
 * (services/post.service.js doPublish) falls back to asking the user to
 * reconnect.
 */
async function refreshAccessToken(refreshToken) {
  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: linkedinConfig.clientId,
    client_secret: linkedinConfig.clientSecret,
  });

  const { data } = await axios.post(linkedinConfig.tokenUrl, params.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  });

  // Same shape as exchangeCodeForToken's response.
  return data;
}

async function fetchLinkedInProfile(accessToken) {
  const { data } = await axios.get(linkedinConfig.userInfoUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  // OpenID Connect userinfo shape:
  // { sub, name, given_name, family_name, email, email_verified, picture }
  return data;
}

function restHeaders(accessToken, extra = {}) {
  return {
    Authorization: `Bearer ${accessToken}`,
    'X-Restli-Protocol-Version': '2.0.0',
    'Linkedin-Version': linkedinConfig.apiVersion,
    ...extra,
  };
}

/**
 * Step 1 of image posting: register the upload and get back a one-time
 * uploadUrl plus the image URN that will later be referenced in the post.
 */
async function initializeImageUpload(accessToken, personUrn) {
  const { data } = await axios.post(
    linkedinConfig.imagesInitUrl,
    { initializeUploadRequest: { owner: personUrn } },
    { headers: restHeaders(accessToken, { 'Content-Type': 'application/json' }) }
  );
  return data.value; // { uploadUrl, image: 'urn:li:image:...' }
}

/**
 * Step 2 of image posting: PUT the raw image bytes to the one-time uploadUrl.
 */
async function uploadImageBinary(uploadUrl, accessToken, buffer) {
  await axios.put(uploadUrl, buffer, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/octet-stream',
    },
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });
}

/**
 * Step 3: create the actual post via the Posts API. If imageUrn is provided
 * the post includes that image; otherwise it's a plain text post.
 */
async function createPost(accessToken, personUrn, content, imageUrn) {
  const body = {
    author: personUrn,
    commentary: content,
    visibility: 'PUBLIC',
    distribution: {
      feedDistribution: 'MAIN_FEED',
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: 'PUBLISHED',
    isReshareDisabledByAuthor: false,
  };

  if (imageUrn) {
    body.content = { media: { id: imageUrn } };
  }

  const response = await axios.post(linkedinConfig.postsUrl, body, {
    headers: restHeaders(accessToken, { 'Content-Type': 'application/json' }),
    validateStatus: (status) => status === 201,
  });

  // The new post's URN is returned in the x-restli-id response header
  // (e.g. "urn:li:share:7181234567890123456"), not in the response body.
  const postUrn = response.headers['x-restli-id'] || response.headers['X-RestLi-Id'];
  return postUrn;
}

/**
 * The single orchestration function that actually talks to LinkedIn.
 * Given a member's access token + LinkedIn member id, post text (and an
 * optional local image file), and returns the LinkedIn post URN.
 */
async function publishToLinkedIn({ accessToken, linkedinId, content, imageAbsolutePath }) {
  const personUrn = `urn:li:person:${linkedinId}`;
  let imageUrn = null;

  if (imageAbsolutePath) {
    const fs = require('fs');
    const { uploadUrl, image } = await initializeImageUpload(accessToken, personUrn);
    const buffer = fs.readFileSync(imageAbsolutePath);
    await uploadImageBinary(uploadUrl, accessToken, buffer);
    imageUrn = image;
  }

  const postUrn = await createPost(accessToken, personUrn, content, imageUrn);
  return postUrn;
}

module.exports = {
  createOAuthState,
  consumeOAuthState,
  buildAuthorizationUrl,
  exchangeCodeForToken,
  refreshAccessToken,
  fetchLinkedInProfile,
  publishToLinkedIn,
};
