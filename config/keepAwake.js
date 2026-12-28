// Render's free plan puts a server to sleep after 15 minutes without
// requests, and waking it can take a minute. Requesting our own public URL
// counts as traffic, so the server stays awake.
const PING_EVERY_MS = 10 * 60 * 1000;

const keepAwake = () => {
  // Set by Render itself; missing on a local machine, where nothing sleeps
  const url = process.env.RENDER_EXTERNAL_URL;

  if (!url) {
    return;
  }

  setInterval(async () => {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30000),
      });
      await response.text();
    } catch (error) {
      console.error("Keep-awake ping failed:", error.message);
    }
  }, PING_EVERY_MS);
};

module.exports = keepAwake;
