#!/usr/bin/env node
// Image generation for Slop guard through a small provider registry.
//
// A provider is picked by name, never by hardcoded service code. The
// default provider needs no key. A keyed provider reads its key, endpoint
// and model from the environment, so this file never holds a secret and
// never names one service as the only way to make a picture.
//
// Usage:
//   node imagegen.mjs "<prompt>" [--provider pollinations|openai-compatible]
//     [--model <name>] [--size WxH] [--n <count>] [--seed <int>]
//     [--out <path>] [--endpoint <url>] [--force] [--json]
//
// Environment:
//   IMAGEGEN_PROVIDER   provider name, default "pollinations"
//   IMAGEGEN_API_KEY    key for a provider that needs one
//   IMAGEGEN_ENDPOINT   base URL for the provider, overrides the default
//   IMAGEGEN_MODEL      model name, overrides the provider default
//
// Exit codes: 0 generated or reused from cache, 1 provider or image
// failure, 2 bad usage, 3 no key for a keyed provider.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const MAX_IMAGES = 4;
export const DEFAULT_SIZE = "1024x1024";
export const DEFAULT_TIMEOUT_MS = 180000;

export const PROVIDERS = {
  pollinations: {
    needsKey: false,
    defaultModel: "flux",
    defaultEndpoint: "https://image.pollinations.ai",
  },
  "openai-compatible": {
    needsKey: true,
    defaultModel: null,
    defaultEndpoint: "https://api.openai.com/v1",
  },
};

export const PROVIDER_NAMES = Object.keys(PROVIDERS);

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

class UsageError extends Error {
  constructor(message) {
    super(message);
    this.code = "usage";
  }
}

class ProviderError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function parseArgs(argv) {
  const args = { _: [] };
  const flagsWithValue = new Set([
    "provider",
    "model",
    "size",
    "out",
    "n",
    "seed",
    "steps",
    "endpoint",
    "timeout",
  ]);
  const flagsNoValue = new Set(["force", "json", "help"]);
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--") {
      args._.push(...argv.slice(i + 1));
      break;
    }
    if (token.startsWith("--")) {
      const name = token.slice(2);
      if (flagsNoValue.has(name)) {
        args[name] = true;
      } else if (flagsWithValue.has(name)) {
        const value = argv[i + 1];
        if (value === undefined || value.startsWith("--")) {
          throw new UsageError(`--${name} needs a value`);
        }
        args[name] = value;
        i += 1;
      } else {
        throw new UsageError(`unknown flag --${name}`);
      }
    } else {
      args._.push(token);
    }
  }
  return args;
}

export function parseSize(size) {
  const match = /^(\d+)x(\d+)$/.exec(size);
  if (!match) throw new UsageError(`bad --size ${size} (want WxH, e.g. 1536x1024)`);
  const width = parseInt(match[1], 10);
  const height = parseInt(match[2], 10);
  if (width < 64 || width > 4096 || height < 64 || height > 4096) {
    throw new UsageError(`bad --size ${size} (each side must be 64 to 4096)`);
  }
  return { width, height };
}

export function parseCount(raw) {
  const n = parseInt(raw, 10);
  if (!Number.isInteger(n) || n < 1 || n > MAX_IMAGES) {
    throw new UsageError(`bad --n ${raw} (want 1 to ${MAX_IMAGES})`);
  }
  return n;
}

export function resolveConfig(env, args) {
  const provider = args.provider ?? env.IMAGEGEN_PROVIDER ?? "pollinations";
  const spec = PROVIDERS[provider];
  if (!spec) {
    throw new UsageError(
      `unknown provider ${provider} (want one of: ${PROVIDER_NAMES.join(", ")})`,
    );
  }
  const endpoint = (args.endpoint ?? env.IMAGEGEN_ENDPOINT ?? spec.defaultEndpoint).replace(
    /\/+$/,
    "",
  );
  const model = args.model ?? env.IMAGEGEN_MODEL ?? spec.defaultModel;
  if (!model) {
    throw new UsageError(
      `provider ${provider} needs a model: pass --model or set IMAGEGEN_MODEL`,
    );
  }
  return {
    provider,
    endpoint,
    model,
    apiKey: env.IMAGEGEN_API_KEY ?? null,
    needsKey: spec.needsKey,
  };
}

