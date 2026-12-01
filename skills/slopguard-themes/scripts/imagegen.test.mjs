// Tests for imagegen.mjs: provider registry, cache reuse, batch safety,
// and the keyless provider path. Live network is only used by the single
// test gated on LIVE_IMAGEGEN=1; everything else runs on a fetch mock
// injected with --import, so the suite stays offline by default.

import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import {
  buildPollinationsUrl,
  imageExtension,
  requestHash,
  deriveSeed,
  resolveConfig,
  parseSize,
  parseCount,
} from "./imagegen.mjs";

const script = fileURLToPath(new URL("./imagegen.mjs", import.meta.url));
const prompt = "Rye loaves on a flour-dusted counter";
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jUioAAAAASUVORK5CYII=",
  "base64",
);
const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("fake jpeg bytes")]);

function baseEnv(extra = {}) {
  const env = { ...process.env };
  delete env.IMAGEGEN_API_KEY;
  delete env.IMAGEGEN_ENDPOINT;
  delete env.IMAGEGEN_MODEL;
  delete env.IMAGEGEN_PROVIDER;
  return { ...env, ...extra };
}

function preloadMock(dir, body) {
  const preload = join(dir, "mock-fetch.mjs");
  writeFileSync(preload, `globalThis.fetch = async () => (${body});`);
  return preload;
}

function runCli(dir, args, env, preload) {
  const fullArgs = preload
    ? ["--import", pathToFileURL(preload).href, script, ...args]
    : [script, ...args];
  return spawnSync(process.execPath, fullArgs, { cwd: dir, env, encoding: "utf8", timeout: 10000 });
}

function cacheSetup(n, explicit, ext) {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-"));
  const hash = requestHash({
    provider: "pollinations",
    model: "flux",
    prompt,
    size: "1024x1024",
    steps: 4,
    n,
  });
  const bytes = ext === "jpg" ? jpg : png;
  const output = explicit
    ? join(dir, "chosen.png")
    : join(dir, ".slopguard", "img-cache", `${hash}.${ext}`);
  mkdirSync(dirname(output), { recursive: true });
  const stem = output.replace(/\.[^.]+$/, "");
  const paths = Array.from({ length: n }, (_, i) =>
    n === 1 ? `${stem}.${ext}` : `${stem}-${i + 1}.${ext}`,
  );
  for (const path of paths) writeFileSync(path, bytes);
  writeFileSync(
    `${stem}.json`,
    JSON.stringify({ hash, ext, files: paths.map((path) => path.split(/[\\/]/).pop()) }),
  );
  return { dir, hash, output, stem, paths, bytes };
}

function cleanup(dir) {
  rmSync(dir, { recursive: true, force: true });
}

test("pollinations URL encodes the prompt and carries size, model, seed", () => {
  const url = buildPollinationsUrl("https://image.pollinations.ai", "rye loaves & jam", {
    width: 512,
    height: 256,
    model: "flux",
    seed: 7,
  });
  assert.ok(url.startsWith("https://image.pollinations.ai/prompt/rye%20loaves%20%26%20jam?"));
  assert.ok(url.includes("width=512"));
  assert.ok(url.includes("height=256"));
  assert.ok(url.includes("model=flux"));
  assert.ok(url.includes("seed=7"));
  assert.ok(url.includes("nologo=true"));
});

test("imageExtension reads PNG and JPEG magic bytes, rejects text", () => {
  assert.equal(imageExtension(png), "png");
  assert.equal(imageExtension(jpg), "jpg");
  assert.equal(imageExtension(Buffer.from("not an image")), null);
});

test("requestHash is stable and prompt sensitive; seed derives from it", () => {
  const first = { provider: "pollinations", model: "flux", prompt, size: "1024x1024", steps: 4, n: 1 };
  assert.equal(requestHash(first), requestHash(first));
  assert.notEqual(requestHash(first), requestHash({ ...first, prompt: "other loaves" }));
  assert.equal(deriveSeed(requestHash(first)), deriveSeed(requestHash(first)));
});

test("resolveConfig defaults to the keyless provider and rejects unknowns", () => {
  const config = resolveConfig({}, {});
  assert.equal(config.provider, "pollinations");
  assert.equal(config.needsKey, false);
  assert.equal(config.model, "flux");
  assert.throws(() => resolveConfig({}, { provider: "no-such-provider" }), /unknown provider/);
  assert.throws(
    () => resolveConfig({ IMAGEGEN_PROVIDER: "openai-compatible" }, {}),
    /needs a model/,
  );
  const keyed = resolveConfig(
    { IMAGEGEN_PROVIDER: "openai-compatible", IMAGEGEN_MODEL: "test-model" },
    {},
  );
  assert.equal(keyed.needsKey, true);
  assert.equal(keyed.model, "test-model");
});

