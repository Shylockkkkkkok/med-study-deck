#!/usr/bin/env node
// Validate, audit, and build a medical study deck. Node.js 18+, no dependencies.
//
// Usage:
//   node deck.mjs audit <deck.json>
//   node deck.mjs build <deck.json> <output.html>
//
// The Python scripts in this directory do the same work and stay available as a
// fallback when Node.js is not installed.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const IMAGE_TYPES = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};
const DECK_MARKER = "<!-- STUDY_DECK_DATA -->";
const HERE = path.dirname(fileURLToPath(import.meta.url));

class DeckError extends Error {}

function fail(message) {
  throw new DeckError(message);
}

export function normalized(text) {
  return text.normalize("NFKC").toLowerCase().split(/\s+/).filter(Boolean).join(" ");
}

function requireObject(value, location) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${location} must be an object`);
  }
}

function requireText(obj, key, location) {
  const value = obj[key];
  if (typeof value !== "string" || !value.trim()) {
    fail(`${location}.${key} must be nonempty text`);
  }
  obj[key] = value.trim();
}

function optionalText(obj, key, location) {
  if (key in obj) requireText(obj, key, location);
}

function isInside(root, target) {
  const relative = path.relative(root, target);
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function embedImage(item, root, location) {
  if (!("image" in item)) return;
  const image = item.image;
  location += ".image";
  requireObject(image, location);
  requireText(image, "file", location);
  requireText(image, "alt", location);
  const side = image.side ?? "prompt";
  if (side !== "prompt" && side !== "answer") {
    fail(`${location}.side must be prompt or answer`);
  }
  const relativePath = path.isAbsolute(image.file) ? null : path.resolve(root, image.file);
  const mime = relativePath ? IMAGE_TYPES[path.extname(relativePath).toLowerCase()] : undefined;
  if (!relativePath || !isInside(root, relativePath) || !mime) {
    fail(`${location}.file must point to a supported image inside the JSON directory`);
  }
  const data = readFileSync(relativePath).toString("base64");
  item.image = { src: `data:${mime};base64,${data}`, alt: image.alt, side };
}

function validateQuestion(item, location) {
  const kind = item.type;
  requireText(item, "explanation", location);
  if (kind === "short") {
    requireText(item, "answer", location);
    return;
  }
  if (kind !== "single" && kind !== "multiple") {
    fail(`${location}.type must be single, multiple, or short`);
  }
  const options = item.options;
  if (!Array.isArray(options) || options.length < 2 || options.length > 8) {
    fail(`${location}.options must contain 2–8 options`);
  }
  const distinct = new Set();
  let correctCount = 0;
  options.forEach((option, index) => {
    const optionLocation = `${location}.options[${index + 1}]`;
    requireObject(option, optionLocation);
    requireText(option, "text", optionLocation);
    optionalText(option, "reason", optionLocation);
    if (typeof option.correct !== "boolean") {
      fail(`${optionLocation}.correct must be true or false`);
    }
    if (option.correct) correctCount += 1;
    distinct.add(normalized(option.text));
  });
  if (distinct.size !== options.length) {
    fail(`${location} contains duplicate options`);
  }
  if ((kind === "single" && correctCount !== 1) || (kind === "multiple" && correctCount < 2)) {
    fail(`${location} has an invalid number of correct options`);
  }
}

export function validateDeck(deck, root) {
  requireObject(deck, "deck");
  requireText(deck, "title", "deck");
  for (const group of ["cards", "questions"]) {
    const items = deck[group];
    if (!Array.isArray(items) || !items.length) {
      fail(`deck.${group} must contain at least one entry`);
    }
    const seen = new Set();
    items.forEach((item, index) => {
      const location = `${group}[${index + 1}]`;
      requireObject(item, location);
      for (const field of ["topic", "prompt", "source"]) {
        requireText(item, field, location);
      }
      embedImage(item, root, location);
      const image = item.image ?? {};
      const promptImage = image.side === "prompt" ? image.src : null;
      const fingerprint = JSON.stringify([normalized(item.topic), normalized(item.prompt), promptImage]);
      if (seen.has(fingerprint)) {
        fail(`${location} repeats a prompt in the same topic`);
      }
      seen.add(fingerprint);
      if (group === "cards") {
        requireText(item, "answer", location);
        optionalText(item, "note", location);
      } else {
        validateQuestion(item, location);
      }
    });
  }
}

function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map((entry) => (entry === undefined ? "null" : stableStringify(entry))).join(",")}]`;
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function readDeck(source) {
  return JSON.parse(readFileSync(source, "utf8").replace(/^﻿/, ""));
}