export function requestHash({ provider, model, prompt, size, steps, n }) {
  return createHash("sha256")
    .update([provider, model, prompt, size, steps, n].join("|"))
    .digest("hex")
    .slice(0, 16);
}

export function deriveSeed(hash) {
  return parseInt(hash.slice(0, 8), 16);
}

export function buildPollinationsUrl(endpoint, prompt, { width, height, model, seed }) {
  const query = new URLSearchParams({
    model,
    width: String(width),
    height: String(height),
    seed: String(seed),
    nologo: "true",
  });
  return `${endpoint}/prompt/${encodeURIComponent(prompt)}?${query.toString()}`;
}

// The file type comes from the bytes themselves, never from a header or
// from the name the caller asked for. Returns "png", "jpg", or null.
export function imageExtension(bytes) {
  if (bytes.length >= PNG_MAGIC.length && bytes.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC)) {
    return "png";
  }
  if (bytes.length >= JPEG_MAGIC.length && bytes.subarray(0, JPEG_MAGIC.length).equals(JPEG_MAGIC)) {
    return "jpg";
  }
  return null;
}

async function readProviderError(res, provider) {
  let detail = "";
  try {
    detail = (await res.text()).slice(0, 300);
  } catch {
    detail = "";
  }
  return new ProviderError(
    "provider-error",
    `image provider ${provider} returned ${res.status}${detail ? `: ${detail}` : ""}`,
  );
}

async function generateViaPollinations(config, request, fetchFn) {
  const images = [];
  for (let i = 0; i < request.n; i += 1) {
    const url = buildPollinationsUrl(config.endpoint, request.prompt, {
      width: request.width,
      height: request.height,
      model: config.model,
      seed: request.seed + i,
    });
    let res;
    try {
      res = await fetchFn(url, { signal: AbortSignal.timeout(request.timeoutMs) });
    } catch (error) {
      throw new ProviderError("fetch-failed", `image request failed: ${error.message ?? error}`);
    }
    if (!res.ok) throw await readProviderError(res, config.provider);
    const bytes = Buffer.from(await res.arrayBuffer());
    const ext = imageExtension(bytes);
    if (!ext) {
      throw new ProviderError(
        "bad-image",
        `image provider ${config.provider} returned bytes that are not a PNG or JPEG image`,
      );
    }
    images.push({ bytes, ext });
  }
  const exts = new Set(images.map((image) => image.ext));
  if (exts.size !== 1) {
    throw new ProviderError("mixed-format", "image provider returned mixed image formats in one batch");
  }
  return images;
}

function payloadToBuffer(item) {
  if (typeof item?.b64_json === "string" && item.b64_json.length > 0) {
    return Buffer.from(item.b64_json, "base64");
  }
  return null;
}

