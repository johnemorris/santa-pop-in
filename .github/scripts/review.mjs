// rabbit-lite v0.2: a lean AI pull request reviewer.
// Runs inside GitHub Actions on Node 20+. No dependencies.
// Still one LLM call per batch of files; the upgrades below add no extra calls.
//
// Env:
//   GITHUB_TOKEN        provided by Actions
//   GITHUB_REPOSITORY   owner/repo (provided)
//   GITHUB_EVENT_PATH   provided
//   LLM_PROVIDER        "gemini" (default, has a free tier), "anthropic" or "openai"
//   GEMINI_API_KEY / ANTHROPIC_API_KEY / OPENAI_API_KEY
//   LLM_MODEL           optional override
//   MAX_COMMENTS        optional, default 15
//   CONTEXT_CHARS       optional, full-file context budget, default 40000 (0 = off)
//   SKIP_LABEL          optional, default "skip-review"

import { readFileSync } from "node:fs";

const GH = "https://api.github.com";
const token = process.env.GITHUB_TOKEN;
const [owner, repo] = (process.env.GITHUB_REPOSITORY || "").split("/");
const provider = (process.env.LLM_PROVIDER || "gemini").toLowerCase();
const DEFAULT_MODEL = {
  gemini: "gemini-3.8-flash", // free tier; paid ~$0.75 in / $3.75 out per 1M tokens
  openai: "gpt-4.1",
  anthropic: "claude-sonnet-4-5",
};
const model = process.env.LLM_MODEL || DEFAULT_MODEL[provider];
const MAX_COMMENTS = Number(process.env.MAX_COMMENTS || 15);
const CONTEXT_CHARS = Number(process.env.CONTEXT_CHARS ?? 40_000);
const SKIP_LABEL = process.env.SKIP_LABEL || "skip-review";
const BATCH_CHARS = 60_000; // diff text per LLM call
const MAX_PATCH_CHARS = 25_000; // skip single files bigger than this
const MAX_CONTEXT_FILE_CHARS = 15_000; // only attach full files smaller than this
const RULES_FILE = ".rabbit-lite.md";
const MARKER = /<!-- rabbit-lite:sha=([0-9a-f]{7,40}) -->/;

const SKIP = [
  /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|Cargo\.lock|poetry\.lock|go\.sum)$/,
  /\.(png|jpe?g|gif|svg|ico|pdf|zip|woff2?|ttf|mp4|lock)$/i,
  /(^|\/)(dist|build|vendor|node_modules)\//,
  /\.min\.(js|css)$/,
];
const BOT_AUTHORS = /\[bot\]$|^dependabot|^renovate/i;

// ---------- GitHub helpers ----------
async function gh(path, opts = {}) {
  const res = await fetch(GH + path, {
    ...opts,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    const err = new Error(`GitHub ${res.status} ${path}: ${await res.text()}`);
    err.status = res.status;
    throw err;
  }
  if (res.status === 204) return null;
  return (opts.headers?.Accept || "").includes("raw") ? res.text() : res.json();
}

async function paginate(path) {
  const out = [];
  const sep = path.includes("?") ? "&" : "?";
  for (let page = 1; ; page++) {
    const batch = await gh(`${path}${sep}per_page=100&page=${page}`);
    out.push(...batch);
    if (batch.length < 100) return out;
  }
}

async function getRaw(path, ref) {
  try {
    return await gh(
      `/repos/${owner}/${repo}/contents/${encodeURIComponent(path).replace(/%2F/g, "/")}?ref=${ref}`,
      { headers: { Accept: "application/vnd.github.raw+json" } }
    );
  } catch {
    return null;
  }
}

// ---------- Diff parsing ----------
// Rewrites a unified-diff patch so every new-side line carries its line number,
// and returns the set of lines GitHub will accept a comment on (RIGHT side).
export function annotatePatch(patch) {
  const valid = new Set();
  const lines = [];
  let newLine = 0;
  for (const raw of patch.split("\n")) {
    const hunk = raw.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunk) {
      newLine = Number(hunk[1]);
      lines.push(raw);
      continue;
    }
    if (raw.startsWith("-")) {
      lines.push(`     ${raw}`);
    } else if (raw.startsWith("+") || raw.startsWith(" ")) {
      valid.add(newLine);
      lines.push(`${String(newLine).padStart(4)} ${raw}`);
      newLine++;
    } else if (raw.startsWith("\\")) {
      lines.push(raw); // "\ No newline at end of file"
    }
  }
  return { text: lines.join("\n"), valid };
}