test("parseSize and parseCount reject bad values", () => {
  assert.deepEqual(parseSize("1536x1024"), { width: 1536, height: 1024 });
  assert.throws(() => parseSize("wide"), /bad --size/);
  assert.throws(() => parseSize("10x10"), /bad --size/);
  assert.equal(parseCount("2"), 2);
  assert.throws(() => parseCount("0"), /bad --n/);
  assert.throws(() => parseCount("5"), /bad --n/);
});

for (const explicit of [false, true]) {
  test(`reuse all cached batch images${explicit ? " at explicit output" : " in default cache"}`, () => {
    const { dir, output, paths } = cacheSetup(2, explicit, "png");
    try {
      const args = [prompt, "--n", "2", "--json", ...(explicit ? ["--out", output] : [])];
      const result = runCli(dir, args, baseEnv());
      assert.equal(result.error, undefined);
      assert.equal(result.status, 0, result.stderr);
      const report = JSON.parse(result.stdout);
      assert.equal(report.cached, true);
      assert.equal(report.provider, "pollinations");
      // Compare resolved paths: on macOS tmpdir() is /var/folders/... while
      // the CLI reports the real path /private/var/folders/..., and both
      // name the same files. The arrow wrapper matters: Array.map passes
      // (value, index, array) and realpathSync would read the index as
      // its options argument.
      assert.deepEqual(report.paths.map((p) => realpathSync(p)), paths.map((p) => realpathSync(p)));
      for (const path of paths) assert.deepEqual(readFileSync(path), png);
    } finally {
      cleanup(dir);
    }
  });
}

test("explicit output from a different request is not reused", () => {
  const { dir, output, stem } = cacheSetup(2, true, "png");
  try {
    writeFileSync(`${stem}.json`, JSON.stringify({ hash: "another-request", ext: "png" }));
    const env = baseEnv({
      IMAGEGEN_PROVIDER: "openai-compatible",
      IMAGEGEN_MODEL: "test-model",
    });
    const result = runCli(dir, [prompt, "--n", "2", "--out", output, "--json"], env);
    assert.equal(result.status, 3, result.stdout);
    assert.equal(JSON.parse(result.stdout).error, "no-key");
  } finally {
    cleanup(dir);
  }
});

test("missing middle image and force bypass do not report cache hits", () => {
  const { dir, output, paths } = cacheSetup(3, true, "png");
  try {
    const env = baseEnv({
      IMAGEGEN_PROVIDER: "openai-compatible",
      IMAGEGEN_MODEL: "test-model",
    });
    const forced = runCli(dir, [prompt, "--n", "3", "--out", output, "--force", "--json"], env);
    assert.equal(forced.status, 3, forced.stdout);
    assert.equal(JSON.parse(forced.stdout).error, "no-key");
    rmSync(paths[1]);
    const result = runCli(dir, [prompt, "--n", "3", "--out", output, "--json"], env);
    assert.equal(result.status, 3, result.stdout);
    assert.equal(JSON.parse(result.stdout).error, "no-key");
  } finally {
    cleanup(dir);
  }
});

function jsonApiCase(label, items, expectedError) {
  test(`reject ${label} before overwriting output`, () => {
    const { dir, output, stem, paths } = cacheSetup(2, true, "png");
    try {
      const before = [`${stem}.json`, ...paths].map((file) => readFileSync(file));
      const preload = preloadMock(
        dir,
        `({ ok: true, json: async () => ({ data: ${JSON.stringify(items)} }) })`,
      );
      const env = baseEnv({
        IMAGEGEN_PROVIDER: "openai-compatible",
        IMAGEGEN_MODEL: "test-model",
        IMAGEGEN_API_KEY: "offline-test-key",
      });
      const result = runCli(
        dir,
        [prompt, "--n", "2", "--force", "--out", output, "--json"],
        env,
        preload,
      );
      assert.equal(result.error, undefined);
      assert.equal(result.status, 1, result.stdout);
      assert.equal(JSON.parse(result.stdout).error, expectedError);
      assert.deepEqual([`${stem}.json`, ...paths].map((file) => readFileSync(file)), before);
    } finally {
      cleanup(dir);
    }
  });
}

const onePng = { b64_json: png.toString("base64") };
jsonApiCase("partial batch", [onePng], "image-count");
jsonApiCase("missing payload", [onePng, {}], "bad-image");
jsonApiCase(
  "excess batch",
  [onePng, onePng, onePng],
  "image-count",
);

