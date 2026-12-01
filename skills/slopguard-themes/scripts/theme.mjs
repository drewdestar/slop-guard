#!/usr/bin/env node
// Theme dealer: deals themes, draws page anatomy, finds photos, scaffolds
// token sheets, and checks new axes against the catalog. Zero dependencies.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, renameSync } from 'node:fs';
import { join, dirname, basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash, randomBytes } from 'node:crypto';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const THEME_DIR = join(SCRIPT_DIR, '..', 'references', 'themes');
const INDEX_PATH = join(THEME_DIR, 'index.json');
const LIBRARY_PATH = join(SCRIPT_DIR, 'photos.json');
const VERSION = '0.1.0';
const rawArgs = process.argv.slice(2);
const command = rawArgs[0];

// Read the value after a --name flag, or fall back when the flag is absent
// or directly followed by another flag.
function readFlag(name, fallback = null) {
  const at = rawArgs.indexOf('--' + name);
  if (at < 0) return fallback;
  const next = rawArgs[at + 1];
  if (next === undefined || String(next).startsWith('--')) return fallback;
  return next;
}
const hasFlag = (name) => rawArgs.includes('--' + name);

// Flags that swallow the following argument, so positional collection
// does not mistake a value for a subject or a slug.
const VALUE_FLAGS = new Set(['genre', 'prompt', 'brief', 'log', 'n', 'reroll', 'dealt', 'dir', 'axes', 'face', 'hue', 'entry', 'redesign', 'scope', 'theme', 'orient', 'save', 'avoid', 'material', 'seed', 'job']);
function positionals() {
  const found = [];
  for (let i = 1; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i];
    if (arg.startsWith('--')) {
      if (VALUE_FLAGS.has(arg.slice(2))) i += 1;
      continue;
    }
    found.push(arg);
  }
  return found;
}

const GENRES = ['editorial', 'modern-minimal', 'atmospheric', 'playful'];
const slugOk = (value) => /^[a-z0-9][a-z0-9-]*$/.test(value);

function showUsage() {
  console.error(`usage:
  node theme.mjs deal --genre <g> --prompt "<prompt>" [--log .slopguard/log.json] [--n 3] [--reroll 0] [--json]
  node theme.mjs scaffold <slug> [--dealt "<n>/3, seed <seed>"] [--redesign polish|restyle|full] [--scope app] [--dir <beside the stylesheet>] [--force]
  node theme.mjs scaffold --custom | --brand [--redesign polish|restyle|full] [--scope app] [--dir <beside the stylesheet>] [--force]
  node theme.mjs check [--axes "<paper>/<display>/<accent>"] [--face "<display face>"] [--hue <accent hue>] [--log .slopguard/log.json]
      paper: light | mid | dark · accent: warm | cool | neutral | chromatic-<hue name>
      display: roman-serif | high-contrast-serif | slab-serif | grotesk-sans | grotesk-heavy | geometric-sans | rounded-sans | display-condensed | display-heavy | mono | pixel | handwritten | blackletter
  node theme.mjs draw --material photo|product|words --job <subscribe|book|visit|attend|buy|try|sign up|hire|join|listen> [--theme <slug>] [--log .slopguard/log.json] [--seed <hex>]
  node theme.mjs photos "<subject>" ["<subject>" ...] [--theme <slug>] [--n 3] [--orient landscape|portrait|square] [--log .slopguard/log.json] [--avoid <file naming photos>] [--save <dir>] [--json]
  node theme.mjs log --entry '<one JSON object>' [--log .slopguard/log.json]
  node theme.mjs index
  node theme.mjs list
  node theme.mjs validate <files...>`);
}

// Parse the --- header block at the top of a theme file into a record.
// paper is "band L hue", display is "class face words", accent is "band hue".
function readThemeHeader(source, file) {
  const block = /^---\r?\n([\s\S]*?)\r?\n---/.exec(source);
  if (!block) throw new Error(`${file}: no header block`);
  const fields = {};
  for (const line of block[1].split('\n')) {
    const pair = /^([a-z]+):\s*(.*)$/.exec(line.trim());
    if (pair) fields[pair[1]] = pair[2].trim();
  }
  const required = ['name', 'slug', 'genre', 'paper', 'display', 'accent', 'posture', 'keywords', 'material'];
  for (const key of required) {
    if (!fields[key]) throw new Error(`${file}: header is missing "${key}"`);
  }
  const [paperBand, paperL, paperHue] = fields.paper.split(/\s+/);
  const [displayClass, ...displayFace] = fields.display.split(/\s+/);
  const [accentBand, accentHue] = fields.accent.split(/\s+/);
  const record = {
    name: fields.name,
    slug: fields.slug,
    genre: fields.genre,
    posture: fields.posture,
    paper: { band: paperBand, L: Number(paperL), hue: Number(paperHue) },
    display: { class: displayClass, face: displayFace.join(' ') },
    accent: { band: accentBand, hue: Number(accentHue) },
    keywords: fields.keywords.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
    material: fields.material,
    file: `references/themes/${basename(file)}`,
  };
  if (fields.photo) record.photo = fields.photo;
  if (fields.pictured) record.pictured = fields.pictured;
  const pictureName = basename(file).replace(/\.md$/, '.jpg');
  if (existsSync(join(THEME_DIR, pictureName))) record.picture = `references/themes/${pictureName}`;
  return record;
}

function rebuildIndex() {
  const files = readdirSync(THEME_DIR).filter((f) => f.endsWith('.md') && f !== 'README.md').sort();
  const entries = files.map((f) => readThemeHeader(readFileSync(join(THEME_DIR, f), 'utf8'), f));
  const seen = new Set();
  for (const entry of entries) {
    if (seen.has(entry.slug)) throw new Error(`duplicate slug ${entry.slug}`);
    seen.add(entry.slug);
  }
  writeFileSync(INDEX_PATH, JSON.stringify({ themes: entries }, null, 1) + '\n');
  return entries;
}

function loadThemes() {
  if (!existsSync(INDEX_PATH)) return rebuildIndex();
  return JSON.parse(readFileSync(INDEX_PATH, 'utf8')).themes;
}

// The three axes of a theme as one slash string, used for deal, check and log.
const axesOf = (theme) => `${theme.paper.band}/${theme.display.class}/${theme.accent.band}`;

function readBuildLog(path) {
  if (!path || !existsSync(path)) return [];
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : (parsed.runs || []);
  } catch {
    return [];
  }
}

function recordLogEntry() {
  const file = resolve(readFlag('log', '.slopguard/log.json'));
  let entry;
  try {
    entry = JSON.parse(readFlag('entry', ''));
  } catch {
    entry = null;
  }
  if (!entry || Array.isArray(entry) || typeof entry !== 'object') {
    console.error('--entry takes one JSON object, the build\'s log entry');
    process.exit(2);
  }
  if (!entry.date) entry.date = new Date().toISOString().slice(0, 10);
  if (!entry.mode) entry.mode = 'build';
  if (!['build', 'redesign'].includes(entry.mode)) {
    console.error('mode is build or redesign');
    process.exit(2);
  }
  if (entry.mode === 'redesign' && !['polish', 'restyle', 'full'].includes(entry.depth)) {
    console.error('a redesign entry names its depth: polish, restyle or full');
    process.exit(2);
  }
  const fullPage = entry.scope !== 'app' && (entry.mode === 'build' || entry.depth === 'full');
  if (!entry.imagery && entry.enrichment) entry.imagery = entry.enrichment;
  if (!entry.prompt && entry.brief) {
    entry.prompt = entry.brief;
    delete entry.brief;
  }
  const missing = [
    ...(fullPage ? ['shape', 'axes', 'hero', 'nav', 'footer', 'imagery', 'entry', 'fingerprint', 'sections', 'signature'] : []),
    ...(entry.depth === 'polish' ? [] : ['theme']),
    'prompt',
  ].filter((key) => !entry[key]);
  if (entry.photos && !Array.isArray(entry.photos)) {
    console.error('photos is the list of photo ids the page used');
    process.exit(2);
  }
  if (existsSync(file)) {
    try {
      JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      console.error(`${file} is not valid JSON; fix it or move it aside, nothing was written`);
      process.exit(1);
    }
  }
  const updated = [entry, ...readBuildLog(file)].slice(0, 20);
  mkdirSync(dirname(file), { recursive: true });
  const tmpFile = `${file}.${process.pid}.tmp`;
  writeFileSync(tmpFile, JSON.stringify(updated, null, 1) + '\n');
  renameSync(tmpFile, file);
  console.log(`logged ${entry.mode === 'redesign' ? `a ${entry.depth} redesign` : entry.shape || '?'} in ${entry.theme || '?'} at the top of ${file} (${updated.length} of 20)${missing.length ? `; missing ${missing.join(', ')}, which Rotation reads, so log them` : ''}`);
}