function build(source, output) {
  const sourcePath = path.resolve(source);
  const outputPath = path.resolve(output);
  if (sourcePath === outputPath || path.extname(output).toLowerCase() !== ".html") {
    fail("Choose a separate .html output file");
  }
  const deck = readDeck(sourcePath);
  validateDeck(deck, path.dirname(sourcePath));
  const fingerprint = stableStringify(deck);
  deck.storageKey = "study-deck:" + createHash("sha256").update(fingerprint, "utf8").digest("hex").slice(0, 24);
  const content = JSON.stringify(deck).replaceAll("<", "\\u003c");
  const template = path.resolve(HERE, "..", "assets", "deck.html");
  const html = readFileSync(template, "utf8");
  if (html.split(DECK_MARKER).length - 1 !== 1 || outputPath === template) {
    fail("Choose an output separate from the original template");
  }
  writeFileSync(outputPath, html.replace(DECK_MARKER, content), "utf8");
  console.log(`${output} (${deck.cards.length} cards, ${deck.questions.length} questions)`);
}

const POSITION = /第.{1,28}?[页頁张張题題章节節]|(?:§|slide|page|p\.)\s*[\d一二三四五六七八九十]|¶\s*\d+|(?:题|題)\s*\d+/iu;
const PLACEHOLDER = /^(?:略|待补|待核|暂无|见解析|见上|同上|详见资料|todo|tbd|n?\/?a)[。.!！\s]*$/iu;
const OPTION_MARK = /(?:^|\n)\s*(?:【[^】]+】\s*)?(?:选项\s*)?([A-H])\s*(?:项|选项)?\s*(?:为\s*)?(不正确|不符合|正确|错误|符合|对|错)/giu;
const KEY_MARK = /(?:^|\n)\s*(?:【(?:正确项|正确答案)】|(?:正确项|正确答案)[：:])\s*([A-H](?:[、，,和及 ]+[A-H])*)\s*(?=$|[。；;\n])/gu;
const FILLER_OPTION = /^(?:以上(?:都|均)?(?:错误|正确|是|不是)|以上(?:皆|均|都)?(?:对|不对)|都不对|以上都包括)[。.]?$/u;

function cleaned(text) {
  return normalized(text).replace(/[^\p{L}\p{N}_]+|_/gu, "");
}

function matchesAll(regex, text) {
  return [...text.matchAll(regex)];
}

function similarity(a, b) {
  // LCS-based stand-in for Python's difflib ratio; enough for the 0.9 gate.
  const longest = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = 0;
    for (let j = 1; j <= b.length; j += 1) {
      const saved = longest[j];
      longest[j] = a[i - 1] === b[j - 1] ? diagonal + 1 : Math.max(longest[j], longest[j - 1]);
      diagonal = saved;
    }
  }
  return (2 * longest[b.length]) / (a.length + b.length);
}

function similarPrompts(group, entries) {
  const byTopic = new Map();
  entries.forEach((item, index) => {
    const prompt = cleaned(item.prompt);
    if (prompt.length >= 12 && !item.image) {
      if (!byTopic.has(item.topic)) byTopic.set(item.topic, []);
      byTopic.get(item.topic).push([index + 1, prompt]);
    }
  });
  const warnings = [];
  for (const items of byTopic.values()) {
    for (let i = 0; i < items.length; i += 1) {
      const [index, prompt] = items[i];
      for (const [previous, other] of items.slice(0, i)) {
        const lengthRatio = (2 * Math.min(prompt.length, other.length)) / (prompt.length + other.length);
        if (lengthRatio >= 0.9 && similarity(prompt, other) >= 0.9) {
          warnings.push(`${group}[${previous}] and ${group}[${index}]: very similar prompts`);
        }
      }
    }
  }
  return warnings;
}

