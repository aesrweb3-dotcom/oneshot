const axios = require('axios');
const crypto = require('crypto');

const X_API_BASE = 'https://api.twitter.com/2';

// Generate OAuth2 authorization URL
function getAuthUrl(state) {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: process.env.X_CLIENT_ID,
    redirect_uri: process.env.X_CALLBACK_URL,
    scope: 'tweet.read users.read follows.read like.read offline.access',
    state: state,
    code_challenge: 'challenge',
    code_challenge_method: 'plain'
  });
  return `https://twitter.com/i/oauth2/authorize?${params.toString()}`;
}

// Exchange code for access token
async function exchangeCodeForToken(code) {
  const credentials = Buffer.from(`${process.env.X_CLIENT_ID}:${process.env.X_CLIENT_SECRET}`).toString('base64');
  
  const response = await axios.post('https://api.twitter.com/2/oauth2/token', 
    new URLSearchParams({
      code,
      grant_type: 'authorization_code',
      redirect_uri: process.env.X_CALLBACK_URL,
      code_verifier: 'challenge'
    }).toString(),
    {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': `Basic ${credentials}`
      }
    }
  );
  return response.data;
}

// Get the authenticated user's profile
async function getMyProfile(accessToken) {
  const response = await axios.get(`${X_API_BASE}/users/me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    params: { 'user.fields': 'id,username,name' }
  });
  return response.data.data;
}

// Check if user follows @1shot_inc
async function checkFollowing(accessToken, userId) {
  try {
    // Get 1shot_inc user ID first
    const targetResponse = await axios.get(`${X_API_BASE}/users/by/username/1shot_inc`, {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const targetId = targetResponse.data.data.id;

    // Check following list
    const response = await axios.get(`${X_API_BASE}/users/${userId}/following`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { max_results: 1000 }
    });

    const following = response.data.data || [];
    return following.some(u => u.id === targetId);
  } catch (e) {
    console.error('Follow check error:', e.response?.data || e.message);
    return false;
  }
}

// Check if user liked the tweet
async function checkLiked(accessToken, userId, tweetId) {
  try {
    const response = await axios.get(`${X_API_BASE}/users/${userId}/liked_tweets`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: { max_results: 100 }
    });

    const liked = response.data.data || [];
    return liked.some(t => t.id === tweetId);
  } catch (e) {
    console.error('Like check error:', e.response?.data || e.message);
    return false;
  }
}

// Check if user retweeted the tweet
async function checkRetweeted(accessToken, tweetId, userId) {
  try {
    const response = await axios.get(`${X_API_BASE}/tweets/${tweetId}/retweeted_by`, {
      headers: { Authorization: `Bearer ${process.env.X_CLIENT_SECRET}` },
      params: { max_results: 100 }
    });

    // Use app-level for this endpoint, fallback to user token
    const retweeters = response.data.data || [];
    return retweeters.some(u => u.id === userId);
  } catch (e) {
    // Try with user token
    try {
      const response2 = await axios.get(`${X_API_BASE}/tweets/${tweetId}/retweeted_by`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        params: { max_results: 100 }
      });
      const retweeters = response2.data.data || [];
      return retweeters.some(u => u.id === userId);
    } catch (e2) {
      console.error('Retweet check error:', e2.response?.data || e2.message);
      return false;
    }
  }
}

// Check if user replied to the tweet
async function checkReplied(accessToken, tweetId, userId) {
  try {
    const response = await axios.get(`${X_API_BASE}/tweets/search/recent`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      params: {
        query: `conversation_id:${tweetId} from:${userId}`,
        max_results: 10
      }
    });

    const replies = response.data.data || [];
    return replies.length > 0;
  } catch (e) {
    console.error('Reply check error:', e.response?.data || e.message);
    return false;
  }
}

// Extract tweet ID from URL
function extractTweetId(url) {
  const match = url.match(/status\/(\d+)/);
  return match ? match[1] : null;
}

// Run all checks
async function verifyEngagement(accessToken, userId, tweetId) {
  const [following, liked, retweeted, replied] = await Promise.all([
    checkFollowing(accessToken, userId),
    checkLiked(accessToken, userId, tweetId),
    checkRetweeted(accessToken, tweetId, userId),
    checkReplied(accessToken, tweetId, userId)
  ]);

  return { following, liked, retweeted, replied };
}

module.exports = {
  getAuthUrl,
  exchangeCodeForToken,
  getMyProfile,
  verifyEngagement,
  extractTweetId
};