// Contrast between two oklch triples, via linear sRGB luminance.
function contrastBetween(first, second) {
  const toRgb = ([light, chroma, hue]) => {
    const angle = hue * Math.PI / 180;
    const x = chroma * Math.cos(angle);
    const y = chroma * Math.sin(angle);
    const l = (light + 0.3963377774 * x + 0.2158037573 * y) ** 3;
    const m = (light - 0.1055613458 * x - 0.0638541728 * y) ** 3;
    const s = (light - 0.0894841775 * x - 1.2914855480 * y) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
    ].map((c) => Math.min(1, Math.max(0, c)));
  };
  const luminance = (rgb) => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const a = luminance(toRgb(first));
  const b = luminance(toRgb(second));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Prompt words: lowercase tokens over two letters, punctuation stripped.
const splitWords = (text) => (text || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
const ASK_WORDS = new Set(['build', 'make', 'create', 'design', 'need', 'want', 'please', 'page', 'site', 'website', 'landing', 'called', 'for', 'and', 'the', 'with', 'that', 'this', 'our', 'your']);
const contentWords = (text) => splitWords(text).filter((w) => !ASK_WORDS.has(w));
function stemWord(word) {
  let stemmed = word.replace(/(?:ing|ed)$/, '');
  if (stemmed.length < 3) stemmed = word;
  return stemmed.endsWith('ss') ? stemmed : stemmed.replace(/s$/, '');
}
const hueDistance = (a, b) => {
  const diff = Math.abs(((a - b) % 360 + 360) % 360);
  return Math.min(diff, 360 - diff);
};

// Deterministic stream from a key: sha256 digests chained as bytes run out.
function seededStream(key) {
  let digest = createHash('sha256').update(key).digest();
  let offset = 0;
  return () => {
    if (offset >= digest.length - 4) {
      digest = createHash('sha256').update(digest).digest();
      offset = 0;
    }
    const value = digest.readUInt32BE(offset);
    offset += 4;
    return value / 0xffffffff;
  };
}

// Deal a hand of n from a ranked pool, skipping excluded slugs. The first
// pick is the top of the pool; the second favours a different paper band
// and a different axes triple when it fits nearly as well; later picks
// avoid repeating an axes triple already in the hand.
function dealHand(pool, count, excluded) {
  const available = pool.filter((item) => !excluded.has(item.theme.slug));
  const hand = [];
  if (!available.length) return hand;
  hand.push(available[0]);
  const remaining = () => available.filter((item) => !hand.includes(item));
  if (count >= 2 && remaining().length) {
    const best = remaining()[0];
    const varied = remaining().find((item) => item.theme.paper.band !== hand[0].theme.paper.band && item.fit >= best.fit - 2 && axesOf(item.theme) !== axesOf(hand[0].theme));
    hand.push(varied || remaining().find((item) => axesOf(item.theme) !== axesOf(hand[0].theme)) || best);
  }
  while (hand.length < count && remaining().length) {
    const next = remaining().find((item) => hand.every((held) => axesOf(held.theme) !== axesOf(item.theme))) || remaining()[0];
    hand.push(next);
  }
  return hand;
}

// A project's own salt, so two projects dealing the same prompt on the
// same day get different hands; one project still gets the same deal back
// (reroll moves it on).
function projectSalt() {
  const saltFile = resolve(dirname(resolve(readFlag('log', '.slopguard/log.json'))), 'salt');
  try {
    if (existsSync(saltFile)) return readFileSync(saltFile, 'utf8').trim();
    mkdirSync(dirname(saltFile), { recursive: true });
    const salt = randomBytes(4).toString('hex');
    writeFileSync(saltFile, salt + '\n');
    return salt;
  } catch {
    return 'nosalt';
  }
}

// The draw: the structural decisions a model converges on when left alone,
// dealt fresh for every build against the log and the theme's own picture,
// so two builds of one prompt in one theme come out as different pages.
// The model takes it unless the prompt's material refuses a pick, and says so.
const DRAW = {
  shapes: {
    photo: ['Photographic', 'Marquee Hero', 'Split Studio', 'Catalogue', 'Narrative Workflow', 'Bento Grid', 'Conversational FAQ', 'Letter', 'Feature Stack'],
    product: ['Workbench', 'Feature Stack', 'Bento Grid', 'Narrative Workflow', 'Marquee Hero', 'Split Studio', 'Conversational FAQ', 'Map / Diagram', 'Stat-Led'],
    words: ['Long Document', 'Manifesto', 'Letter', 'Index-First', 'Conversational FAQ', 'Marquee Hero', 'Narrative Workflow'],
  },
  heroes: { photo: ['Poster', 'Stage', 'Ledge', 'Settled', 'Poster', 'Stage'], product: ['Stage', 'Settled', 'Banner', 'Corridor', 'Stage'], words: ['Corridor', 'Ledge', 'Banner', 'Settled'] },
  navs: ['edge-aligned', 'floating pill', 'masthead', 'slab', 'search-led bar', 'banner over a retracting bar'],
  footers: ['mast', 'statement', 'colophon block', 'newsletter-first', 'letter close', 'index columns'],
  openers: ['Split', 'Showcase', 'Grid', 'Bento', 'Rows', 'Table', 'Steps', 'Statement', 'Rail', 'Pinned', 'Switcher', 'Index', 'Schedule', 'Offer'],
  jobs: {
    subscribe: { sections: ['an example issue set as it arrives (a sample)', 'the archive as an Index of past issues (sample titles)', 'who writes it, with a picture slot', 'the contents of one issue, as rows'], close: ['a second subscribe field under the archive', 'the archive itself, ending on the latest issue'], open: ['Index', 'Rail', 'Statement', 'Split'], heroes: ['Counter', 'Corridor', 'Index', 'Banner'], action: ['the subscribe field in the hero, beside the latest issue', 'the subscribe field in the hero and once more under the issues'] },
    book: { sections: ['the menu as a Switcher by lunch and dinner (sample dishes, no prices unless given)', 'the room as a full-bleed photograph with no head', 'hours and the address as a section of their own', 'the next free times as buttons'], close: ['hours, the address and the booking again', 'the booking beside one last photograph'], open: ['Switcher', 'Index', 'Schedule', 'Split', 'Showcase'], heroes: ['Counter', 'Poster', 'Stage', 'Index'], action: ['a sticky booking bar', 'the booking times in the hero', 'the booking beside the menu or the rooms'] },
    visit: { sections: ['what is on now as the lead picture', 'what is coming as dated rows', 'the shelves or the rooms as a Rail', 'getting there, with the hours'], close: ['visit information and the address', 'what is on next'], open: ['Showcase', 'Schedule', 'Rail', 'Split'], heroes: ['Poster', 'Ledge', 'Stage'], action: ['hours and the address in the hero', 'hours, the map and the way in at the close', 'a sticky bar with today\'s hours'] },
    attend: { sections: ['the days as a Schedule', 'the lineup as an Index, set large', 'ticket tiers as rows', 'the place and how to get there', 'questions as rows'], close: ['tickets again', 'the questions', 'the mailing list for the next edition'], open: ['Schedule', 'Index', 'Rail', 'Showcase'], heroes: ['Index', 'Poster', 'Counter', 'Ledge'], action: ['tickets in the hero', 'tickets beside the lineup', 'a sticky ticket bar'] },
    buy: { sections: ['the range as an Offer or a Rail (sample names; no prices unless given)', 'the thing in use, close and large', 'how it is made, as a Pinned run', 'delivery and care as plain facts'], close: ['the offer again', 'delivery and the guarantee as plain facts'], open: ['Offer', 'Rail', 'Showcase', 'Switcher'], heroes: ['Counter', 'Stage', 'Poster'], action: ['the offer as the hero', 'a sticky buy bar', 'the offer after the product close up'] },
    try: { sections: ['features as named moments in screens (Pinned or Switcher)', 'a before and after', 'the platforms and what it needs'], close: ['the download beside one last screen'], open: ['Pinned', 'Switcher', 'Showcase', 'Rail'], heroes: ['Counter', 'Stage', 'Settled'], action: ['the download beside the screen in the hero', 'the download in the hero and at the close'] },
    'sign up': { sections: ['the product at work as a Pinned run', 'a code sample or the integration', 'pricing as a table with its period switch', 'questions as rows'], close: ['the hero\'s action in a short band', 'the code sample'], open: ['Pinned', 'Switcher', 'Showcase', 'Bento', 'Table'], heroes: ['Stage', 'Settled', 'Banner', 'Counter'], action: ['sign up in the hero', 'sign up in the hero and beside the price'] },
    hire: { sections: ['the work as an Index of projects with pictures', 'one project opened as a case', 'what the studio does, as a short list', 'where it is'], close: ['contact details per office', 'a plain email and phone'], open: ['Index', 'Rail', 'Showcase', 'Statement'], heroes: ['Index', 'Poster', 'Corridor', 'Ledge'], action: ['the enquiry after the work', 'a contact line in the nav and at the close'] },
    join: { sections: ['what a session is like, shown', 'when and where as a Schedule', 'membership options as rows', 'first-visit guidance'], close: ['the first visit', 'the membership options'], open: ['Schedule', 'Grid', 'Split', 'Showcase'], heroes: ['Counter', 'Poster', 'Corridor'], action: ['join in the hero', 'join beside the schedule'] },
    listen: { sections: ['the record with its tracks as an Index (sample titles unless given)', 'dates as rows with ticket links', 'earlier work as covers in a Rail', 'a live photograph or the video'], close: ['the dates', 'more of the catalogue', 'the mailing list'], open: ['Index', 'Rail', 'Showcase', 'Schedule'], heroes: ['Poster', 'Index', 'Counter', 'Ledge'], action: ['the player or the record in the hero', 'listen in the hero and the dates beside it'] },
  },
  leads: { photo: ['the place', 'the thing itself, close', 'the making', 'the offer and its price', 'the season or the date', 'the people at work'], product: ['the job it does', 'the screen at work', 'the speed or the limit', 'the material it handles', 'the price', 'the before and after'], words: ['the claim', 'the question', 'the first line of the argument', 'the date and the place', 'the list itself'] },
};

function runDraw() {
  const material = readFlag('material', 'photo');
  if (!DRAW.shapes[material]) {
    console.error('--material is photo, product or words');
    process.exit(2);
  }
  const seed = readFlag('seed', '') || randomBytes(3).toString('hex');
  const rand = seededStream(`draw·${seed}`);
  const log = readBuildLog(readFlag('log', '.slopguard/log.json'));
  const lower = (value) => String(value || '').toLowerCase();
  let pictured = [];
  const themeSlug = readFlag('theme', '');
  if (themeSlug && slugOk(themeSlug) && existsSync(join(THEME_DIR, `${themeSlug}.md`))) {
    pictured = lower(readThemeHeader(readFileSync(join(THEME_DIR, `${themeSlug}.md`), 'utf8'), themeSlug).pictured).split(/,\s*/).map((x) => x.replace(/ hero$/, ''));
  }
  const recentValues = (key, count) => log.slice(0, count).map((row) => lower(row[key]));
  // Options not used by recent builds (or by the theme picture) come first;
  // when every option is recent, the whole list is fair game again.
  const fresh = (options, count, key, extra = []) => {
    const used = new Set([...recentValues(key, count), ...extra]);
    const open = options.filter((opt) => ![...used].some((seen) => seen && seen.includes(lower(opt))));
    return open.length ? open : options;
  };
  const takeSome = (options, count = 1) => {
    const pool = [...new Set(options)];
    const taken = [];
    while (taken.length < count && pool.length) taken.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    return taken;
  };
  const [shape] = takeSome(fresh(DRAW.shapes[material], 3, 'shape', pictured), 1);
  // Synonyms match the whole job: "app" is try, "application" is not.
  const JOB_ALIASES = { download: 'try', app: 'try', software: 'sign up', saas: 'sign up', newsletter: 'subscribe', waitlist: 'subscribe', watch: 'listen', read: 'listen' };
  const rawJob = lower(readFlag('job', '')).trim();
  const jobName = JOB_ALIASES[rawJob] || rawJob;
  const job = DRAW.jobs[jobName] || null;
  const heroPool = job
    ? [...job.heroes, ...job.heroes, ...DRAW.heroes[material].filter((h) => !/settled|stage/i.test(h) || job.heroes.includes(h))]
    : DRAW.heroes[material];
  const [hero] = takeSome(fresh(heroPool, 1, 'hero', pictured));
  const [nav] = takeSome(fresh(DRAW.navs, 3, 'nav'));
  const [footer] = takeSome(fresh(DRAW.footers.filter((f) => f !== 'newsletter-first' || /subscribe/.test(jobName)), 3, 'footer'));
  const [action] = job ? takeSome(job.action) : [null];
  const native = job ? takeSome(job.sections, 3) : [];
  const [close] = job ? takeSome(job.close) : [null];
  const lastOpener = lower((log[0] && (Array.isArray(log[0].sections) ? log[0].sections[0] : String(log[0].sections || '').split(/[,>·]/)[0])) || '');
  const [opener] = takeSome((job ? job.open : DRAW.openers).filter((o) => !lastOpener.includes(lower(o))));
  const skip = takeSome(['Split', 'Grid', 'Band', 'Statement', 'Steps', 'Figures'].filter((o) => o !== opener), 2);
  const [lead] = takeSome(DRAW.leads[material]);
  if (hasFlag('json')) {
    console.log(JSON.stringify({ seed, material, job: jobName || null, shapes: [shape], hero, nav, footer, opener, skip, lead, action, native, close }));
    return;
  }
  console.log(`draw ${seed} (fresh each build; --seed ${seed} repeats it)${pictured.length ? ` · clear of the theme picture's ${pictured.join(' and ')}` : ''}`);
  console.log(`shape: ${shape} · hero: ${hero} · nav: ${nav} · footer: ${footer}`);
  console.log(`${job ? '' : `first section after the hero: ${opener} · `}leave out this time: ${skip.join(' and ')} · the hero leads with ${lead}, if the prompt has it`);
  const jobNames = 'subscribe, book, visit, attend, buy, try, sign up, hire, join, listen';
  console.log(job ? `job: ${jobName} · the action: ${action}\nbuild these, in the order the shape suits (the first right after the hero): ${native.join('; ')} · close on: ${close} (anatomy.md § ${jobName})` : rawJob ? `unknown --job "${rawJob}": name the page's job (${jobNames}) and draw again with --job` : `no --job given: name the page's job (${jobNames}) and draw again with --job`);
  console.log(`photos: pass --seed ${seed} to every theme.mjs photos call, so this build's picks are its own, and take its first fitting pick for the hero rather than hunting for the library's single best frame`);
  console.log('take the draw unless the prompt\'s material refuses a pick; name any swap in the Picks block, and stamp draw: ' + seed);
}

function runDeal() {
  const genre = readFlag('genre', 'editorial');
  if (!GENRES.includes(genre)) {
    console.error(`unknown genre "${genre}" (valid: ${GENRES.join(', ')})`);
    process.exit(2);
  }
  const prompt = readFlag('prompt', readFlag('brief', ''));
  const count = Number(readFlag('n', 3));
  const reroll = Number(readFlag('reroll', 0));
  const log = readBuildLog(readFlag('log', '.slopguard/log.json'));
  const themes = loadThemes();
  const recent = log.slice(0, 3);
  const recentNames = new Set(recent.map((row) => String(row.theme || '').toLowerCase()));
  const lastAxes = recent[0] && recent[0].axes ? String(recent[0].axes) : null;
  const usedAxes = new Set(recent.map((row) => row.axes).filter(Boolean));
  const promptStems = new Set(contentWords(prompt).map(stemWord));
  const dealSlug = `${contentWords(prompt).slice(0, 4).join('-') || 'prompt'}-${createHash('sha1').update(prompt.trim().toLowerCase()).digest('hex').slice(0, 4)}`;
  const seedBase = `${dealSlug}·${projectSalt()}·${new Date().toISOString().slice(0, 10)}`;
  const seedKey = `${seedBase}·r${reroll}`;
  const rand = seededStream(seedBase);

  const docFreq = new Map();
  for (const theme of themes) {
    for (const keyword of new Set(theme.keywords.map((k) => k.toLowerCase()))) docFreq.set(keyword, (docFreq.get(keyword) || 0) + 1);
  }
  const scored = themes.map((theme) => {
    let fit = 0;
    const hits = [];
    for (const keyword of theme.keywords) {
      const parts = keyword.toLowerCase().split(/\s+/).map(stemWord);
      if (parts.every((w) => promptStems.has(w))) {
        const docs = docFreq.get(keyword.toLowerCase());
        fit += docs <= 2 ? 3 : docs <= 4 ? 2 : 1;
        hits.push(keyword);
      }
    }
    if (theme.genre === genre) fit += 2; else fit -= 1;
    const blocked = recentNames.has(theme.name.toLowerCase()) || (lastAxes && lastAxes === axesOf(theme));
    const sibling = usedAxes.has(axesOf(theme));
    if (sibling && !blocked) fit -= 1;
    return { theme, fit, hits, blocked, sibling, r: rand() };
  });
  const pool = scored.filter((item) => !item.blocked).sort((a, b) => b.fit - a.fit || a.r - b.r);
  const dealtBefore = new Set();
  for (let round = 0; round < reroll; round += 1) {
    const hand = dealHand(pool, count, dealtBefore);
    if (!hand.length) break;
    for (const picked of hand) dealtBefore.add(picked.theme.slug);
  }
  const picked = dealHand(pool, count, dealtBefore);
  if (!picked.length) {
    console.error(`nothing left to deal at reroll ${reroll}; use a lower --reroll`);
    process.exit(1);
  }

  if (hasFlag('json')) {
    console.log(JSON.stringify({ seed: seedKey, genre, deal: picked.map((item) => ({ ...item.theme, fit: item.fit, hits: item.hits })), avoided: [...recentNames] }));
    return;
  }
  console.log(`deal: ${seedKey} · genre ${genre}${reroll ? ` · reroll ${reroll}` : ''}`);
  picked.forEach((item, i) => {
    const why = item.hits.length ? `fits: ${item.hits.slice(0, 4).join(', ')}` : (item.theme.genre === genre ? 'genre fit' : 'adjacent genre');
    console.log(`${i + 1}. ${item.theme.name} (${item.theme.slug}) · ${axesOf(item.theme)} · ${item.theme.material} · ${why}${item.theme.picture ? ` · ${item.theme.picture}` : ''}${item.theme.pictured ? `, pictured as ${item.theme.pictured}` : ''}`);
  });
  if (recent.length) console.log(`avoid: ${recent.map((row) => `${row.theme || '?'} (${row.axes || 'no axes'})`).join(' · ')}`);
  console.log(`next: look at the pictures, pick the material this prompt wants, read references/themes/<slug>.md, then theme.mjs scaffold <slug> --dealt "<n>/${picked.length}, seed ${seedKey}"`);
}

const PAPER_BANDS = new Set(['light', 'mid', 'dark']);
const DISPLAY_CLASSES = new Set(['roman-serif', 'high-contrast-serif', 'slab-serif', 'grotesk-sans', 'grotesk-heavy', 'geometric-sans', 'rounded-sans', 'display-condensed', 'display-heavy', 'mono', 'pixel', 'handwritten', 'blackletter']);
const ACCENT_PATTERN = /^(warm|cool|neutral|chromatic-[a-z-]+)$/;
const joinList = (set) => [...set].join(', ');

function runCheck() {
  const axes = readFlag('axes');
  if (!axes && !readFlag('face') && readFlag('hue') == null) {
    showUsage();
    process.exit(2);
  }
  const [paperBand, displayClass, accentBand] = (axes || '//').split('/').map((s) => s.trim());
  const unknown = !axes ? null
    : !PAPER_BANDS.has(paperBand) ? `paper band "${paperBand}" (valid: ${joinList(PAPER_BANDS)})`
    : !DISPLAY_CLASSES.has(displayClass) ? `display class "${displayClass}" (valid: ${joinList(DISPLAY_CLASSES)})`
    : !ACCENT_PATTERN.test(accentBand || '') ? `accent band "${accentBand}" (valid: warm, cool, neutral, chromatic-<hue name>)` : null;
  if (unknown) {
    console.error(`unknown ${unknown}`);
    process.exit(2);
  }
  const face = (readFlag('face', '') || '').toLowerCase().trim();
  const hue = readFlag('hue') != null ? Number(readFlag('hue')) : null;
  const themes = loadThemes();
  const log = readBuildLog(readFlag('log', '.slopguard/log.json'));
  let collisions = 0;
  let near = 0;
  const namedSlugs = new Set();
  const lookHint = (theme) => `look at references/themes/${theme.slug}.jpg beside your plan and move an axis only if the two would read alike`;
  if (axes) {
    for (const theme of themes) {
      if (theme.paper.band === paperBand && theme.display.class === displayClass && theme.accent.band === accentBand) {
        near += 1;
        namedSlugs.add(theme.slug);
        console.log(`near: ${theme.name} sits on ${axesOf(theme)} · ${lookHint(theme)}`);
      }
    }
  }
  const tokensOfName = (value) => value.split(/[\s-]+/).filter(Boolean);
  const sameFamily = (a, b) => {
    const left = tokensOfName(a);
    const right = tokensOfName(b);
    const shared = Math.min(left.length, right.length);
    return shared > 0 && left.slice(0, shared).join(' ') === right.slice(0, shared).join(' ');
  };
  if (face) {
    for (const theme of themes) {
      const themeFace = theme.display.face.toLowerCase();
      if (sameFamily(themeFace, face)) {
        collisions += 1;
        console.log(`collision: ${theme.name} already sets its display in ${theme.display.face} · pick a face no theme uses (fonts.md)`);
      }
    }
  }
  if (hue != null) {
    for (const theme of themes) {
      // With axes: themes on the same paper and display class within 20 degrees; hue alone: any theme within 10.
      if (namedSlugs.has(theme.slug)) continue;
      if (axes ? theme.paper.band === paperBand && theme.display.class === displayClass && hueDistance(theme.accent.hue, hue) <= 20 : hueDistance(theme.accent.hue, hue) <= 10) {
        near += 1;
        console.log(`near: ${theme.name} is ${axesOf(theme)} at hue ${theme.accent.hue} · ${lookHint(theme)}`);
      }
    }
  }
  const recent = axes ? log.slice(0, 3).filter((row) => row.axes === axes) : [];
  for (const row of recent) {
    near += 1;
    console.log(`recent: ${row.theme || 'a build'} on ${row.date || '?'} used ${axes} · vary another decision (the shape, the pictures, the type scale)`);
  }
  if (!collisions && !near) {
    if (axes) {
      console.log(`clear: ${axes}${face ? ` in ${face}` : ''}${hue != null ? ` at hue ${hue}` : ''} lands on no catalog theme and no recent build`);
    } else {
      console.log([face && `clear: no catalog theme sets its display in ${readFlag('face')}`, hue != null && `clear: no catalog theme's accent sits within 10 degrees of hue ${hue}`].filter(Boolean).join('\n'));
    }
    return;
  }
  if (collisions) process.exitCode = 1;
}

function runList() {
  for (const theme of loadThemes()) {
    console.log(`${theme.name.padEnd(12)} ${axesOf(theme).padEnd(38)} ${theme.genre.padEnd(15)} ${theme.material}`);
  }
}

// Photo treatments: named presets plus per-filter adjustments, and the
// duotone / tint plates that need the theme's own colour tokens.
const PRESETS = { natural: {}, warm: { sepia: 0.28, saturate: 0.94 }, muted: { saturate: 0.65, contrast: 0.97 }, mono: { grayscale: 1, contrast: 1.18 } };
const ADJUSTMENTS = { con: ['contrast', (n) => 1 + n / 100], sat: ['saturate', (n) => Math.max(0, 1 + n / 100)], vib: ['saturate', (n) => 1 + n / 200], exp: ['brightness', (n) => 1 + n / 100], high: ['brightness', (n) => 1 + n / 300], shad: ['brightness', (n) => 1 + n / 400], sepia: ['sepia', (n) => n / 100], blur: ['blur', (n) => n / 20] };
const round2 = (n) => Math.round(n * 100) / 100;

// A theme's photo line as CSS on every picture in a slot: filter
// functions, and for duotone or tint a multiply plate under the photo
// and a lighten plate over it, both in the theme's own tokens.
function treatmentCss(spec, tokens) {
  const parts = String(spec || 'natural').trim().split(/\s+/);
  const filters = new Map();
  const problems = [];
  let plates = null;
  const tokenVar = (name) => {
    if (!tokens[`--color-${name}`]) problems.push(`no --color-${name} token`);
    return `var(--color-${name})`;
  };
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part in PRESETS) {
      for (const [key, value] of Object.entries(PRESETS[part])) filters.set(key, value);
    } else if (part === 'duotone') {
      plates = [tokenVar(parts[i += 1]), tokenVar(parts[i += 1])];
      filters.set('grayscale', 1);
      if (!filters.has('contrast')) filters.set('contrast', 1.08);
    } else if (part === 'tint') {
      const tint = tokenVar(parts[i += 1]);
      const darkPaper = (tokens['--color-paper'] || [1])[0] < 0.4;
      plates = darkPaper
        ? ['var(--color-paper)', tint]
        : [`color-mix(in oklab, ${tint}, black 55%)`, `color-mix(in oklab, ${tint}, white 82%)`];
      filters.set('grayscale', 1);
    } else if (/^[a-z]+=-?\d+$/.test(part) && part.split('=')[0] in ADJUSTMENTS) {
      const [key, num] = part.split('=');
      const [fn, convert] = ADJUSTMENTS[key];
      filters.set(fn, key === 'vib' && filters.has(fn) ? filters.get(fn) * convert(Number(num)) : convert(Number(num)));
    } else {
      problems.push(`"${part}" is not a treatment (natural, warm, muted, mono, duotone <dark> <light>, tint <token>, or con|sat|vib|exp|high|shad|sepia|blur=<n>)`);
    }
  }
  const filterText = [...filters].map(([key, value]) => `${key}(${key === 'blur' ? `${round2(value)}px` : round2(value)})`).join(' ');
  const css = !filterText && !plates ? '' : plates
    ? `[data-slot]:has(> img) { isolation: isolate; background: ${plates[1]}; outline: 1px solid color-mix(in oklab, var(--color-ink) 8%, transparent); outline-offset: -1px; }\n[data-slot] > img { z-index: 0; filter: ${filterText}; mix-blend-mode: multiply; }\n[data-slot]:has(> img)::before { content: ""; position: absolute; inset: 0; z-index: 1; background: ${plates[0]}; mix-blend-mode: lighten; pointer-events: none; }`
    : `[data-slot] > img { filter: ${filterText}; }`;
  return { css, bad: problems };
}

