
const fs = require("node:fs");
const path = require("node:path");

const token = process.env.PROFILE_TOKEN;
const username = process.env.GITHUB_USERNAME;

if (!token || !username) {
  throw new Error("PROFILE_TOKEN and GITHUB_USERNAME are required.");
}

const now = new Date();
const year = now.getUTCFullYear();

const from = `${year}-01-01T00:00:00Z`;
const to = now.toISOString();

const query = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        contributionCalendar {
          totalContributions
        }
        totalCommitContributions
        totalIssueContributions
        totalPullRequestContributions
        totalPullRequestReviewContributions
      }
    }
  }
`;

async function main() {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: {
        login: username,
        from,
        to,
      },
    }),
  });

  const result = await response.json();

  if (!response.ok || result.errors || !result.data?.user) {
    throw new Error(
      JSON.stringify(result.errors || result, null, 2)
    );
  }

  const data = result.data.user.contributionsCollection;
  const total = data.contributionCalendar.totalContributions;

  const metrics = [
    ["Commits", data.totalCommitContributions],
    ["Pull requests", data.totalPullRequestContributions],
    ["Issues", data.totalIssueContributions],
    ["Code reviews", data.totalPullRequestReviewContributions],
  ];

  const rows = metrics.map(([label, value], index) => {
    const y = 104 + index * 23;

    return `
      <text x="38" y="${y}" class="label">${label}</text>
      <text x="420" y="${y}" class="value" text-anchor="end">${value.toLocaleString("en-US")}</text>
    `;
  }).join("");

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="460" height="205" viewBox="0 0 460 205">
    <style>
      .title { font: 600 17px Arial, sans-serif; fill: #60A5FA; }
      .number { font: 700 34px Arial, sans-serif; fill: #22D3EE; }
      .subtitle { font: 12px Arial, sans-serif; fill: #94A3B8; }
      .label { font: 13px Arial, sans-serif; fill: #C9D7E8; }
      .value { font: 600 13px Arial, sans-serif; fill: #E2E8F0; }
    </style>

    <text x="24" y="30" class="title">${year} GitHub Contributions</text>
    <text x="24" y="76" class="number">${total.toLocaleString("en-US")}</text>
    <text x="165" y="75" class="subtitle">Total contributions</text>

    ${rows}

    <text x="24" y="192" class="subtitle">
      Updated ${now.toISOString().slice(0, 10)}
    </text>
  </svg>
  `;

  const output = path.join(
    process.cwd(),
    "profile",
    `contributions-${year}.svg`
  );

  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, svg.trim());

  console.log(`Generated ${output}`);
  console.log(`${year} total contributions: ${total}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