// ---------- LLM ----------
const SYSTEM = `You are a senior engineer reviewing a pull request.
Report only real problems: bugs, security issues, data loss, race conditions,
broken error handling, wrong logic, and clear performance traps.
Do NOT comment on style, naming, formatting, or missing comments unless it causes a bug,
or unless the team rules below ask for it.
Each diff line is prefixed with its line number in the new file; removed lines have no number.
Full files may be included for context only: use them to understand the change, but only comment on numbered diff lines.
Prefer fewer, high-confidence comments. If nothing is wrong, return no comments.
When the fix is small, put the exact replacement code for that one line in "suggestion"
(the full corrected line, keeping its indentation); otherwise leave "suggestion" empty.
Reply with JSON only, no prose, in exactly this shape:
{"summary": "2-4 sentence overview of what the change does and its risk",
 "files": [{"path": "file path", "change": "one short line on what changed"}],
 "comments": [{"path": "file path", "line": 123, "severity": "critical|major|minor",
               "body": "what is wrong and how to fix it", "suggestion": ""}]}`;

async function callLLM(system, user) {
  if (provider === "gemini") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    for (let attempt = 0; attempt < 3; attempt++) {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "x-goog-api-key": process.env.GEMINI_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      });
      if (res.status === 429 && attempt < 2) {
        // free tier rate limit: wait and retry
        await new Promise((r) => setTimeout(r, 20_000 * (attempt + 1)));
        continue;
      }
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${await res.text()}`);
      const data = await res.json();
      return (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
    }
  }
  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
    return (await res.json()).choices[0].message.content;
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      max_tokens: 4096,
      system,
      messages: [{ role: "user", content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
  const data = await res.json();
  return data.content.map((c) => c.text || "").join("");
}

export function parseJSON(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < 0) return { summary: "", files: [], comments: [] };
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return { summary: "", files: [], comments: [] };
  }
}

// ---------- Incremental review ----------
// Finds the last commit rabbit-lite reviewed on this PR (stored in a hidden marker).
async function lastReviewedSha(prNumber) {
  const reviews = await paginate(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`);
  for (const r of reviews.reverse()) {
    const m = (r.body || "").match(MARKER);
    if (m) return m[1];
  }
  return null;
}

// Files changed since `since`, or null when we must fall back to the whole PR
// (first review, force-push, or rebase).
async function filesSince(since, head) {
  if (!since || since === head) return since === head ? [] : null;
  try {
    const cmp = await gh(`/repos/${owner}/${repo}/compare/${since}...${head}`);
    if (cmp.status !== "ahead") return null;
    return cmp.files || [];
  } catch {
    return null;
  }
}