export function audit(deck) {
  const warnings = [];
  const coverage = new Map();
  const answerPositions = new Map();
  for (const group of ["cards", "questions"]) {
    const entries = deck[group];
    entries.forEach((item, index) => {
      const location = `${group}[${index + 1}]`;
      const topic = item.topic;
      if (!coverage.has(topic)) coverage.set(topic, { cards: 0, questions: 0 });
      coverage.get(topic)[group] += 1;
      const source = item.source;
      if (!POSITION.test(source)) {
        warnings.push(`${location}: verify that the source includes a page, section, or question number`);
      }
      for (const field of ["answer", "explanation"]) {
        if (field in item && PLACEHOLDER.test(item[field])) {
          warnings.push(`${location}.${field}: replace placeholder with substantive content`);
        }
      }
      if (group === "questions" && item.type !== "short") {
        const options = item.options;
        const correctLetters = new Set(
          options.flatMap((option, optionIndex) => (option.correct ? [String.fromCharCode(65 + optionIndex)] : [])),
        );
        options.forEach((option, optionIndex) => {
          if (FILLER_OPTION.test(option.text)) {
            warnings.push(`${location}: review all/none-of-the-above option`);
          }
          if (item.type === "single" && option.correct) {
            if (!answerPositions.has(topic)) answerPositions.set(topic, new Map());
            const letter = String.fromCharCode(65 + optionIndex);
            const positions = answerPositions.get(topic);
            positions.set(letter, (positions.get(letter) ?? 0) + 1);
          }
        });
        for (const [, letter, claim] of matchesAll(OPTION_MARK, item.explanation)) {
          const optionIndex = letter.toUpperCase().charCodeAt(0) - 65;
          const claimedCorrect = ["正确", "符合", "对"].includes(claim);
          if (optionIndex >= options.length || options[optionIndex].correct !== claimedCorrect) {
            warnings.push(`${location}: explanation may contradict final option ${letter.toUpperCase()}`);
          }
        }
        for (const [, letters] of matchesAll(KEY_MARK, item.explanation)) {
          const stated = new Set(letters.match(/[A-H]/g));
          const same = stated.size === correctLetters.size && [...stated].every((letter) => correctLetters.has(letter));
          if (!same) {
            warnings.push(`${location}: stated key differs from the final correct options`);
          }
        }
      }
    });
    warnings.push(...similarPrompts(group, entries));
  }
  for (const [topic, counts] of coverage) {
    if (!counts.cards || !counts.questions) {
      warnings.push(`${topic}: chapter lacks cards or questions`);
    }
    const positions = answerPositions.get(topic);
    const singles = positions ? [...positions.values()].reduce((sum, count) => sum + count, 0) : 0;
    if (singles >= 5) {
      let topLetter = null;
      let topCount = 0;
      for (const [letter, count] of positions ?? []) {
        if (count > topCount) {
          topLetter = letter;
          topCount = count;
        }
      }
      if (topCount / singles >= 0.65) {
        warnings.push(`${topic}: ${topCount}/${singles} single-choice answers are ${topLetter}`);
      }
    }
  }
  return { coverage, warnings };
}

function auditCommand(source) {
  const sourcePath = path.resolve(source);
  const deck = readDeck(sourcePath);
  validateDeck(deck, path.dirname(sourcePath));
  const { coverage, warnings } = audit(deck);
  console.log(
    `Coverage: ${coverage.size} topics, ${deck.cards.length} cards, ${deck.questions.length} questions`,
  );
  for (const [topic, counts] of coverage) {
    console.log(`  ${topic}: ${counts.cards} cards, ${counts.questions} questions`);
  }
  console.log(`Editorial warnings to review: ${warnings.length}`);
  for (const warning of warnings) {
    console.log(`  ${warning}`);
  }
}

function usage() {
  console.log(`Usage:
  node deck.mjs audit <deck.json>
  node deck.mjs build <deck.json> <output.html>

Validate a study deck, report editorial warnings, and embed the deck into a
standalone HTML file. See ../references/deck-format.md for the JSON format.`);
}

function main(argv) {
  const [command, ...rest] = argv;
  if (command === "-h" || command === "--help" || !command) {
    usage();
    return 0;
  }
  try {
    if (command === "audit" && rest.length === 1) {
      auditCommand(rest[0]);
      return 0;
    }
    if (command === "build" && rest.length === 2) {
      build(rest[0], rest[1]);
      return 0;
    }
    usage();
    return 2;
  } catch (error) {
    if (error instanceof DeckError || error instanceof SyntaxError || (error && typeof error.code === "string")) {
      console.error(`Deck error: ${error.message}`);
      return 1;
    }
    throw error;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