async function generateViaJsonApi(config, request, fetchFn) {
  const url = `${config.endpoint}/images/generations`;
  let res;
  try {
    res = await fetchFn(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        prompt: request.prompt,
        size: request.size,
        n: request.n,
        response_format: "b64_json",
      }),
      signal: AbortSignal.timeout(request.timeoutMs),
    });
  } catch (error) {
    throw new ProviderError("fetch-failed", `image request failed: ${error.message ?? error}`);
  }
  if (!res.ok) throw await readProviderError(res, config.provider);
  let data;
  try {
    data = await res.json();
  } catch {
    throw new ProviderError("bad-image", `image provider ${config.provider} returned no JSON body`);
  }
  const items = Array.isArray(data?.data) ? data.data : [];
  if (items.length !== request.n) {
    throw new ProviderError(
      "image-count",
      `image provider returned ${items.length} images; requested ${request.n}. No files were written.`,
    );
  }
  const images = [];
  for (const item of items) {
    let bytes = payloadToBuffer(item);
    if (!bytes && typeof item?.url === "string" && item.url.length > 0) {
      let fileRes;
      try {
        fileRes = await fetchFn(item.url, { signal: AbortSignal.timeout(request.timeoutMs) });
      } catch (error) {
        throw new ProviderError("fetch-failed", `image download failed: ${error.message ?? error}`);
      }
      if (!fileRes.ok) throw await readProviderError(fileRes, config.provider);
      bytes = Buffer.from(await fileRes.arrayBuffer());
    }
    if (!bytes) {
      throw new ProviderError(
        "bad-image",
        `image provider ${config.provider} returned an item with no image payload`,
      );
    }
    const ext = imageExtension(bytes);
    if (!ext) {
      throw new ProviderError(
        "bad-image",
        `image provider ${config.provider} returned bytes that are not a PNG or JPEG image`,
      );
    }
    images.push({ bytes, ext });
  }
  const exts = new Set(images.map((image) => image.ext));
  if (exts.size !== 1) {
    throw new ProviderError("mixed-format", "image provider returned mixed image formats in one batch");
  }
  return images;
}

export async function generateImages(config, request, fetchFn = fetch) {
  if (config.provider === "pollinations") return generateViaPollinations(config, request, fetchFn);
  if (config.provider === "openai-compatible") return generateViaJsonApi(config, request, fetchFn);
  throw new UsageError(`unknown provider ${config.provider}`);
}

export function stripExtension(path) {
  return path.replace(/\.[^.]+$/, "");
}

function readMeta(metaPath) {
  try {
    return JSON.parse(readFileSync(metaPath, "utf8"));
  } catch {
    return null;
  }
}

function pathsFor(stem, n, ext) {
  const paths = [];
  for (let i = 0; i < n; i += 1) {
    paths.push(n === 1 ? `${stem}.${ext}` : `${stem}-${i + 1}.${ext}`);
  }
  return paths;
}

function findCached(stem, metaPath, n, explicit, hash) {
  const meta = readMeta(metaPath);
  if (explicit && (!meta || meta.hash !== hash)) return null;
  const exts = [];
  if (meta?.ext) exts.push(meta.ext);
  for (const ext of ["png", "jpg"]) if (!exts.includes(ext)) exts.push(ext);
  for (const ext of exts) {
    const paths = pathsFor(stem, n, ext);
    if (paths.every((path) => existsSync(path))) {
      return { paths, ext };
    }
  }
  return null;
}

const HELP = `imagegen: generate pictures through a configured provider.

usage: node imagegen.mjs "<prompt>" [--provider <name>] [--model <name>]
  [--size WxH] [--n <count>] [--seed <int>] [--out <path>]
  [--endpoint <url>] [--force] [--json]

providers: ${PROVIDER_NAMES.join(", ")}
  pollinations       no key needed, images come back as files over GET
  openai-compatible  needs IMAGEGEN_API_KEY, IMAGEGEN_ENDPOINT, IMAGEGEN_MODEL

env: IMAGEGEN_PROVIDER (default pollinations), IMAGEGEN_API_KEY,
  IMAGEGEN_ENDPOINT, IMAGEGEN_MODEL.
`;

