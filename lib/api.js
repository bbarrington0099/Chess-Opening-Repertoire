'use strict';

const BASE = 'https://api.chess.com/pub';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class ChessComApi {
  constructor({
    rateLimitMs = 1000,
    maxRetries = 8,
    userAgent = 'chess-repertoire/1.0',
  } = {}) {
    this.rateLimitMs = rateLimitMs;
    this.maxRetries = maxRetries;
    this.userAgent = userAgent;
    this.lastRequestTime = 0;
  }

  async _throttle() {
    const now = Date.now();
    const wait = this.lastRequestTime + this.rateLimitMs - now;
    if (wait > 0) await sleep(wait);
    this.lastRequestTime = Date.now();
  }

  async _request(url) {
    let lastErr;
    for (let attempt = 0; attempt < this.maxRetries; attempt++) {
      await this._throttle();
      try {
        const res = await fetch(url, {
          headers: {
            'User-Agent': this.userAgent,
            Accept: 'application/json',
          },
        });

        if (res.status === 429) {
          const retryAfter = res.headers.get('Retry-After');
          const waitMs = retryAfter
            ? parseInt(retryAfter, 10) * 1000
            : this.rateLimitMs * (attempt + 2);
          lastErr = new Error(`HTTP 429 rate limited; retrying in ${waitMs}ms`);
          await sleep(waitMs);
          continue;
        }

        if (!res.ok) {
          throw new Error(`HTTP ${res.status} ${res.statusText} for ${url}`);
        }

        return await res.json();
      } catch (err) {
        lastErr = err;
        if (attempt < this.maxRetries - 1) {
          await sleep(this.rateLimitMs * (attempt + 1));
        }
      }
    }
    throw lastErr;
  }

  async getArchives(username) {
    const data = await this._request(
      `${BASE}/player/${encodeURIComponent(username)}/games/archives`
    );
    if (!data || !Array.isArray(data.archives) || data.archives.length === 0) {
      throw new Error(
        `No archives found for username "${username}". Player may not exist or has no public games.`
      );
    }
    // newest first (URLs are /YYYY/MM, string sort works)
    return data.archives.slice().sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  }

  async fetchArchive(url) {
    return this._request(url);
  }
}

module.exports = { ChessComApi };
