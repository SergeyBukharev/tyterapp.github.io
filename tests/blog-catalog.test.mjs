import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { readBlogCatalog } from "../scripts/blog-files.mjs";
import { articleVersion } from "../src/blog-content.js";
import { renderBlogMarkdown } from "../src/blog-markdown.js";

test("a new Markdown file appears first by date, with language fallback and safe rendering", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "tyter-blog-"));
  t.after(() => rm(directory, { recursive: true }));
  await writeFile(
    path.join(directory, "earlier.ru.md"),
    `---
title: Earlier article
category: cinema
date: 2026-11-01
---

Earlier text.
`,
  );
  await writeFile(
    path.join(directory, "release.en.md"),
    `---
title: New publication
category: release-notes
date: 2026-12-01
summary: Recent additions
---

## New features

<script>forbidden()</script>
`,
  );

  const entries = readBlogCatalog(directory);
  assert.deepEqual(
    entries.map(({ slug }) => slug),
    ["release", "earlier"],
  );
  const version = articleVersion(entries[0], "ru");
  assert.equal(version.title, "New publication");
  const rendered = renderBlogMarkdown(version.body);
  assert.match(rendered, /New features<\/h2>/);
  assert.doesNotMatch(rendered, /<script>/);
});