// The :root block inside the theme file's css fence, comments stripped.
function tokenBlock(source, file) {
  const match = /```css\s*\n:root\s*\{([\s\S]*?)\n\}\s*\n```/.exec(source);
  if (!match) throw new Error(`${file}: no :root block in a css fence`);
  return match[1].replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((line) => line.replace(/\s+$/, '')).filter((line) => line.trim()).join('\n');
}

function tokensFrom(source, file) {
  const tokens = {};
  for (const m of tokenBlock(source, file).matchAll(/(--color-[\w-]+):\s*oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)/g)) {
    tokens[m[1]] = [Number(m[2]) / 100, Number(m[3]), Number(m[4])];
  }
  return tokens;
}

const SYNONYMS = { cafe: ['coffee'], coffee: ['cafe', 'espresso'], restaurant: ['dining', 'dish'], bakery: ['bread', 'pastry'], bread: ['bakery', 'loaf'], wine: ['vineyard', 'grape'], cider: ['apple', 'orchard'], gin: ['botanical', 'spirit', 'distillery'], beer: ['brewery'], ski: ['snow', 'slope'], snow: ['winter'], sea: ['coast', 'ocean'], beach: ['coast', 'sea'], hotel: ['room', 'lobby'], office: ['desk', 'workspace'], studio: ['workshop'], workshop: ['studio', 'craft'], pottery: ['ceramic', 'clay'], ceramic: ['pottery', 'clay'], weaving: ['loom', 'textile'], textile: ['fabric'], fabric: ['textile'], tailor: ['sewing', 'fabric'], fashion: ['clothing'], garden: ['plant', 'flower'], farm: ['field', 'farmland'], city: ['street', 'urban'], train: ['railway', 'station'], concert: ['music', 'stage'], music: ['concert', 'record'], book: ['library', 'reading'], print: ['printing', 'press'], skate: ['skateboard', 'skatepark'], running: ['runner', 'marathon'], gym: ['fitness'], yoga: ['wellness'], lab: ['science', 'laboratory'], doctor: ['clinic', 'medical'], kid: ['child', 'children'], dog: ['pet'], cat: ['pet'] };

