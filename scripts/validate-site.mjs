#!/usr/bin/env node

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REQUIRED_INSTALL_COMMANDS = [
  "curl -fsSL https://raw.githubusercontent.com/jiyangnan/AgentMesh-CreatorCut/main/scripts/install.sh | bash",
  "irm https://raw.githubusercontent.com/jiyangnan/AgentMesh-CreatorCut/main/scripts/install.ps1 | iex",
];

const REQUIRED_LOCALES = [
  ["zh-CN", "https://creatorcut.agentmesh360.com/"],
  ["en", "https://creatorcut.agentmesh360.com/en/"],
  ["ja", "https://creatorcut.agentmesh360.com/ja/"],
  ["ko", "https://creatorcut.agentmesh360.com/ko/"],
];

const OFFICIAL_PRODUCT_URL = "https://creatorcut.agentmesh360.com/";
const ANALYTICS_SCRIPT_URL = "https://analytics.agentmesh360.com/script.js";
const ANALYTICS_WEBSITE_ID = "2cb77930-61ba-46d3-aa1b-aa5cbc546297";
const ANALYTICS_DOMAIN = "creatorcut.agentmesh360.com";
const ANALYTICS_EXCLUDE_SEARCH = "true";

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function htmlFiles(root) {
  const files = [];
  for (const entry of readdirSync(root)) {
    const path = join(root, entry);
    if (statSync(path).isDirectory()) {
      files.push(...htmlFiles(path));
    } else if (entry.endsWith(".html")) {
      files.push(path);
    }
  }
  return files;
}

function attributeValues(html, attribute) {
  const values = [];
  const pattern = new RegExp(`\\b${attribute}=["']([^"']+)["']`, "giu");
  for (const match of html.matchAll(pattern)) values.push(match[1]);
  return values;
}

