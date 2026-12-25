// GET /api/contributions — the last year of GitHub contributions, for the terrain on /projects.
// Runs as a Vercel serverless function so the token never reaches the browser.
// Needs GITHUB_TOKEN in the Vercel project's environment variables (a token with no extra
// permissions is enough: contribution counts are public). GITHUB_USER overrides the account.

const QUERY = `query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { firstDay contributionDays { contributionCount } }
      }
    }
  }
}`;

export function shapeCalendar(calendar) {
  return {
    total: calendar.totalContributions,
    weeks: calendar.weeks.map((w) => ({
      start: w.firstDay,
      days: w.contributionDays.map((d) => d.contributionCount),
    })),
  };
}

export default async function handler(req, res) {
  const token = process.env.GITHUB_TOKEN;
  const login = process.env.GITHUB_USER || '23f3000434';
  if (!token) {
    res.status(503).json({ error: 'GITHUB_TOKEN is not set' });
    return;
  }

  try {
    const r = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'portfolio-terrain',
      },
      body: JSON.stringify({ query: QUERY, variables: { login } }),
    });
    const body = await r.json();
    const calendar = body?.data?.user?.contributionsCollection?.contributionCalendar;
    if (!r.ok || !calendar) {
      res.status(502).json({ error: 'GitHub request failed' });
      return;
    }
    // Cached at Vercel's edge: GitHub is asked at most every 6 hours.
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    res.status(200).json(shapeCalendar(calendar));
  } catch {
    res.status(502).json({ error: 'GitHub request failed' });
  }
}
