// Refreshes data/stats.json from the GitHub GraphQL API.
// Uses GITHUB_TOKEN / GH_TOKEN or the logged-in `gh` CLI token.
import { readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const root = new URL('..', import.meta.url);
const config = JSON.parse(await readFile(new URL('data/config.json', root), 'utf8'));
const user = config.user;

let token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
if (!token) {
  try {
    token = execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
  } catch { /* no gh auth */ }
}
if (!token) {
  console.error('fetch: no GITHUB_TOKEN and no gh login; keeping existing stats');
  process.exit(0);
}

const headers = {
  authorization: `bearer ${token}`,
  'user-agent': 'kuddev-profile-refresh',
};

async function gql(query, variables = {}, { allowNotFound = false } = {}) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers,
    body: JSON.stringify({ query, variables }),
  });
  const body = await r.json();
  const errors = body.errors ?? [];
  const onlyNotFound = errors.every((e) => e.type === 'NOT_FOUND');
  if (!r.ok || (errors.length > 0 && !(allowNotFound && onlyNotFound))) {
    throw new Error(`GraphQL: ${JSON.stringify(body.errors ?? body)}`);
  }
  return body.data;
}

const named = new Set();
if (config.flagship?.repo) named.add(config.flagship.repo);
for (const e of config.ecosystem ?? []) if (e.repo) named.add(e.repo);
for (const s of config.sections ?? []) {
  if (s.featured?.repo) named.add(s.featured.repo);
  for (const w of s.works ?? []) if (w.repo) named.add(w.repo);
}

try {
  const me = await gql(`query($login: String!) {
    user(login: $login) {
      followers { totalCount }
      repositories(ownerAffiliations: OWNER, isFork: false, first: 100, privacy: PUBLIC) {
        totalCount
        nodes { stargazerCount }
      }
      contributionsCollection {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays { date contributionCount }
          }
        }
      }
    }
  }`, { login: user });

  const names = [...named];
  const fields = names.map((full, i) => {
    const [owner, name] = full.split('/');
    return `r${i}: repository(owner: ${JSON.stringify(owner)}, name: ${JSON.stringify(name)}) {
      nameWithOwner stargazerCount forkCount primaryLanguage { name }
      latestRelease { tagName publishedAt }
    }`;
  });
  const repos = names.length
    ? await gql(`query { ${fields.join('\n')} }`, {}, { allowNotFound: true })
    : {};

  const statsPath = new URL('data/stats.json', root);
  let before = '';
  try { before = await readFile(statsPath, 'utf8'); } catch { /* first run */ }
  const previous = before ? JSON.parse(before) : { repoStats: {} };

  const u = me.user;
  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays);
  const repoStats = {};
  for (const [i, full] of names.entries()) {
    const r = repos[`r${i}`];
    if (!r) {
      if (previous.repoStats?.[full]) repoStats[full] = previous.repoStats[full];
      continue;
    }
    repoStats[r.nameWithOwner] = {
      stars: r.stargazerCount,
      forks: r.forkCount,
      language: r.primaryLanguage?.name ?? null,
      release: r.latestRelease
        ? { tag: r.latestRelease.tagName, at: r.latestRelease.publishedAt.slice(0, 10) }
        : null,
    };
  }

  const stats = {
    fetchedAt: new Date().toISOString(),
    followers: u.followers.totalCount,
    repos: u.repositories.totalCount,
    stars: u.repositories.nodes.reduce((sum, r) => sum + r.stargazerCount, 0),
    contributions: u.contributionsCollection.contributionCalendar.totalContributions,
    days: days.map((d) => [d.date, d.contributionCount]),
    repoStats,
  };

  const json = JSON.stringify(stats, null, 1).replace(
    /\[\n\s+"(\d{4}-\d\d-\d\d)",\n\s+(\d+)\n\s+\]/g,
    '["$1", $2]',
  );
  const strip = (text) => text.replace(/"fetchedAt": "[^"]*",/, '');
  if (strip(before) === strip(`${json}\n`)) {
    console.log('fetch: no change');
    process.exit(0);
  }
  await writeFile(statsPath, `${json}\n`);
  console.log(`fetch: ${stats.stars} stars, ${stats.repos} repos, ${stats.contributions} contributions`);
} catch (err) {
  console.error(`fetch: ${err.message}; keeping existing stats`);
}