function localTarget(root, page, reference) {
  const withoutQuery = reference.split(/[?#]/u, 1)[0];
  if (!withoutQuery || reference.startsWith("#")) return null;
  if (/^(?:[a-z]+:|\/\/)/iu.test(withoutQuery)) return null;
  const relative = withoutQuery.startsWith("/")
    ? withoutQuery.slice(1)
    : posix.normalize(posix.join(posix.dirname(page), withoutQuery));
  const candidate = resolve(root, relative);
  const canonicalRoot = resolve(root);
  if (
    !candidate.startsWith(`${canonicalRoot}/`) &&
    candidate !== canonicalRoot
  ) {
    return "__escape__";
  }
  return withoutQuery.endsWith("/") ? join(candidate, "index.html") : candidate;
}

export function validateSite(rootInput) {
  const root = resolve(rootInput);
  const errors = [];
  const requiredPages = [
    [
      "index.html",
      "zh-CN",
      "中",
      [
        ["/en/", "en"],
        ["/ja/", "ja"],
        ["/ko/", "ko"],
      ],
      "https://agentmesh360.com/",
    ],
    [
      "zh/index.html",
      "zh-CN",
      "中",
      [
        ["/en/", "en"],
        ["/ja/", "ja"],
        ["/ko/", "ko"],
      ],
      "https://agentmesh360.com/",
    ],
    [
      "en/index.html",
      "en",
      "EN",
      [
        ["/", "zh-CN"],
        ["/ja/", "ja"],
        ["/ko/", "ko"],
      ],
      "https://agentmesh360.com/en/",
    ],
    [
      "ja/index.html",
      "ja",
      "日",
      [
        ["/", "zh-CN"],
        ["/en/", "en"],
        ["/ko/", "ko"],
      ],
      "https://agentmesh360.com/ja/",
    ],
    [
      "ko/index.html",
      "ko",
      "한",
      [
        ["/", "zh-CN"],
        ["/en/", "en"],
        ["/ja/", "ja"],
      ],
      "https://agentmesh360.com/ko/",
    ],
  ];

  for (const [
    page,
    expectedLanguage,
    activeLanguageLabel,
    languageLinks,
    brandHome,
  ] of requiredPages) {
    const path = join(root, page);
    if (!existsSync(path)) {
      errors.push(`${page}: required page is missing`);
      continue;
    }
    const html = readFileSync(path, "utf8");
    const language = html.match(/<html\b[^>]*\blang=["']([^"']+)["']/iu)?.[1];
    if (language !== expectedLanguage) {
      errors.push(`${page}: expected lang=${expectedLanguage}`);
    }
    if ((html.match(/<title\b/giu) ?? []).length !== 1) {
      errors.push(`${page}: expected exactly one title`);
    }
    if (!html.includes("AgentMesh-CreatorCut")) {
      errors.push(`${page}: unified public product name is missing`);
    }
    for (const [locale, url] of REQUIRED_LOCALES) {
      const alternate = new RegExp(
        `<link\\b(?=[^>]*\\brel=["']alternate["'])(?=[^>]*\\bhreflang=["']${escapeRegExp(locale)}["'])(?=[^>]*\\bhref=["']${escapeRegExp(url)}["'])[^>]*>`,
        "iu",
      );
      if (!alternate.test(html)) {
        errors.push(`${page}: ${locale} alternate URL is missing`);
      }
    }
    const languageSwitchStart = html.search(
      /<span\b[^>]*class=["'][^"']*\blang\b[^"']*["'][^>]*>/iu,
    );
    const languageSwitch =
      languageSwitchStart >= 0
        ? html.slice(languageSwitchStart, languageSwitchStart + 700)
        : "";
    if (
      !languageSwitch ||
      !new RegExp(
        `<span\\b[^>]*\\bclass=["'][^"']*\\bactive\\b[^"']*["'][^>]*\\baria-current=["']page["'][^>]*>\\s*${escapeRegExp(activeLanguageLabel)}\\s*<\\/span>`,
        "iu",
      ).test(languageSwitch)
    ) {
      errors.push(`${page}: active locale is missing from language switch`);
    }
    for (const [route, locale] of languageLinks) {
      const languageLink = new RegExp(
        `<a\\b(?=[^>]*\\bhref=["']${escapeRegExp(route)}["'])(?=[^>]*\\bhreflang=["']${escapeRegExp(locale)}["'])[^>]*>`,
        "iu",
      );
      if (!languageSwitch || !languageLink.test(languageSwitch)) {
        errors.push(`${page}: ${locale} language-switch route is missing`);
      }
    }
    const brandHomeLinks =
      html.match(
        new RegExp(`href=["']${escapeRegExp(brandHome)}["']`, "giu"),
      ) ?? [];
    if (brandHomeLinks.length < 2 || !html.includes('class="brand-parent"')) {
      errors.push(
        `${page}: header and footer must link back to the AgentMesh360 brand website`,
      );
    }
    if (
      !html.includes('data-product-contract="local-media-paid-director-v1"')
    ) {
      errors.push(`${page}: product boundary contract is missing`);
    }
    if (
      !html.includes('data-agent-next-contract="process-env-no-shell-v2"') ||
      !html.includes('data-agent-skill-pair="same-release"') ||
      !/<code\s*>\s*next_process\s*<\/code\s*>/u.test(html) ||
      !/<code\s*>\s*env_overrides\s*<\/code\s*>/u.test(html) ||
      !/<code\s*>\s*next_openclaw\.exec\s*<\/code\s*>/u.test(html) ||
      !/<code\s*>\s*next_argv\s*<\/code\s*>/u.test(html) ||
      !/<code\s*>\s*next_suggested\s*<\/code\s*>/u.test(html)
    ) {
      errors.push(
        `${page}: agent continuation must preserve direct-process and fixed-command OpenClaw execution without interpolation and keep next_suggested display-only`,
      );
    }
    const directorRoute =
      html.match(
        /data-route=["']director["'][\s\S]{0,240}data-access=["']paid["'][\s\S]{0,240}data-media=["']local["']/giu,
      ) ?? [];
    if (directorRoute.length !== 1) {
      errors.push(`${page}: expected one paid Director/local-media route`);
    }
    for (const command of REQUIRED_INSTALL_COMMANDS) {
      if (!html.includes(command)) {
        errors.push(`${page}: exact install command is missing`);
      }
    }
    const hero = html.match(
      /<section\b[^>]*class=["'][^"']*\bhero\b[^"']*["'][^>]*>([\s\S]*?)<\/section>/iu,
    )?.[1];
    if (
      !hero ||
      !hero.includes('href="#quick-install"') ||
      !hero.includes('id="quick-install"') ||
      !hero.includes('data-install-tab="macos"') ||
      !hero.includes('data-install-tab="windows"') ||
      !hero.includes('data-install-tab="ubuntu"') ||
      !hero.includes('data-install-command="macos"') ||
      !hero.includes('data-install-command="windows"') ||
      !hero.includes('data-install-command="ubuntu"') ||
      !hero.includes(REQUIRED_INSTALL_COMMANDS[0]) ||
      !hero.includes(REQUIRED_INSTALL_COMMANDS[1])
    ) {
      errors.push(
        `${page}: hero must keep platform-specific commands beside the install CTA`,
      );
    }
    if (!hero?.includes(`href="${OFFICIAL_PRODUCT_URL}"`)) {
      errors.push(
        `${page}: hero product copy is missing the official product URL`,
      );
    }
    if (
      !html.includes("creatorcut onboard") ||
      !html.includes('class="onboard-flow"')
    ) {
      errors.push(`${page}: post-install Agent onboarding journey is missing`);
    }
    if (!html.includes(">50 <") && !html.includes(">50<")) {
      errors.push(`${page}: 50-credit price is missing`);
    }
    if (
      (html.match(/data-purchase-cta/gu) ?? []).length < 4 ||
      (
        html.match(
          /https:\/\/agentmesh360\.com\/app\/(?:\?lang=(?:zh-CN|en|ja|ko))?#pricing/gu,
        ) ?? []
      ).length < 4
    ) {
      errors.push(
        `${page}: direct AgentMesh360 pass purchase CTAs are missing`,
      );
    }

    const ids = attributeValues(html, "id");
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    for (const duplicate of new Set(duplicates)) {
      errors.push(`${page}: duplicate id ${duplicate}`);
    }

    for (const reference of [
      ...attributeValues(html, "href"),
      ...attributeValues(html, "src"),
    ]) {
      const target = localTarget(root, page, reference);
      if (target === null) continue;
      if (target === "__escape__" || !existsSync(target)) {
        errors.push(`${page}: broken local reference ${reference}`);
      }
    }

    const jsonLdBlocks = [
      ...html.matchAll(
        /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/giu,
      ),
    ];
    if (jsonLdBlocks.length !== 1) {
      errors.push(`${page}: expected exactly one JSON-LD block`);
    }
    for (const block of jsonLdBlocks) {
      try {
        JSON.parse(block[1]);
      } catch {
        errors.push(`${page}: JSON-LD is invalid`);
      }
    }
  }

  for (const page of htmlFiles(root)) {
    const html = readFileSync(page, "utf8");
    const analyticsTag = new RegExp(
      `<script\\b(?=[^>]*\\bsrc=["']${escapeRegExp(ANALYTICS_SCRIPT_URL)}["'])(?=[^>]*\\bdata-website-id=["']${escapeRegExp(ANALYTICS_WEBSITE_ID)}["'])(?=[^>]*\\bdata-domains=["']${escapeRegExp(ANALYTICS_DOMAIN)}["'])(?=[^>]*\\bdata-exclude-search=["']${ANALYTICS_EXCLUDE_SEARCH}["'])[^>]*>\\s*<\\/script>`,
      "giu",
    );
    if ((html.match(analyticsTag) ?? []).length !== 1) {
      errors.push(
        `${page}: expected one dedicated production Umami analytics tag`,
      );
    }
    if (/creatorcut-server|CLIENT_RELEASE_SIGNING_KEYS_JSON/iu.test(html)) {
      errors.push(`${page}: private implementation detail leaked`);
    }
  }

  for (const asset of [
    "assets/styles.css",
    "assets/site.js",
    "favicon.svg",
    "robots.txt",
    "sitemap.xml",
    "llms.txt",
    "seo.css",
    "guides/talking-head-video-editing/index.html",
    "guides/screen-recording-editing/index.html",
  ]) {
    if (!existsSync(join(root, asset))) {
      errors.push(`${asset}: required site asset is missing`);
    }
  }

  assertOfficialProductUrl(root, errors);
  return errors;
}

function assertOfficialProductUrl(root, errors) {
  const llmsPath = join(root, "llms.txt");
  if (!existsSync(llmsPath)) return;
  const llms = readFileSync(llmsPath, "utf8");
  const officialLine = `Official website: ${OFFICIAL_PRODUCT_URL}`;
  const productIndex = llms.indexOf("Product name: CreatorCut");
  const officialIndex = llms.indexOf(officialLine);
  const installIndex = Math.min(
    ...REQUIRED_INSTALL_COMMANDS.map((command) => {
      const index = llms.indexOf(command);
      return index < 0 ? Number.POSITIVE_INFINITY : index;
    }),
  );
  if (!llms.startsWith("# CreatorCut\n")) {
    errors.push("llms.txt: must lead with the product name CreatorCut");
  }
  if (productIndex < 0 || productIndex > 160) {
    errors.push("llms.txt: product name must appear near the top");
  }
  if (!(officialIndex >= 0 && officialIndex < installIndex)) {
    errors.push("llms.txt: official website must precede the install commands");
  }
  for (const command of REQUIRED_INSTALL_COMMANDS) {
    if (!llms.includes(command)) {
      errors.push("llms.txt: exact install command is missing");
    }
  }
  for (const sentence of [
    "It is not a topic-to-video generator.",
    "One confirmed signed Director plan costs 50 AgentMesh credits.",
    "Local execution consumes no cloud credits.",
  ]) {
    if (!llms.includes(sentence)) {
      errors.push(
        `llms.txt: required product statement is missing: ${sentence}`,
      );
    }
  }

  for (const page of htmlFiles(root)) {
    const html = readFileSync(page, "utf8");
    const headEnd = html.search(/<\/head>/iu);
    const body = headEnd >= 0 ? html.slice(headEnd) : "";
    if (!body.includes(`href="${OFFICIAL_PRODUCT_URL}"`)) {
      errors.push(`${page}: body is missing the official product URL`);
    }
  }
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath === fileURLToPath(import.meta.url)) {
  const siteRoot = process.argv[2] ?? "site";
  const errors = validateSite(siteRoot);
  if (errors.length > 0) {
    for (const error of errors) console.error(`site contract: ${error}`);
    process.exitCode = 1;
  } else {
    console.log("AgentMesh-CreatorCut site contract: OK");
  }
}
