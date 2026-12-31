#!/usr/bin/env node
/**
 * Static builder for iwilllearn.
 *
 *   node build.mjs           build pages, compile Java, run checked SQL
 *   node build.mjs --draft   allow Java Core chapters that are still missing
 *   node build.mjs --no-java skip javac and the SQLite SQL checker
 *
 * Source markdown lives in content/. Generated HTML is written next to
 * this script and is what GitHub Pages serves. Re-run after adding a post
 * or a chapter, then commit both the markdown and the generated pages.
 */

import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { checkFoodOrder, checkJava, checkJs, checkSql, checkSyntax, ensureH2, ensureSlf4j, javaJobsFrom, jsJobsFrom, needsActuatorCode, needsJpaCode, needsSecurityCode, needsTestCode, parseSimpleYaml, springJpaClasspath, springLibraryClasspath, springProfileClasspath, springTestClasspath, sqlJobsFrom, syntaxJobsFrom } from "./tools/build/code-verifier.mjs";
import { DRAFT, ROOT, SKIP_JAVA, SRC } from "./tools/build/config.mjs";
import { codeKindOf, duplicateCompanyCards, hasRunnableCode, validateChapter } from "./tools/build/content-lint.mjs";
import { parseBlocks, parseFrontMatter } from "./tools/build/markdown.mjs";
import { assignIds, cleanGenerated, courseStatus, headingsOf, loadChapter, loadPosts, loadSyllabus, missingSitemapFiles, oneTrackSidebar, plainText, renderBlogIndex, renderChapter, renderCourseIndex, renderCram, renderFeed, renderGd, renderHome, renderLabs, renderPost, renderSearch, renderSection, renderSitemap, renderTournament, renderVisualIndex, renderVisualPage, seoReport, sitemapPaths, trackNav, withSidebar, wordCount, writePage } from "./tools/build/renderer.mjs";
import { buildTournamentBank } from "./tools/build/tournament-bank.mjs";
import { VISUALS } from "./tools/build/visuals.mjs";
import { checkSearchRanking, generatedVisualErrors, localLinkErrors } from "./tools/build/search.mjs";