async function runPhotos() {
  if (!existsSync(LIBRARY_PATH)) {
    console.error(`no photo library at ${LIBRARY_PATH}`);
    process.exit(1);
  }
  const library = JSON.parse(readFileSync(LIBRARY_PATH, 'utf8')).photos;
  const subjects = positionals();
  if (!subjects.length) {
    showUsage();
    process.exit(2);
  }
  const count = Math.max(1, Number(readFlag('n', 3)) || 3);
  const orient = readFlag('orient', '');
  const themeSlug = readFlag('theme', '');
  let header = null;
  let treatment = { css: '', bad: [] };
  if (themeSlug) {
    const file = join(THEME_DIR, `${themeSlug}.md`);
    if (!slugOk(themeSlug) || !existsSync(file)) {
      console.error(`no theme at ${file}`);
      process.exit(1);
    }
    const source = readFileSync(file, 'utf8');
    header = readThemeHeader(source, file);
    treatment = treatmentCss(header.photo, tokensFrom(source, file));
    if (treatment.bad.length) console.error(`${themeSlug}'s photo: line: ${treatment.bad.join('; ')}`);
  }
  const recent = new Set(readBuildLog(readFlag('log', '.slopguard/log.json')).slice(0, 5).flatMap((row) => Array.isArray(row.photos) ? row.photos : []));
  const avoidPath = readFlag('avoid', '');
  const avoidText = avoidPath && existsSync(avoidPath) ? readFileSync(avoidPath, 'utf8') : '';
  const avoid = { has: (id) => !!avoidText && (avoidText.includes(id) || avoidText.includes(id.replace(/ /g, '_'))) };
  const orientationOf = (photo) => {
    const ratio = photo.w / photo.h;
    return ratio > 1.18 ? 'landscape' : ratio < 0.85 ? 'portrait' : 'square';
  };
  const PHOTO_STOP = new Set(['seen', 'from', 'with', 'into', 'onto', 'over', 'under', 'behind', 'above', 'below', 'beside', 'near', 'close', 'view', 'shot', 'photo', 'image', 'picture', 'some', 'very', 'one', 'two', 'three', 'each', 'every', 'its', 'their', 'his', 'her', 'who', 'where', 'while', 'up', 'down', 'out']);
  const docs = library.map((photo) => {
    const terms = new Set();
    for (const tag of photo.tags) for (const word of splitWords(tag)) terms.add(stemWord(word));
    for (const word of splitWords(photo.subject)) terms.add(stemWord(word));
    terms.add(stemWord(photo.cat));
    return terms;
  });
  const docFreq = new Map();
  for (const doc of docs) for (const word of doc) docFreq.set(word, (docFreq.get(word) || 0) + 1);
  const idf = (word) => Math.log((library.length + 1) / ((docFreq.get(word) || 0) + 1)) + 0.3;
  // Close scores rotate from build to build, so two pages on one subject rarely share their photographs; --seed repeats a pick.
  const jitter = seededStream(`photos·${readFlag('seed', '') || randomBytes(3).toString('hex')}`);
  const used = new Set();
  const results = [];
  for (const subject of subjects) {
    const query = [...new Set(contentWords(subject).map(stemWord))].filter((w) => !PHOTO_STOP.has(w));
    const total = query.reduce((sum, w) => sum + idf(w), 0) || 1;
    const wantFace = /\b(portrait|face|person|people)\b/i.test(subject);
    const scored = library.map((photo, i) => {
      if (used.has(photo.id) || avoid.has(photo.id) || (orient && orientationOf(photo) !== orient)) return null;
      const doc = docs[i];
      let got = 0;
      const missing = [];
      for (const word of query) {
        if (doc.has(word)) {
          got += idf(word);
        } else if ((SYNONYMS[word] || []).some((alt) => doc.has(stemWord(alt)))) {
          got += 0.7 * idf(word);
        } else if ([...doc].some((term) => {
          let shared = 0;
          while (shared < term.length && shared < word.length && term[shared] === word[shared]) shared += 1;
          return shared >= 5 || (shared >= 4 && Math.max(term.length, word.length) <= 6 && shared >= 0.8 * Math.min(term.length, word.length));
        })) {
          got += 0.8 * idf(word);
        } else {
          missing.push(word);
        }
      }
      const coverage = got / total;
      if (coverage < 0.45) return null;
      let score = coverage * 10;
      for (const tag of photo.tags) if (tag.includes(' ') && subject.toLowerCase().includes(tag)) score += 1;
      if (photo.q === 3) score += 0.8;
      if (photo.tags.includes('overused')) score -= 0.8;
      if (photo.people === 'face' && !wantFace) score -= 3;
      if (recent.has(photo.id)) score -= 4;
      score += jitter() * (readFlag('seed', '') ? 4 : 2.5);
      if (header) {
        if (header.paper.band === 'dark' && photo.tone !== 'light') score += 0.3;
        if (header.paper.band === 'light' && photo.tone !== 'dark') score += 0.15;
        if ((header.accent.band === 'warm') === (photo.temp === 'warm')) score += 0.2;
      }
      return { p: photo, s: score, cov: coverage, missing };
    }).filter(Boolean).sort((a, b) => b.s - a.s).slice(0, count);
    for (const { p } of scored) used.add(p.id);
    results.push({ subject, picks: scored.map(({ p, s, cov, missing }) => ({ ...p, orient: orientationOf(p), score: Math.round(s * 10) / 10, match: cov >= 0.75 ? 'close' : 'partial', ...(missing.length ? { missing } : {}), sizes: widthsFor(p), credit: creditFor(p) })) });
  }
  const saveDir = readFlag('save', '');
  if (saveDir) {
    mkdirSync(resolve(saveDir), { recursive: true });
    for (const row of results) {
      for (const pick of row.picks) {
        const width = pick.sizes[pick.sizes.length - 1];
        const file = join(resolve(saveDir), `${savedName(pick.id)}-${width}.jpg`);
        try {
          const url = thumbFor(pick, width);
          if (!url.startsWith('https://images.unsplash.com/')) throw new Error('not an Unsplash photo');
          let response;
          for (let attempt = 0; attempt < 4; attempt += 1) {
            response = await fetch(url, { headers: { 'User-Agent': 'slopguard/0.1.0 (https://github.com/drewdestar/slop-guard; theme.mjs photos --save)' }, signal: AbortSignal.timeout(60000) });
            if (response.status !== 429) break;
            await new Promise((done) => setTimeout(done, 10000 * (attempt + 1)));
          }
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          if (!/^image\//.test(response.headers.get('content-type') || '')) throw new Error(`not an image (${response.headers.get('content-type') || 'no content-type'})`);
          writeFileSync(file, Buffer.from(await response.arrayBuffer()));
          pick.saved = file;
        } catch (err) {
          pick.saved = null;
          pick.error = String(err.message || err);
        }
      }
    }
  }
  if (hasFlag('json')) {
    console.log(JSON.stringify({ theme: themeSlug || null, treatment: header ? header.photo || 'natural' : null, subjects: results }));
    return;
  }
  if (header) console.log(`treatment: ${header.photo || 'natural'} (${themeSlug})${treatment.css ? '. It is CSS on every picture in a slot, written into base.css by the scaffold; a page built without it adds:\n' + treatment.css : ', no filter'}`);
  for (const row of results) {
    console.log(`\n"${row.subject}"${row.picks.length ? '' : ': nothing in the library fits; try other words (the place, the material, the action), or leave a slot for the user\'s photo'}`);
    for (const pick of row.picks) {
      const src = pick.saved || thumbFor(pick, pick.sizes.includes(1280) ? 1280 : pick.sizes[pick.sizes.length - 1]);
      const srcset = pick.saved ? '' : ` srcset="${pick.sizes.map((w) => `${thumbFor(pick, w)} ${w}w`).join(', ')}"`;
      const position = pick.fp ? ` style="object-position: ${Math.round(pick.fp[0] * 100)}% ${Math.round(pick.fp[1] * 100)}%"` : '';
      console.log(`  ${pick.subject} · ${pick.w}x${pick.h} ${pick.orient} · ${pick.tone}, ${pick.temp}${pick.people !== 'none' ? `, ${pick.people}` : ''}${pick.match === 'partial' ? ` · partial match, no ${pick.missing.join(', ')}` : ''}${pick.error ? ` · not saved: ${pick.error}` : ''}`);
      const [imgW, imgH] = pick.saved ? [pick.sizes[pick.sizes.length - 1], Math.round(pick.h * pick.sizes[pick.sizes.length - 1] / pick.w)] : [pick.w, pick.h];
      console.log(`    <img src="${src}"${srcset}${pick.saved ? '' : ' sizes="100vw"'} width="${imgW}" height="${imgH}" alt="${pick.subject}"${position}>`);
      console.log(`    credit: ${pick.credit}`);
    }
  }
  console.log('\nset sizes to the layout (50vw for a half, 100vw full-bleed) and crop with the frame (aspect-ratio and object-fit: cover; object-position keeps the subject). Every photo carries its credit on the page: one line in the footer, "Photographs: <credit>, <credit>", each linked to its page (imagery.md § 2). Log the ids in the entry\'s photos list.');
}

const THUMB_WIDTHS = [960, 1280, 1920];
// The file name --save writes, which the checker maps back to the library entry for its credit.
function savedName(id) {
  return id.replace(/\.[a-z]+$/i, '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || `photo-${createHash('sha1').update(id).digest('hex').slice(0, 10)}`;
}
// The library serves thumbnails at standard widths only, and none at or past the original's width.
function widthsFor(photo) {
  const widths = THUMB_WIDTHS.filter((x) => x < photo.w);
  return widths.length ? widths : [THUMB_WIDTHS[0]];
}
function thumbFor(photo, width) {
  if (/[?&]w=\d+/.test(photo.file)) return photo.file.replace(/([?&])w=\d+/, `$1w=${width}`);
  return `${photo.file}${photo.file.includes('?') ? '&' : '?'}w=${width}`;
}
function creditFor(photo) {
  return `<a href="${photo.page}">${photo.author}</a> (${photo.license})`;
}

const SCALE = `  --space-3xs: 2px; --space-2xs: 4px; --space-xs: 8px; --space-sm: 12px; --space-md: 16px; --space-lg: 24px; --space-xl: 40px; --space-2xl: 64px; --space-3xl: 96px; --space-4xl: 144px;
  --text-xs: 0.8125rem; --text-sm: 0.875rem; --text-md: 1rem; --text-lg: 1.25rem; --text-xl: 1.5625rem; --text-2xl: 1.953rem; --text-3xl: 2.441rem;
  --text-display-s: clamp(2.25rem, 4vw + 0.5rem, 3.75rem); --text-display: clamp(2.75rem, 5vw + 1rem, 5.25rem);
  --text-section: clamp(2rem, 2.5vw + 1rem, 3.5rem); --text-title: clamp(1.25rem, 0.75vw + 0.875rem, 1.625rem); --text-lead: clamp(1.125rem, 0.35vw + 1rem, 1.375rem);
  --ease-out: cubic-bezier(0.16, 1, 0.3, 1); --ease-in: cubic-bezier(0.7, 0, 0.84, 0); --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);
  --dur-micro: 120ms; --dur-short: 220ms; --dur-long: 420ms;
  --color-error: oklch(52% 0.19 27); --color-success: oklch(50% 0.12 150);
  --container: 1440px; --gutter: 64px; --gap-columns: 32px; --section-gap-s: 120px; --section-gap: 144px; --section-gap-l: 176px;
  --z-base: 1; --z-raised: 10; --z-dropdown: 100; --z-sticky: 200; --z-sticky-nav: 300; --z-modal: 400; --z-toast: 500; --z-tooltip: 600;`;

const CUSTOM_TOKENS = `  --color-paper: FILL ME; --color-paper-2: FILL ME; --color-paper-3: FILL ME;
  --color-ink: FILL ME; --color-ink-2: FILL ME; --color-muted: FILL ME;
  --color-rule: FILL ME;
  --color-accent: FILL ME; --color-accent-ink: FILL ME; --color-focus: FILL ME;
  --font-display: "FILL ME", ui-serif, serif; --font-body: "FILL ME", ui-sans-serif, system-ui, sans-serif; --font-outlier: var(--font-body);
  --radius-card: 4px; --radius-pill: 999px; --rule-hair: 1px; --shadow-card: none;
  --tracking-display: -0.02em;`;

const BASE_RULES = `*, *::before, *::after { box-sizing: border-box; }
html, body { overflow-x: clip; }
html { scrollbar-color: var(--color-muted) var(--color-paper); scroll-padding-top: var(--space-3xl); }
body { margin: 0; background: var(--color-paper); color: var(--color-ink); font-family: var(--font-body); font-size: var(--text-md); line-height: 1.55; -webkit-font-smoothing: antialiased; caret-color: var(--color-accent); }
::selection { background: color-mix(in oklab, var(--color-accent) 22%, transparent); color: var(--color-ink); }
:focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px; }
a { color: inherit; text-decoration-thickness: 1px; text-underline-offset: 0.16em; }
h1, h2, h3 { margin: 0; font-family: var(--font-display); font-weight: var(--display-weight, 700); font-synthesis: none; letter-spacing: var(--tracking-display); line-height: 1.05; overflow-wrap: break-word; min-width: 0; text-wrap: balance; }
h1 { max-width: 20ch; font-size: var(--text-display); } h2 { max-width: 30ch; font-size: var(--text-section); } h3 { max-width: 40ch; font-size: var(--text-title); line-height: 1.2; }
.lead { font-size: var(--text-lead); line-height: 1.45; max-width: 52ch; }
p { margin: 0; text-wrap: pretty; }
p:not([class]) { max-width: 65ch; }
img, video { max-width: 100%; height: auto; display: block; }
svg { display: block; }
[hidden] { display: none !important; }
button, input, select, textarea { font: inherit; }
.container { width: 100%; max-width: var(--container); margin-inline: auto; padding-inline: var(--gutter); box-sizing: border-box; }
.num, .figure, td.num { font-variant-numeric: tabular-nums; }
.visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
[data-slot] { position: relative; overflow: hidden; background: linear-gradient(160deg, var(--color-paper-2, var(--color-paper)), var(--color-paper-3, var(--color-paper))); }
[data-slot] > img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: 1; }
[data-slot]:has(> img) > :not(img):not([data-keep]) { display: none !important; }
@media (max-width: 60rem) { :root { --gutter: 24px; --section-gap-s: 80px; --section-gap: 96px; --section-gap-l: 120px; } }
@media (max-width: 40rem) { :root { --gutter: 16px; --section-gap-s: 56px; --section-gap: 72px; --section-gap-l: 96px; --gap-columns: 16px; } }
@media (prefers-reduced-motion: reduce) { *:not(.keep-motion), *:not(.keep-motion)::before, *:not(.keep-motion)::after { animation-duration: 0.01ms !important; animation-iteration-count: 1 !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; } }`;

// A custom run sets its own type: its base keeps the shared rules and
// drops the heading sizes, weight, leading and measure.
const BASE_CUSTOM = BASE_RULES.replace(/^h1, h2, h3 \{[^}]*\}$/m, 'h1, h2, h3 { margin: 0; font-family: var(--font-display); font-synthesis: none; overflow-wrap: break-word; min-width: 0; text-wrap: balance; }').replace(/^h1 \{ max-width[^\n]*\n/m, '').replace(/^\.lead \{[^\n]*\n/m, '');

const SLOTS_JS = `window.slopguardSlots = (m) => { for (const [k, v] of Object.entries(m)) { const s = document.querySelector(\`[data-slot="\${k}"]\`); if (!s) continue; const im = new Image(); im.src = typeof v === 'string' ? v : v.src; im.alt = (typeof v === 'object' && v.alt) || s.dataset.alt || ''; s.querySelectorAll(':scope > img').forEach((o) => o.remove()); s.prepend(im); } };\ndocument.querySelectorAll('[data-slot] img').forEach((i) => { if (i.complete && !i.naturalWidth) i.remove(); else i.addEventListener('error', () => i.remove(), { once: true }); });`;

function runScaffold() {
  const brand = hasFlag('brand');
  const custom = hasFlag('custom') || brand;
  const depth = readFlag('redesign', '');
  if (depth && !['polish', 'restyle', 'full'].includes(depth)) {
    console.error('--redesign takes polish, restyle or full');
    process.exit(2);
  }
  const tail = depth ? ` · redesign: ${depth}` : '';
  const slug = custom ? null : positionals()[0];
  if (!custom && !slug) {
    showUsage();
    process.exit(2);
  }
  const app = readFlag('scope', '') === 'app';
  const sheet = ['src/index.css', 'src/app/globals.css', 'app/globals.css', 'src/styles/globals.css', 'styles/globals.css', 'src/styles/global.css', 'src/main.css', 'src/styles.css', 'src/global.css', 'src/app.css', 'src/App.css', 'app/app.css'].find((f) => existsSync(f));
  const dir = resolve(readFlag('dir', sheet ? dirname(sheet) : '.'));
  let name = 'custom world';
  let tokens = CUSTOM_TOKENS;
  let header = null;
  if (!custom) {
    const file = join(THEME_DIR, `${slug}.md`);
    if (!slugOk(slug) || !existsSync(file)) {
      console.error(`no theme at ${file}; run \`theme.mjs list\` for the slugs`);
      process.exit(1);
    }
    const source = readFileSync(file, 'utf8');
    header = readThemeHeader(source, file);
    name = header.name;
    tokens = tokenBlock(source, file);
  }
  const tokensOut = join(dir, 'tokens.css');
  const baseOut = join(dir, 'base.css');
  for (const outFile of [tokensOut, baseOut]) {
    if (existsSync(outFile) && !hasFlag('force')) {
      console.error(`${outFile} exists; pass --force to overwrite it`);
      process.exit(1);
    }
  }
  mkdirSync(dir, { recursive: true });
  const dark = header && header.paper.band === 'dark';
  const sized = app ? SCALE.replace(/  --text-xs:[^\n]*\n  --text-display-s:[^\n]*\n  --text-section:[^\n]*\n/, '  --text-xs: 0.75rem; --text-sm: 0.875rem; --text-md: 1rem; --text-lg: 1.2rem; --text-xl: 1.44rem; --text-2xl: 1.728rem; --text-3xl: 2.074rem;\n  --text-display-s: 1.44rem; --text-display: 1.728rem; --text-section: 1.2rem; --text-title: 1rem; --text-lead: 1rem;\n') : SCALE;
  const scale = dark ? sized.replace('--color-error: oklch(52% 0.19 27); --color-success: oklch(50% 0.12 150);', '--color-error: oklch(72% 0.15 27); --color-success: oklch(76% 0.13 150);') : sized;
  const sheetSource = sheet ? readFileSync(sheet, 'utf8') : '';
  const tailwind4 = /@import\s+["']tailwindcss/.test(sheetSource);
  const tailwind3 = !tailwind4 && /@tailwind\s+(?:base|utilities)\b/.test(sheetSource);
  const scheme = header ? `  color-scheme: ${dark ? 'dark' : 'light'};\n` : '';
  const decls = `${scale}\n${tokens}`.split(/;(?![^()]*\))(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((d) => d.trim()).filter(Boolean);
  const themed = decls.filter((d) => /^--(color|font|text|tracking|radius|shadow|ease)-/.test(d));
  const tokensCss = tailwind4
    ? `@theme static {\n${themed.map((d) => `  ${d};`).join('\n')}\n}\n:root {\n${scheme}${decls.filter((d) => !themed.includes(d)).map((d) => `  ${d};`).join('\n')}\n}\n`
    : `:root {\n${scheme}${scale}\n${tokens}\n}\n`;
  writeFileSync(tokensOut, tokensCss);
  const ownSelection = !custom && /## Build hint[\s\S]*?(::selection\s*\{[^}]*\})/.exec(readFileSync(join(THEME_DIR, `${slug}.md`), 'utf8'));
  const base = ownSelection ? BASE_RULES.replace(/::selection \{[^}]*\}/, ownSelection[1].replace(/\s+/g, ' ')) : custom && !brand ? BASE_CUSTOM : BASE_RULES;
  const mediaSteps = base.split('\n').filter((line) => /^@media[^{]*\{\s*:root/.test(line));
  const photoCss = custom ? '' : treatmentCss(header.photo, tokensFrom(readFileSync(join(THEME_DIR, `${slug}.md`), 'utf8'), slug)).css;
  writeFileSync(baseOut, (tailwind4 ? base.split('\n').filter((line) => !mediaSteps.includes(line)).join('\n') : base) + (photoCss ? `\n/* photographs: ${header.photo} */\n${photoCss}` : '') + '\n');
  if (tailwind4) writeFileSync(tokensOut, readFileSync(tokensOut, 'utf8') + mediaSteps.join('\n') + '\n');
  const themeSource = custom ? '' : readFileSync(join(THEME_DIR, `${slug}.md`), 'utf8');
  const dialMatch = /stated in the stamp \(`([a-z0-9-]+):/.exec(themeSource);
  const themeLabel = brand ? 'brand' : custom ? 'custom' : `${name} (${readFlag('dealt', '') ? `deal ${readFlag('dealt', '')}` : 'by request'})`;
  const made = custom ? `\n * paper: oklch(<>) · accent: oklch(<>) · display: <face> · body: <face>` : '';
  const axes = custom ? '<paper>/<display>/<accent> · posture: <posture>' : `${axesOf(header)} · posture: ${header.posture}`;
  const kept = depth ? ', or kept' : '';
  const stamp = app
    ? `/* Slop guard · shape: app screen · genre: ${header ? header.genre : '<genre>'} · theme: ${themeLabel}${tail}${made}\n * nav: <the shell${kept}> · signature: <the one object${kept}> · states: <the ones the screens have>${dialMatch ? ` · ${dialMatch[1]}: <the dials>` : ''}\n * axes: ${axes} · contrast: pass · v${VERSION} */`
    : brand
    ? `/* Slop guard · shape: <shape, or kept> · genre: <genre> · theme: brand${tail}${made} · hero: <posture, or kept> · nav: <shape, or kept> · footer: <shape, or kept> · signature: <the one move, or kept>\n * axes: ${axes} · contrast: pass · fold: pass · v${VERSION} */`
    : custom
    ? `/* Slop guard · shape: <your name for the structure> · genre: <genre> · theme: custom${tail} · job: <subscribe|book|visit|attend|buy|try|sign up|hire|join|listen> · idea: "<one sentence>" · vibe: "<4 to 8 words>"${made} · hero: <in your own words> · nav: <shape> · footer: <shape> · imagery: <photographs, the product, or none> · signature: <the one thing a visitor remembers>\n * axes: ${axes} · contrast: pass · fold: pass · v${VERSION} */`
    : `/* Slop guard · shape: <shape${kept}> · genre: ${header.genre} · theme: ${themeLabel}${tail}${depth ? '' : ' · job: <subscribe|book|visit|attend|buy|try|sign up|hire|join|listen> · draw: <seed>'}\n * hero: <posture${kept}> · nav: <shape${kept}> · footer: <shape${kept}> · imagery: <photographs, the product, or none> · signature: <the one move>${dialMatch ? ` · ${dialMatch[1]}: <the dials>` : ''}\n * axes: ${axes} · contrast: pass · fold: pass · v${VERSION} */`;
  console.log(`wrote ${tokensOut} (${brand ? 'the shared scale; fill every --color-* and --font-* from the palette and faces the pre-flight found' : custom ? 'a starting scale, yours to rewrite; fill every --color-* and --font-* before building' : `${name} tokens plus the shared scale`}) and ${baseOut} (the base rules the Floor already decided)${sheet && !readFlag('dir', '') ? `, beside ${sheet}` : ''}`);
  if (!custom && !readFlag('dealt', '')) {
    const picture = join(THEME_DIR, `${slug}.jpg`);
    if (existsSync(picture)) console.log(`look at ${picture}: the material at full size${header.pictured ? `, from a page built as ${header.pictured}` : ''}. Take its palette balance, type voice and surfaces, never its layout; the room and the sections are layout.md.`);
  }
  console.log('');
  console.log('start the page\'s stylesheet with these lines, then write only the page:');
  console.log(stamp);
  console.log('/* Slop guard · pre-emit critique: P_ H_ E_ S_ R_ V_ · weakest: _, <what you did about it> */');
  console.log(tailwind4 || tailwind3 ? '@import "./tokens.css";' : '@import url("./tokens.css");');
  console.log(tailwind4 || tailwind3 ? '@import "./base.css" layer(base);' : '@import url("./base.css");');
  if (tailwind3) console.log('Tailwind 3: the stamp and both imports go above the @tailwind directives; an @import below them is dropped without an error.');
  if (tailwind4) console.log('Tailwind 4: both imports go below @import "tailwindcss". tokens.css is written as an @theme block, so every colour, face, size, radius, shadow and ease is a utility (bg-paper, font-display, rounded-card); export-formats.md § Tailwind v4 has the names it shares with Tailwind.');
  if (app) return;
  console.log('');
  console.log('and, only if the page has data-slot containers, once before </body>:');
  console.log(`<script>${SLOTS_JS}</script>`);
  console.log('');
  console.log(`pictures (imagery.md): node ${join(SCRIPT_DIR, 'theme.mjs')} photos "<subject>" ["<subject>" ...]${slug ? ` --theme ${slug}` : ''}`);
}

function runValidate(files) {
  let bad = 0;
  for (const file of files) {
    try {
      // Frontmatter accepts CRLF, so the CSS Build hint matchers must see
      // the same normalised text; a raw CRLF file silently skipped every hint check.
      const source = readFileSync(file, 'utf8').replace(/\r\n?/g, '\n');
      const entry = readThemeHeader(source, file);
      const problems = [];
      if (!PAPER_BANDS.has(entry.paper.band)) problems.push(`paper band ${entry.paper.band}`);
      if (!DISPLAY_CLASSES.has(entry.display.class)) problems.push(`display class ${entry.display.class}`);
      if (!ACCENT_PATTERN.test(entry.accent.band)) problems.push(`accent band ${entry.accent.band}`);
      if (!['editorial', 'modern-minimal', 'atmospheric', 'playful'].includes(entry.genre)) problems.push(`genre ${entry.genre}`);
      if (!['restrained', 'committed', 'full-palette', 'drenched'].includes(entry.posture)) problems.push(`posture ${entry.posture}`);
      if (entry.keywords.length < 8) problems.push(`only ${entry.keywords.length} keywords`);
      if (/[\u2014\u2013]/.test(source)) problems.push('contains an em or en dash');
      if (Buffer.byteLength(source) > 8000) problems.push(`${Buffer.byteLength(source)} bytes, over 8,000`);
      for (const section of ['Tokens', 'Type', 'Surfaces', 'Range', 'Controls', 'Motion', 'Voice', 'Do-nots', 'Build hint']) {
        if (!new RegExp(`^## ${section}\\b`, 'm').test(source)) problems.push(`missing the ${section} section`);
      }
      if (!/^photo:/m.test(source)) {
        problems.push('no photo: line in the header (natural, warm, muted, mono, duotone <dark> <light> or tint <token>, imagery.md § 5)');
      } else {
        const treatment = treatmentCss(/^photo:\s*(.*)$/m.exec(source)[1], tokensFrom(source, file));
        if (treatment.bad.length) problems.push(`photo: ${treatment.bad.join('; ')}`);
      }
      if (/\b(?:hand-built|hand-drawn|drawn) (?:svg|illustration|object|figure)|\bsvg (?:illustration|drawing|figure)/i.test(source)) problems.push('prescribes a drawn illustration (imagery.md § 7, gate 80)');
      for (const m of source.matchAll(/https:\/\/api\.fontshare\.com\/v2\/css\?[^"'\s>]*/g)) {
        if ((m[0].match(/f\[\]=/g) || []).length > 1) problems.push('a Fontshare link loading more than one family (Fontshare may drop all but the first; use one link per family)');
      }
      if (/^signature:/m.test(source)) problems.push('a signature: line in the header (a theme is a material; the page finds its signature in the prompt)');
      if (/object family|the one object|signature object|signature move/i.test(source)) problems.push('names an object or a signature move (a theme carries no components)');
      if (/\b(?:generous|plenty of) (?:air|whitespace|white space)|(?:air|whitespace|white space|space) (?:carr(?:y|ies)|doing|does) (?:the|every)/i.test(source)) problems.push('a rule about space (layout.md owns room and density)');
      if (/--tracking-label/.test(source)) problems.push('declares --tracking-label (labels are untracked, gate 67)');
      if (/font-variant(-caps)?:\s*[a-z-]*small-caps|small caps|small capitals|small-caps/i.test(source)) problems.push('prescribes small caps (gate 67)');
      if (/eyebrow|kicker|overline/i.test(source)) problems.push('names an eyebrow (gate 54)');
      if (/→|Learn more/.test(source)) problems.push('arrow or Learn-more copy (gate 63)');
      for (const m of source.matchAll(/^[^\n]*text-transform:\s*uppercase[^\n]*$/gm)) {
        const line = m[0];
        const spacing = /letter-spacing:\s*(-?[\d.]+)em/.exec(line);
        const isDisplay = /\.display|h1|h2|\.marquee|wordmark/.test(line);
        if (spacing && parseFloat(spacing[1]) > 0.045) problems.push(`uppercase tracked ${spacing[1]}em in the build hint (gate 67)`);
        else if (!isDisplay && /label|caption|meta|\bth\b|small|tag|chip|badge|nav|count/.test(line)) problems.push(`uppercase label rule in the build hint: ${line.trim().slice(0, 60)} (gate 67)`);
      }
      const hint = (/## Build hint[\s\S]*?```css\n([\s\S]*?)```/.exec(source) || [])[1] || '';
      for (const m of hint.matchAll(/(?:transition|animation)[^;{}]*?\b(\d{2,3})ms\b/g)) problems.push(`raw duration ${m[1]}ms in the build hint (use --dur-micro, --dur-short or --dur-long)`);
      if (/(?:transition|animation)[^;{}]*(?<![-\w])ease(?:-in-out|-in|-out)?\b/.test(hint)) problems.push('bare ease keyword in the build hint (use --ease-out, --ease-in or --ease-in-out)');
      for (const m of hint.matchAll(/(?<![-\w])(black|white)\b(?!-)/g)) problems.push(`named colour ${m[1]} in the build hint (route it through a token)`);
      for (const m of hint.matchAll(/\b(?:padding|margin|gap|row-gap|column-gap)(?:-[a-z-]+)?\s*:\s*([^;{}]+)/g)) {
        const raw = m[1].replace(/var\([^)]*\)/g, ' ').replace(/calc\([^)]*\)/g, ' ');
        for (const px of raw.match(/(?<![\w.-])(\d+)px\b/g) || []) {
          if ([2, 4, 8, 12, 16, 24, 40, 64, 96, 144].includes(parseInt(px, 10))) problems.push(`raw ${px} spacing in the build hint where a --space-* token exists (24a)`);
        }
      }
      const fence = tokenBlock(source, file);
      if (/\/\*/.test(fence)) problems.push('comment inside the token block');
      if (!existsSync(file.replace(/\.md$/, '.jpg'))) console.log(`${file}: note, no picture yet (scripts/picture.mjs)`);
      if (!/waive 22/.test(source)) {
        for (const m of fence.matchAll(/(--color-(?:paper|paper-2|paper-3|ink|ink-2|muted|rule|rule-2)):\s*oklch\(\s*[\d.]+%\s+([\d.]+)/g)) {
          if (Number(m[2]) < 0.005) problems.push(`${m[1]} chroma ${m[2]} is under the 0.005 floor (gate 22), or the file names waive 22`);
        }
      }
      for (const key of ['--color-paper', '--color-ink', '--color-muted', '--color-rule', '--color-accent', '--color-accent-ink', '--color-focus', '--font-display', '--font-body', '--radius-card', '--tracking-display', '--display-weight']) {
        if (!fence.includes(key + ':')) problems.push(`token block lacks ${key}`);
      }
      const tokens = {};
      for (const m of fence.matchAll(/(--color-[\w-]+):\s*oklch\(\s*([\d.]+)%\s+([\d.]+)\s+([\d.]+)\s*\)/g)) tokens[m[1]] = [Number(m[2]) / 100, Number(m[3]), Number(m[4])];
      const pairs = [['--color-ink-2', '--color-paper'], ['--color-muted', '--color-paper'], ['--color-muted', '--color-paper-2'], ['--color-accent-ink', '--color-accent']];
      for (const [fg, bg] of pairs) {
        if (tokens[fg] && tokens[bg]) {
          const ratio = contrastBetween(tokens[fg], tokens[bg]);
          if (ratio < 4.5) problems.push(`${fg} on ${bg} is ${ratio.toFixed(2)}:1, under 4.5 (gate 40)`);
        }
      }
      if (problems.length) {
        bad += 1;
        console.log(`${file}: ${problems.join('; ')}`);
      } else {
        console.log(`${file}: ok (${entry.name}, ${axesOf(entry)}, ${source.length} bytes)`);
      }
    } catch (err) {
      bad += 1;
      console.log(`${file}: ${err.message}`);
    }
  }
  process.exitCode = bad ? 1 : 0;
}

try {
  if (command === 'deal') runDeal();
  else if (command === 'draw') runDraw();
  else if (command === 'check') runCheck();
  else if (command === 'scaffold') runScaffold();
  else if (command === 'log') recordLogEntry();
  else if (command === 'photos') await runPhotos();
  else if (command === 'index') {
    const entries = rebuildIndex();
    console.log(`indexed ${entries.length} themes into ${INDEX_PATH}`);
  } else if (command === 'list') runList();
  else if (command === 'validate') {
    const files = rawArgs.slice(1).filter((a) => !a.startsWith('--') && basename(a) !== 'README.md');
    if (!files.length) {
      showUsage();
      process.exit(2);
    }
    runValidate(files);
  } else {
    showUsage();
    process.exit(2);
  }
} catch (err) {
  console.error(String(err.message || err));
  process.exit(1);
}