// ---------- Main ----------
async function main() {
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const pr = event.pull_request;
  if (!pr) return console.log("Not a pull_request event; skipping.");
  if (pr.draft) return console.log("Draft PR; skipping.");
  if ((pr.labels || []).some((l) => l.name === SKIP_LABEL))
    return console.log(`Label "${SKIP_LABEL}" present; skipping.`);
  if (BOT_AUTHORS.test(pr.user?.login || ""))
    return console.log(`Bot author ${pr.user.login}; skipping.`);

  const head = pr.head.sha;
  const prFiles = await paginate(`/repos/${owner}/${repo}/pulls/${pr.number}/files`);

  // Lines GitHub accepts comments on, from the whole-PR diff.
  const prValid = new Map();
  for (const f of prFiles) if (f.patch) prValid.set(f.filename, annotatePatch(f.patch).valid);

  // Incremental: only review what changed since our last review.
  const since = await lastReviewedSha(pr.number);
  const delta = await filesSince(since, head);
  if (delta && delta.length === 0) return console.log("Already reviewed this commit.");
  const incremental = Array.isArray(delta);
  const prPaths = new Set(prFiles.map((f) => f.filename));
  const source = incremental ? delta.filter((f) => prPaths.has(f.filename)) : prFiles;

  const skipped = [];
  const reviewable = [];
  for (const f of source) {
    if (!f.patch || f.status === "removed" || SKIP.some((r) => r.test(f.filename))) {
      skipped.push(f.filename);
      continue;
    }
    if (f.patch.length > MAX_PATCH_CHARS) {
      skipped.push(`${f.filename} (too large)`);
      continue;
    }
    const { text, valid } = annotatePatch(f.patch);
    const ok = prValid.get(f.filename) || new Set();
    const commentable = new Set([...valid].filter((n) => ok.has(n)));
    reviewable.push({ path: f.filename, text, valid: commentable });
  }
  if (!reviewable.length) return console.log("Nothing reviewable.");

  // Team rules file, read from the PR's head so rule changes apply immediately.
  const rules = ((await getRaw(RULES_FILE, head)) || "").slice(0, 4000);
  const system = rules ? `${SYSTEM}\n\nTeam rules (follow these too):\n${rules}` : SYSTEM;

  // Full-file context for small changed files, within a fixed budget.
  let budget = CONTEXT_CHARS;
  for (const f of reviewable) {
    if (budget <= 0) break;
    const body = await getRaw(f.path, head);
    if (body && body.length <= MAX_CONTEXT_FILE_CHARS && body.length <= budget) {
      f.context = body;
      budget -= body.length;
    }
  }

  // Batch files so each LLM call stays under BATCH_CHARS (diff + context).
  const batches = [[]];
  let size = 0;
  for (const f of reviewable) {
    const cost = f.text.length + (f.context?.length || 0);
    if (size + cost > BATCH_CHARS && batches.at(-1).length) {
      batches.push([]);
      size = 0;
    }
    batches.at(-1).push(f);
    size += cost;
  }

  // Comments already posted by this bot, to avoid repeating them.
  const existing = await paginate(`/repos/${owner}/${repo}/pulls/${pr.number}/comments`);
  const seen = new Set(
    existing
      .filter((c) => (c.user?.login || "").endsWith("[bot]") && c.body?.includes("rabbit-lite"))
      .map((c) => `${c.path}:${c.line ?? c.original_line}`)
  );

  const header = `PR title: ${pr.title}\nPR description:\n${(pr.body || "(none)").slice(0, 3000)}\n\n`;
  const byPath = new Map(reviewable.map((f) => [f.path, f]));
  const summaries = [];
  const walkthrough = [];
  let comments = [];

  for (const batch of batches) {
    const parts = batch.map((f) => {
      let s = `### File: ${f.path}\n#### Diff\n${f.text}`;
      if (f.context) s += `\n#### Full file after change (context only)\n${f.context}`;
      return s;
    });
    const result = parseJSON(await callLLM(system, header + parts.join("\n\n")));
    if (result.summary) summaries.push(result.summary);
    for (const w of result.files || []) if (byPath.has(w.path) && w.change) walkthrough.push(w);
    for (const c of result.comments || []) {
      const f = byPath.get(c.path);
      const line = Number(c.line);
      if (!f || !f.valid.has(line) || !c.body) continue; // drop hallucinated locations
      if (seen.has(`${c.path}:${line}`)) continue; // already said it
      comments.push({ ...c, line });
    }
  }

  const rank = { critical: 0, major: 1, minor: 2 };
  comments.sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
  comments = comments.slice(0, MAX_COMMENTS);

  const icon = { critical: "🛑", major: "⚠️", minor: "💡" };
  const counts = ["critical", "major", "minor"]
    .map((s) => [s, comments.filter((c) => c.severity === s).length])
    .filter(([, n]) => n)
    .map(([s, n]) => `${icon[s]} ${n} ${s}`)
    .join(" · ");

  const table = walkthrough.length
    ? `\n\n<details><summary>Walkthrough (${walkthrough.length} files)</summary>\n\n| File | Change |\n|---|---|\n` +
      walkthrough.map((w) => `| \`${w.path}\` | ${String(w.change).replace(/\|/g, "\\|")} |`).join("\n") +
      `\n\n</details>`
    : "";

  const body =
    `### 🐇 rabbit-lite review${incremental ? " (new commits only)" : ""}\n\n` +
    `${summaries.join("\n\n") || "No summary."}\n\n` +
    `**${comments.length} comment(s)**${counts ? ` (${counts})` : ""} on ${reviewable.length} file(s)` +
    (skipped.length ? `, skipped ${skipped.length}: ${skipped.slice(0, 10).join(", ")}` : "") +
    table +
    `\n\n<sub>Model: ${model}${rules ? ` · rules: ${RULES_FILE}` : ""} · add label \`${SKIP_LABEL}\` to skip</sub>` +
    `\n<!-- rabbit-lite:sha=${head} -->`;

  await gh(`/repos/${owner}/${repo}/pulls/${pr.number}/reviews`, {
    method: "POST",
    body: JSON.stringify({
      commit_id: head,
      event: "COMMENT",
      body,
      comments: comments.map((c) => ({
        path: c.path,
        line: c.line,
        side: "RIGHT",
        body:
          `${icon[c.severity] || "💬"} **${c.severity || "note"}** · rabbit-lite\n\n${c.body}` +
          (c.suggestion ? `\n\n\`\`\`suggestion\n${c.suggestion}\n\`\`\`` : ""),
      })),
    }),
  });
  console.log(`Posted review with ${comments.length} comments.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