test("complete generated batch writes every requested image", () => {
  const { dir, output, stem, paths } = cacheSetup(2, true, "png");
  try {
    const generated = png;
    const items = Array.from({ length: 2 }, () => ({ b64_json: generated.toString("base64") }));
    const preload = preloadMock(
      dir,
      `({ ok: true, json: async () => ({ data: ${JSON.stringify(items)} }) })`,
    );
    const env = baseEnv({
      IMAGEGEN_PROVIDER: "openai-compatible",
      IMAGEGEN_MODEL: "test-model",
      IMAGEGEN_API_KEY: "offline-test-key",
    });
    const result = runCli(
      dir,
      [prompt, "--n", "2", "--force", "--out", output, "--json"],
      env,
      preload,
    );
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.cached, false);
    assert.equal(report.paths.length, 2);
    assert.equal(report.provider, "openai-compatible");
    for (const file of paths) assert.deepEqual(readFileSync(file), generated);
    assert.equal(JSON.parse(readFileSync(`${stem}.json`, "utf8")).files.length, 2);
  } finally {
    cleanup(dir);
  }
});

test("keyless provider writes JPEG bytes and reuses them from cache", () => {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-keyless-"));
  try {
    const preload = preloadMock(
      dir,
      `({ ok: true, arrayBuffer: async () => new Uint8Array(${JSON.stringify([...jpg])}).buffer })`,
    );
    const out = join(dir, "still.png");
    const env = baseEnv();
    const first = runCli(dir, [prompt, "--out", out, "--json"], env, preload);
    assert.equal(first.error, undefined);
    assert.equal(first.status, 0, first.stderr);
    const report = JSON.parse(first.stdout);
    assert.equal(report.cached, false);
    assert.equal(report.provider, "pollinations");
    assert.ok(report.path.endsWith(".jpg"), report.path);
    assert.deepEqual(readFileSync(report.path), jpg);
    const meta = JSON.parse(readFileSync(report.path.replace(/\.jpg$/, ".json"), "utf8"));
    assert.equal(meta.provider, "pollinations");
    assert.equal(meta.ext, "jpg");
    const second = runCli(dir, [prompt, "--out", out, "--json"], env, preload);
    assert.equal(second.status, 0, second.stderr);
    assert.equal(JSON.parse(second.stdout).cached, true);
  } finally {
    cleanup(dir);
  }
});

test("keyless provider rejects non-image bytes and writes nothing", () => {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-badbytes-"));
  try {
    const text = Buffer.from("this is a web page, not a picture");
    const preload = preloadMock(
      dir,
      `({ ok: true, arrayBuffer: async () => new Uint8Array(${JSON.stringify([...text])}).buffer })`,
    );
    const out = join(dir, "still.png");
    const result = runCli(dir, [prompt, "--out", out, "--json"], baseEnv(), preload);
    assert.equal(result.status, 1, result.stdout);
    assert.equal(JSON.parse(result.stdout).error, "bad-image");
    assert.equal(existsSync(out), false);
    assert.equal(existsSync(join(dir, "still.jpg")), false);
  } finally {
    cleanup(dir);
  }
});

test("unknown provider is a usage error", () => {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-unknown-"));
  try {
    const result = runCli(dir, [prompt, "--provider", "no-such-provider", "--json"], baseEnv());
    assert.equal(result.status, 2, result.stdout);
    assert.match(JSON.parse(result.stdout).error, /unknown provider/);
  } finally {
    cleanup(dir);
  }
});

test("large image count stays a bounded usage error", () => {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-count-"));
  try {
    const started = performance.now();
    const result = runCli(dir, [prompt, "--n", "1000000000", "--json"], baseEnv());
    assert.equal(result.error, undefined);
    assert.equal(result.status, 2, result.stderr);
    assert.match(JSON.parse(result.stdout).error, /bad --n/);
    assert.ok(performance.now() - started < 5000);
  } finally {
    cleanup(dir);
  }
});

const liveTest = process.env.LIVE_IMAGEGEN === "1" ? test : test.skip;
liveTest("live: keyless provider returns a real image file", () => {
  const dir = mkdtempSync(join(tmpdir(), "slopguard-imagegen-live-"));
  try {
    const out = join(dir, "live.png");
    const result = runCli(
      dir,
      [prompt, "--size", "256x256", "--seed", "42", "--out", out, "--json"],
      baseEnv(),
    );
    assert.equal(result.error, undefined);
    assert.equal(result.status, 0, result.stderr);
    const report = JSON.parse(result.stdout);
    assert.equal(report.cached, false);
    const bytes = readFileSync(report.path);
    assert.ok(bytes.length > 1000, `live image is only ${bytes.length} bytes`);
    assert.ok(imageExtension(bytes) === "png" || imageExtension(bytes) === "jpg");
  } finally {
    cleanup(dir);
  }
});
