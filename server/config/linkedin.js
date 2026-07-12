// Central place for LinkedIn OAuth 2.0 / OpenID Connect configuration.
// LinkedIn's current consumer sign-in product is "Sign In with LinkedIn using
// OpenID Connect", which exposes the openid / profile / email scopes and a
// standard OIDC userinfo endpoint instead of the old /v2/me + /v2/emailAddress.

module.exports = {
  clientId: process.env.LINKEDIN_CLIENT_ID,
  clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
  redirectUri: process.env.LINKEDIN_REDIRECT_URI,
  // w_member_social is required to publish posts on a member's behalf.
  // Requires the "Share on LinkedIn" (Community Management API) product
  // to be added to the LinkedIn app, in addition to Sign In with LinkedIn.
  scopes: process.env.LINKEDIN_SCOPES || 'openid profile email w_member_social',

  authorizationUrl: 'https://www.linkedin.com/oauth/v2/authorization',
  tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
  userInfoUrl: 'https://api.linkedin.com/v2/userinfo',

  // Posts API (replaces the deprecated /v2/ugcPosts + /v2/shares endpoints)
  postsUrl: 'https://api.linkedin.com/rest/posts',
  imagesInitUrl: 'https://api.linkedin.com/rest/images?action=initializeUpload',
  // LinkedIn requires a "Linkedin-Version: YYYYMM" header on every /rest/* call.
  apiVersion: process.env.LINKEDIN_API_VERSION || '202505',
};