export async function runCli(argv, env = process.env, fetchFn = fetch) {
  const fail = (error, code) => {
    const message = error instanceof Error ? error.message : String(error);
    const name = error instanceof Error && error.code ? error.code : message;
    const body = { error: name, message };
    if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(body)}\n`);
    else process.stderr.write(`${body.message}\n`);
    return code;
  };

  let args;
  try {
    args = parseArgs(argv);
  } catch (error) {
    return fail(error.message, 2);
  }
  if (args.help) {
    process.stdout.write(HELP);
    return 0;
  }
  const prompt = args._.join(" ").trim();
  if (!prompt) {
    return fail('usage: node imagegen.mjs "<prompt>" [--provider ...] [--model ...] [--size WxH] [--out path]', 2);
  }

  let size;
  let n;
  let config;
  try {
    size = parseSize(args.size ?? DEFAULT_SIZE);
    n = parseCount(args.n ?? "1");
    config = resolveConfig(env, args);
  } catch (error) {
    return fail(error.message, 2);
  }
  const steps = parseInt(args.steps ?? "4", 10);
  if (!Number.isInteger(steps) || steps < 1) return fail("bad --steps (want a whole number of 1 or more)", 2);
  const timeoutMs = parseInt(args.timeout ?? String(DEFAULT_TIMEOUT_MS), 10);
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1000) {
    return fail("bad --timeout (want milliseconds, 1000 or more)", 2);
  }

  const hash = requestHash({
    provider: config.provider,
    model: config.model,
    prompt,
    size: args.size ?? DEFAULT_SIZE,
    steps,
    n,
  });
  const seed = args.seed !== undefined ? parseInt(args.seed, 10) : deriveSeed(hash);
  if (!Number.isInteger(seed)) return fail("bad --seed (want a whole number)", 2);

  const explicit = Boolean(args.out);
  const stem = explicit
    ? stripExtension(resolve(args.out))
    : join(process.cwd(), ".slopguard", "img-cache", hash);
  const metaPath = `${stem}.json`;

  if (!args.force) {
    const cached = findCached(stem, metaPath, n, explicit, hash);
    if (cached) {
      const obj = {
        path: cached.paths[0],
        paths: cached.paths,
        cached: true,
        provider: config.provider,
        model: config.model,
        prompt,
      };
      if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(obj)}\n`);
      else process.stdout.write(`${cached.paths[0]}\n`);
      return 0;
    }
  }

  if (config.needsKey && !config.apiKey) {
    const body = {
      error: "no-key",
      message:
        `IMAGEGEN_API_KEY is not set for provider ${config.provider}. ` +
        "Image generation is opt-in; use the typography-only or placeholder path instead. " +
        "Set IMAGEGEN_API_KEY (with IMAGEGEN_ENDPOINT and IMAGEGEN_MODEL for a keyed provider), " +
        "or run with --provider pollinations, which needs no key.",
    };
    if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(body)}\n`);
    else process.stderr.write(`${body.message}\n`);
    return 3;
  }

  const request = {
    prompt,
    size: args.size ?? DEFAULT_SIZE,
    width: size.width,
    height: size.height,
    steps,
    n,
    seed,
    timeoutMs,
  };
  let images;
  try {
    images = await generateImages(config, request, fetchFn);
  } catch (error) {
    if (error instanceof ProviderError) return fail(error, 1);
    return fail(`image generation failed: ${error?.message ?? error}`, 1);
  }
  if (images.length !== n) {
    return fail(`image provider returned ${images.length} images; requested ${n}. No files were written.`, 1);
  }

  const ext = images[0].ext;
  const paths = pathsFor(stem, n, ext);
  mkdirSync(dirname(paths[0]), { recursive: true });
  images.forEach((image, i) => writeFileSync(paths[i], image.bytes));
  const provenance = {
    provider: config.provider,
    model: config.model,
    prompt,
    size: request.size,
    steps,
    n,
    seed,
    hash,
    ext,
    files: paths.map((path) => basename(path)),
    generatedVia: config.provider,
    note: "generated asset; check before shipping; verify licensing",
    at: new Date().toISOString().slice(0, 10),
  };
  writeFileSync(metaPath, `${JSON.stringify(provenance, null, 2)}\n`);
  const obj = {
    path: paths[0],
    paths,
    cached: false,
    provider: config.provider,
    model: config.model,
    prompt,
    provenance,
  };
  if (argv.includes("--json")) process.stdout.write(`${JSON.stringify(obj)}\n`);
  else process.stdout.write(`${paths[0]}\n`);
  return 0;
}

const isMain =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;

if (isMain) {
  process.exitCode = await runCli(process.argv.slice(2));
}