async function main() {
  const syllabus = loadSyllabus();
  const errors = [];
  const sections = syllabus.sections.map((section) => {
    const chapters = section.chapters.map((spec) => {
      if (spec.status === "soon") {
        return {
          ...spec,
          written: false,
          runnable: false,
          enTitle: spec.titleEn || spec.title,
          summaryEn: spec.summaryEn || spec.summary,
          url: `course/${section.id}/${spec.slug}/`,
        };
      }
      let loaded = null;
      try {
        loaded = loadChapter(section, spec);
      } catch (error) {
        errors.push(error.message);
        return { ...spec, written: false, summary: spec.summary };
      }
      if (!loaded) {
        return {
          ...spec,
          written: false,
          enTitle: spec.titleEn || spec.title,
          summaryEn: spec.summaryEn || spec.summary,
          summary: spec.summary,
          url: `course/${section.id}/${spec.slug}/`,
        };
      }
      const where = path.relative(ROOT, loaded.full);
      if (loaded.data.slug && loaded.data.slug !== loaded.fromName) {
        errors.push(`${where}: slug "${loaded.data.slug}" does not match filename`);
      }
      if (loaded.data.section && loaded.data.section !== section.id) {
        errors.push(`${where}: section must be ${section.id}`);
      }
      if (!loaded.data.title || !loaded.data.description) {
        errors.push(`${where}: title and description are required`);
      }
      let blocks = [];
      try {
        blocks = parseBlocks(loaded.body);
        assignIds(blocks);
      } catch (error) {
        errors.push(`${where}: ${error.message}`);
      }
      const codeKind = codeKindOf(loaded.data);
      for (const problem of validateChapter(where, blocks, codeKind, "hi", String(loaded.data.template || ""), loaded.data)) errors.push(`${where}: ${problem}`);
      const enFull = loaded.full.replace(/\.md$/, ".en.md");
      let enTitle = spec.title;
      let enDescription = spec.summaryEn || spec.summary;
      let enBlocks = null;
      let enInterview = null;
      let enWords = 0;
      const needsEnglish = !DRAFT;
      if (!fs.existsSync(enFull)) {
        if (needsEnglish && !DRAFT) errors.push(`${where}: missing English file ${path.basename(enFull)}`);
      } else {
        let enParsed;
        try {
          enParsed = parseFrontMatter(fs.readFileSync(enFull, "utf8"));
          enBlocks = parseBlocks(enParsed.body);
          assignIds(enBlocks, "en");
        } catch (error) {
          errors.push(`${path.relative(ROOT, enFull)}: ${error.message}`);
        }
        if (enParsed) {
          if (enParsed.data.slug && enParsed.data.slug !== spec.slug) {
            errors.push(`${path.relative(ROOT, enFull)}: slug must be ${spec.slug}`);
          }
          if (!enParsed.data.title || !enParsed.data.description) {
            errors.push(`${path.relative(ROOT, enFull)}: title and description are required`);
          }
          enTitle = String(enParsed.data.title || spec.title);
          enInterview = enParsed.data.interview || null;
          if (Boolean(loaded.data.interview) !== Boolean(enInterview)) {
            errors.push(`${where}: interview front matter must be present in both language files or neither`);
          }
          enDescription = String(enParsed.data.description || enDescription);
          if (enBlocks) {
            for (const problem of validateChapter(path.relative(ROOT, enFull), enBlocks, codeKind, "en", String(enParsed.data.template || loaded.data.template || ""), enParsed.data)) {
              errors.push(`${path.relative(ROOT, enFull)}: ${problem}`);
            }
            enWords = wordCount(plainText(enBlocks.filter((block) => block.type !== "code"), { skipCompanyHi: true }));
          }
        }
      }
      assignIds(blocks, "hi");
      return {
        ...spec,
        written: true,
        runnable: hasRunnableCode(blocks),
        title: String(loaded.data.title || spec.title),
        description: String(loaded.data.description || spec.summary),
        enTitle,
        enDescription,
        tags: loaded.data.tags,
        interview: loaded.data.interview || null,
        enInterview,
        blocks,
        enBlocks,
        words: wordCount(plainText(blocks.filter((block) => block.type !== "code"))),
        enWords,
        where,
        url: `course/${section.id}/${spec.slug}/`,
        slug: spec.slug,
        codeKind,
      };
    });
    return { ...section, chapters };
  });

  let posts = [];
  try {
    posts = loadPosts();
  } catch (error) {
    errors.push(error.message);
  }

  const javaCore = sections.find((section) => section.id === "java-core");
  if (!DRAFT && javaCore) {
    for (const chapter of javaCore.chapters) {
      if (chapter.status === "soon") continue;
      if (!chapter.written) errors.push(`java-core/${chapter.slug}.md is missing`);
    }
  }

  const jobs = [];
  for (const section of sections) {
    for (const chapter of section.chapters) {
      if (!chapter.written || chapter.codeKind !== "java") continue;
      const seenJob = new Set();
      for (const source of [chapter.blocks, chapter.enBlocks]) {
        if (!source) continue;
        for (const job of javaJobsFrom(source)) {
          const key = `${job.filename}\0${job.code}\0${job.run}\0${job.expected || ""}\0${job.stdin || ""}\0${(job.args || []).join("\0")}`;
          if (seenJob.has(key)) continue;
          seenJob.add(key);
          jobs.push({ ...job, where: chapter.where });
        }
      }
    }
  }

  const sqlJobs = [];
  for (const section of sections) {
    for (const chapter of section.chapters) {
      if (!chapter.written) continue;
      const seenSql = new Set();
      for (const source of [chapter.blocks, chapter.enBlocks]) {
        if (!source) continue;
        for (const job of sqlJobsFrom(source)) {
          const key = `${job.code}\0${job.expected}`;
          if (seenSql.has(key)) continue;
          seenSql.add(key);
          sqlJobs.push({ ...job, where: chapter.where });
        }
      }
    }
  }

  const scriptJobs = [];
  const syntaxJobs = [];
  for (const section of sections) {
    for (const chapter of section.chapters) {
      if (!chapter.written) continue;
      const seenJs = new Set();
      const seenSyntax = new Set();
      for (const source of [chapter.blocks, chapter.enBlocks]) {
        if (!source) continue;
        if (chapter.codeKind === "js") {
          for (const job of jsJobsFrom(source)) {
            const key = `${job.filename}\0${job.code}\0${job.run}\0${job.expected || ""}`;
            if (seenJs.has(key)) continue;
            seenJs.add(key);
            scriptJobs.push({ ...job, where: chapter.where });
          }
        }
        for (const job of syntaxJobsFrom(source)) {
          const key = `${job.kind}\0${job.text}`;
          if (seenSyntax.has(key)) continue;
          seenSyntax.add(key);
          syntaxJobs.push({ ...job, where: chapter.where });
        }
      }
    }
  }

  if (!errors.length && !SKIP_JAVA) {
    await ensureH2();
    await ensureSlf4j();
    const needsSpring = jobs.some((job) => /org\.springframework/.test(job.code) && !needsJpaCode(job.code) && !needsTestCode(job.code) && !needsSecurityCode(job.code) && !needsActuatorCode(job.code));
    const needsJpa = jobs.some((job) => needsJpaCode(job.code));
    const needsTest = jobs.some((job) => needsTestCode(job.code));
    const needsSecurity = jobs.some((job) => needsSecurityCode(job.code) && !needsActuatorCode(job.code));
    const needsActuator = jobs.some((job) => needsActuatorCode(job.code) && !needsSecurityCode(job.code));
    const needsService = jobs.some((job) => needsSecurityCode(job.code) && needsActuatorCode(job.code));
    let springCp = "";
    let jpaCp = "";
    let testCp = "";
    let securityCp = "";
    let actuatorCp = "";
    let serviceCp = "";
    if (needsSpring) {
      try {
        springCp = await springLibraryClasspath();
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (needsJpa || needsTest) {
      try {
        jpaCp = await springJpaClasspath();
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (needsTest && jpaCp) {
      try {
        testCp = await springTestClasspath();
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (needsSecurity) {
      try {
        securityCp = await springProfileClasspath(["security"], "JwtGateTest");
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (needsActuator) {
      try {
        actuatorCp = await springProfileClasspath(["actuator"], "HealthUpTest");
      } catch (error) {
        errors.push(error.message);
      }
    }
    if (needsService) {
      try {
        serviceCp = await springProfileClasspath(["security", "actuator"], "LibraryWallTest");
      } catch (error) {
        errors.push(error.message);
      }
    }
    const javaReady = (springCp || !needsSpring) && (jpaCp || !needsJpa) && (testCp || !needsTest)
      && (securityCp || !needsSecurity) && (actuatorCp || !needsActuator) && (serviceCp || !needsService);
    const javaErrors = javaReady
      ? await checkJava(jobs, springCp, jpaCp, testCp, securityCp, actuatorCp, serviceCp)
      : [];
    errors.push(...await checkFoodOrder());
    errors.push(...javaErrors);
    const sqlErrors = await checkSql(sqlJobs);
    errors.push(...sqlErrors);
    const jsErrors = await checkJs(scriptJobs);
    errors.push(...jsErrors);
    errors.push(...checkSyntax(syntaxJobs));
  }

  errors.push(...duplicateCompanyCards(sections));

  if (errors.length) {
    console.error(`Learn site build failed (${errors.length}):\n`);
    for (const error of errors) console.error(`- ${error}\n`);
    process.exit(1);
  }

  if (process.argv.includes("--validate-only")) {
    console.log("Validation passed (no files written).");
    process.exit(0);
  }

  // Zero-Lie badge data: per-chapter counts from the exact job lists the
  // full CI build checks (deduped across hi/en above). tsx fences are real
  // Next.js code CI never executes, so they count as concept-model.
  {
    const isConcept = (code) => /\/\/\s*concept-model\b/.test(code);
    const byWhere = new Map();
    const bump = (where, key) => {
      if (!byWhere.has(where)) byWhere.set(where, {});
      const entry = byWhere.get(where);
      entry[key] = (entry[key] || 0) + 1;
    };
    for (const job of jobs) {
      if (isConcept(job.code)) bump(job.where, "concept");
      else if (job.run) bump(job.where, "java");
      else bump(job.where, "javaCompiled");
    }
    for (const job of sqlJobs) bump(job.where, "sql");
    for (const job of scriptJobs) {
      if (isConcept(job.code)) bump(job.where, "concept");
      else if (job.run) bump(job.where, job.lang === "ts" ? "ts" : "js");
    }
    for (const job of syntaxJobs) bump(job.where, job.kind);
    for (const section of sections) {
      for (const chapter of section.chapters) {
        if (!chapter.written) continue;
        const seenTsx = new Set();
        const countTsx = (blocks) => {
          for (const block of blocks || []) {
            if (block.type === "code" && block.lang === "tsx" && !seenTsx.has(block.text)) {
              seenTsx.add(block.text);
              bump(chapter.where, "concept");
            }
          }
        };
        countTsx(chapter.blocks);
        countTsx(chapter.enBlocks);
        chapter.verified = byWhere.get(chapter.where) || {};
      }
    }
  }

  cleanGenerated();
  fs.cpSync(SRC, path.join(ROOT, "assets"), { recursive: true });

  const totalChapters = sections.reduce((sum, section) => sum + section.chapters.length, 0);
  const homeStats = {
    chapters: totalChapters,
    codeFiles: jobs.length,
    courses: sections.length,
  };
  writePage("index.html", renderHome(sections, posts, homeStats));
  writePage("blog/index.html", withSidebar(renderBlogIndex(posts), trackNav(sections, 1)));
  posts.forEach((post, index) => {
    writePage(`blog/${post.slug}/index.html`, withSidebar(renderPost(post, posts, index), trackNav(sections, 2)));
  });
  writePage("blog/feed.xml", renderFeed(posts));
  writePage("course/index.html", withSidebar(renderCourseIndex(sections), trackNav(sections, 1)));
  writePage("search/index.html", withSidebar(renderSearch(), trackNav(sections, 1)));
  writePage("cram/index.html", withSidebar(renderCram(), trackNav(sections, 1)));
  writePage("labs/index.html", withSidebar(renderLabs(), trackNav(sections, 1)));
  writePage("visual/index.html", withSidebar(renderVisualIndex(), trackNav(sections, 1)));
  VISUALS.forEach((v, idx) => {
    writePage(`visual/${v.slug}/index.html`, withSidebar(renderVisualPage(v, idx), trackNav(sections, 2)));
  });
  writePage("tournament/index.html", withSidebar(renderTournament(), trackNav(sections, 1)));
  writePage("gd/index.html", withSidebar(renderGd(), trackNav(sections, 1)));
  buildTournamentBank(sections);
  fs.copyFileSync(path.join(ROOT, "tournament-bank.json"), path.join(ROOT, "api", "src", "main", "resources", "tournament-bank.json"));

  for (const section of sections) {
    const page = withSidebar(renderSection(section), oneTrackSidebar(sections, 2, section.trackId, section.id, ""));
    writePage(`course/${section.id}/index.html`, page);
    section.chapters.forEach((chapter, index) => {
      if (!chapter.written) return;
      const html = withSidebar(
        renderChapter(section, chapter, index),
        oneTrackSidebar(sections, 3, section.trackId, section.id, chapter.slug),
      );
      writePage(`course/${section.id}/${chapter.slug}/index.html`, html);
    });
  }

  const clip = (value, max = 180) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
  const searchIndex = [];
  for (const post of posts) {
    searchIndex.push({
      title: post.title,
      url: `blog/${post.slug}/`,
      kind: "Blog",
      section: "",
      tags: post.tags,
      summary: clip(post.description),
      summaryEn: clip(post.enDescription || post.description),
      titleEn: post.enTitle || post.title,
      headings: "",
      headingsEn: "",
    });
  }
  for (const section of sections) {
    if (courseStatus(section) === "soon") continue;
    searchIndex.push({
      title: section.title,
      titleEn: section.title,
      url: `course/${section.id}/`,
      kind: "Section",
      section: section.title,
      tags: [],
      summary: clip(section.blurb),
      summaryEn: clip(section.blurbEn || section.blurb),
      headings: "",
      headingsEn: "",
    });
    for (const chapter of section.chapters) {
      if (!chapter.written) continue;
      searchIndex.push({
        title: chapter.title,
        url: chapter.url,
        kind: "Chapter",
        section: section.title,
        tags: chapter.tags || [],
        summary: clip(chapter.description),
        summaryEn: clip(chapter.enDescription || chapter.description),
        titleEn: chapter.enTitle || chapter.title,
        headings: clip(headingsOf(chapter.blocks), 400),
        headingsEn: clip(headingsOf(chapter.enBlocks || chapter.blocks), 400),
      });
    }
  }
  const searchJson = `${JSON.stringify(searchIndex)}\n`;
  if (Buffer.byteLength(searchJson) > 900000) {
    errors.push(`search index is ${Buffer.byteLength(searchJson)} bytes; keep it under 900000`);
  }
  fs.writeFileSync(path.join(ROOT, "search-index.json"), searchJson);
  const searchErrors = checkSearchRanking(searchIndex);
  if (searchErrors.length) {
    console.error(`Learn site build failed (${searchErrors.length} search checks):\n`);
    for (const error of searchErrors) console.error(`- ${error}\n`);
    process.exit(1);
  }

  const linkErrors = localLinkErrors();
  if (linkErrors.length) {
    console.error(`Learn site build failed (${linkErrors.length} broken links):\n`);
    for (const error of linkErrors) console.error(`- ${error}\n`);
    process.exit(1);
  }

  const visualErrors = generatedVisualErrors();
  if (visualErrors.length) {
    console.error(`Learn site build failed (${visualErrors.length} visual policy):\n`);
    for (const error of visualErrors) console.error(`- ${error}\n`);
    process.exit(1);
  }

  const sitemap = sitemapPaths(sections, posts);
  const seo = seoReport(sections, sitemap);
  if (seo.errors.length) {
    console.error(`Learn site build failed (${seo.errors.length} SEO checks):\n`);
    for (const error of seo.errors.slice(0, 40)) console.error(`- ${error}\n`);
    process.exit(1);
  }
  const sitemapMissing = missingSitemapFiles(sitemap);
  if (sitemapMissing.length) {
    console.error(`Learn site build failed (${sitemapMissing.length} sitemap URLs without a page):\n`);
    for (const item of sitemapMissing) console.error(`- ${item}\n`);
    process.exit(1);
  }
  fs.writeFileSync(path.join(ROOT, "sitemap.xml"), renderSitemap(sitemap));

  const ready = sections.reduce((sum, section) => sum + section.chapters.filter((chapter) => chapter.written).length, 0);
  const runnableChapters = sections.reduce((sum, section) => sum + section.chapters.filter((chapter) => chapter.runnable).length, 0);
  const total = sections.reduce((sum, section) => sum + section.chapters.length, 0);
  const concept = (code) => /\/\/\s*concept-model\b/.test(code);
  const conceptJobs = jobs.filter((job) => concept(job.code));
  const verifiedJobs = jobs.filter((job) => job.run && !concept(job.code));
  const ran = jobs.filter((job) => job.run).length;
  const jsConcept = scriptJobs.filter((job) => concept(job.code));
  const jsVerified = scriptJobs.filter((job) => job.run && !concept(job.code));
  const yamlCount = syntaxJobs.filter((job) => job.kind === "yaml").length;
  const jsonCount = syntaxJobs.filter((job) => job.kind === "json").length;
  console.log(`Built learn site: ${posts.length} post(s), ${ready}/${total} chapters, ${runnableChapters} with runnable code, ${jobs.length} Java files (${ran} ran), ${verifiedJobs.length} verified, ${conceptJobs.length} concept-model, ${sqlJobs.length} SQL scripts, ${scriptJobs.length} JS files (${jsVerified.length} verified, ${jsConcept.length} concept-model), ${yamlCount} YAML, ${jsonCount} JSON, ${sitemap.length} sitemap URLs, ${seo.htmlCount} HTML pages, ${seo.noindexCount} noindex.`);
}

const invokedDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

export {
  parseBlocks,
  parseFrontMatter,
  validateChapter,
  codeKindOf,
  wordCount,
  plainText,
  parseSimpleYaml,
};
