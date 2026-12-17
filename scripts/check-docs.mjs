import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { posix as path } from "node:path";
import GithubSlugger from "github-slugger";
import { marked } from "marked";
import * as prettier from "prettier";

function parse(source) {
  const slugger = new GithubSlugger();
  const anchors = new Set();
  const links = [];
  marked.walkTokens(marked.lexer(source), (token) => {
    if (token.type === "heading") {
      anchors.add(slugger.slug(token.tokens.map((part) => part.text).join("")));
    }
    if (token.type === "link" || token.type === "image") links.push(token.href);
    if (token.type === "html") {
      for (const match of token.text.matchAll(/<a\s+id=["']([^"']+)["']/gi))
        anchors.add(match[1]);
    }
  });
  return { anchors, links, source };
}

function checkLink(file, href, files, docs) {
  if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(href)) return;
  let target, anchor;
  try {
    const [url, fragment = ""] = href.split("#");
    const name = decodeURIComponent(url.split("?")[0]);
    target = name
      ? path.join(name.startsWith("/") ? "." : path.dirname(file), name)
      : file;
    anchor = decodeURIComponent(fragment);
  } catch {
    return "invalid URL encoding";
  }
  if (directories.has(target.replace(/\/$/, ""))) return;
  if (!files.has(target)) return "missing target";
  if (anchor && docs.has(target) && !docs.get(target).anchors.has(anchor))
    return "missing heading";
  return { target };
}

const files = new Set(
  execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\0")
    .filter(existsSync),
);
const directories = new Set(["."]);
for (const file of files) {
  for (let dir = path.dirname(file); dir !== "."; dir = path.dirname(dir))
    directories.add(dir);
}
const docs = new Map();
const errors = [];
for (const file of files) {
  if (!/\.md$/i.test(file)) continue;
  const source = await readFile(file, "utf8");
  const config = await prettier.resolveConfig(file, { editorconfig: true });
  if (!(await prettier.check(source, { ...config, filepath: file })))
    errors.push(file + ': run pnpm exec prettier --write "' + file + '"');
  docs.set(file, parse(source));
}
const indexed = new Set();
for (const [file, { links }] of docs) {
  for (const href of links) {
    const result = checkLink(file, href, files, docs);
    if (typeof result === "string")
      errors.push(file + ": " + result + " (" + href + ")");
    else if (
      result &&
      file === path.join(path.dirname(result.target), "readme.md")
    )
      indexed.add(result.target);
  }
}
const status =
  /^Status: `(pending|in_progress|done)`(?: — \[PR #(\d+)\]\(https:\/\/github\.com\/manromero\/my-clinics\/pull\/\2\))?$/;
for (const [file, { source }] of docs) {
  if (!/^docs\/milestones\/[^/]+\/task .*\.md$/.test(file)) continue;
  const lines = source.split(/\r?\n/);
  if (
    !status.test(lines[2]) ||
    lines.filter((line) => /^Status:/i.test(line)).length !== 1
  )
    errors.push(
      file +
        ": expected one Status line below the title with pending, in_progress or done and an optional matching PR link",
    );
  if (!indexed.has(file))
    errors.push(file + ": missing link from milestone readme.md");
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    "PASS formatting, local links and task tracking (" +
      docs.size +
      " Markdown files)",
  );
}
