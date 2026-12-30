#!/usr/bin/env node
// Cuts stills from a film without the Curator, for the daily run that files the
// projects the owner approved with Grok. See "The daily run" in
// docs/THE-STILLS.md. Needs ffmpeg and ffprobe; no npm dependencies.
//
//   node scripts/stills/extract.mjs look --video <file> --out <dir>
//     Finds where the animation holds and writes contact sheets of those
//     moments, and times.json, to choose frames from.
//
//   node scripts/stills/extract.mjs add --video <file> --times 1.2,3.4
//     --title "…" --credit "…" --source <url> [--link <url>] [--year 2026]
//     [--tags a,b] [--cover 3.4] [--status published|draft] [--message 130]
//     Writes the images and the project, and notes it in inbox.json.
//
//   node scripts/stills/extract.mjs recut --id <project> --video <file> --times …
//     Replaces the frames of a project this script cut.
//
//   node scripts/stills/extract.mjs skip --source <url> --why "…" [--message 130]
//     Notes a project that could not be cut, so it isn't tried every day.
//
//   node scripts/stills/extract.mjs seen --message 130
//     Moves the mailbox marker forward.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";

const run = promisify(execFile);
const big = { maxBuffer: 1 << 28 };
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PROJECTS = path.join(root, "content/stills/projects.json");
const INBOX = path.join(root, "content/stills/inbox.json");
const ASSETS = path.join(root, "public/stills");

// The same rungs and qualities as components/stills/localVideo.ts.
const SIZES = [
  { suffix: "", width: 1600, quality: 82 },
  { suffix: ".mid", width: 900, quality: 80 },
  { suffix: ".thumb", width: 400, quality: 75 },
];
const COLS = 5;
const PER_SHEET = 20;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(
    ["video", "out", "times", "title", "credit", "source", "link", "year", "tags",
      "cover", "status", "message", "why", "id"].map((k) => [k, { type: "string" }]),
  ),
});

function need(...keys) {
  for (const key of keys) if (!opt[key]?.trim()) throw new Error(`--${key} is missing`);
}
const readJson = async (file) => JSON.parse(await readFile(file, "utf8"));
const writeJson = (file, data) => writeFile(file, `${JSON.stringify(data, null, 2)}\n`);
// Kept in step with frameId in lib/stills-shared.ts.
const frameId = (t) => `t${String(Math.round(t * 1000)).padStart(8, "0")}`;
const slug = (text) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");

/** An address reduced to what identifies the page, for spotting repeats. */
function same(url) {
  try {
    const u = new URL(url);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_.*|tab|t|si|feature)$/.test(key)) u.searchParams.delete(key);
    }
    return `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/$/, "")}${u.search}`;
  } catch {
    return "";
  }
}

async function probe(video) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=width,height,color_space:format=duration", "-of", "json", video]);
  const info = JSON.parse(stdout);
  const stream = info.streams?.[0];
  const duration = Number(info.format?.duration);
  if (!stream || !(duration > 0)) throw new Error("That file has no readable video.");
  const tagged = stream.color_space && !["unknown", "gbr"].includes(stream.color_space);
  // Untagged HD is BT.709; ffmpeg would otherwise assume 601 and shift colours.
  const matrix = tagged ? "auto" : stream.height >= 720 ? "bt709" : "bt601";
  return { width: stream.width, height: stream.height, duration, matrix };
}

const scaled = (width, matrix) =>
  `scale=w='min(${width},iw)':h=-2:flags=lanczos:in_color_matrix=${matrix},format=bgra`;

const FPS = 12;
const SIDE = 32;
const MAX_CANDIDATES = 40;

/** Where the animation holds: the stillest instant around each pause, minus
 *  the ones that look like one already taken. A style frame is a composition
 *  that has settled, so frames mid-move are never offered. */
async function candidates(video, duration) {
  const { stdout } = await run("ffmpeg", ["-v", "error", "-i", video, "-an", "-vf",
    `fps=${FPS},scale=${SIDE}:${SIDE}:flags=area,format=rgb24`, "-f", "rawvideo", "-"],
  { ...big, encoding: "buffer" });
  const size = SIDE * SIDE * 3;
  const count = Math.floor(stdout.length / size);
  const at = (i) => stdout.subarray(i * size, (i + 1) * size);
  const distance = (a, b) => {
    let sum = 0;
    for (let i = 0; i < size; i++) sum += Math.abs(a[i] - b[i]);
    return sum / size;
  };
  // Movement around a frame: the change arriving at it and the one leaving it.
  const step = Array.from({ length: count + 1 }, (_, i) =>
    i === 0 || i === count ? Infinity : distance(at(i - 1), at(i)));
  const moving = Array.from({ length: count }, (_, i) =>
    Math.max(Number.isFinite(step[i]) ? step[i] : 0, Number.isFinite(step[i + 1]) ? step[i + 1] : 0));
  const reach = Math.round(FPS / 4);
  const holds = [];
  for (let i = 0; i < count; i++) {
    const around = moving.slice(Math.max(0, i - reach), i + reach + 1);
    if (moving[i] === Math.min(...around)) holds.push(i);
  }
  // How far apart two moments of this film usually are, so a pale or quiet one
  // isn't judged by the contrast of a loud one.
  const apart = [];
  for (let i = 0; i < count; i += 5) apart.push(distance(at(i), at((i + (count >> 1)) % count)));
  apart.sort((a, b) => a - b);
  const usual = apart[apart.length >> 1] ?? 0;
  // Stillest first, so of two alike the more settled one stays. The bar rises
  // until what is left fits on two sheets.
  holds.sort((a, b) => moving[a] - moving[b]);
  for (let bar = Math.min(14, Math.max(4, usual / 3)); ; bar += 3) {
    const kept = [];
    for (const i of holds) {
      if (kept.every((k) => distance(at(i), at(k)) >= bar)) kept.push(i);
    }
    if (kept.length <= MAX_CANDIDATES) {
      return kept.sort((a, b) => a - b)
        .map((i) => ({ t: Math.min(i / FPS + 0.01, duration - 0.05), moving: moving[i] }));
    }
  }
}

async function look() {
  need("video", "out");
  const info = await probe(opt.video);
  const picks = await candidates(opt.video, info.duration);
  const times = picks.map(({ t }) => Number(t.toFixed(3)));
  await mkdir(opt.out, { recursive: true });
  const tmp = await mkdtemp(path.join(tmpdir(), "stills-"));
  try {
    for (const [i, t] of times.entries()) {
      await run("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", opt.video, "-frames:v", "1",
        "-vf", `scale=384:216:force_original_aspect_ratio=decrease:in_color_matrix=${info.matrix},pad=392:224:-1:-1:white`,
        path.join(tmp, `${String(i).padStart(3, "0")}.png`)]);
    }
    for (let s = 0; s * PER_SHEET < times.length; s++) {
      const count = Math.min(PER_SHEET, times.length - s * PER_SHEET);
      await run("ffmpeg", ["-v", "error", "-y", "-start_number", String(s * PER_SHEET),
        "-i", path.join(tmp, "%03d.png"), "-frames:v", "1",
        "-vf", `tile=${COLS}x${Math.ceil(count / COLS)}:nb_frames=${count}:color=white`,
        path.join(opt.out, `sheet-${s + 1}.png`)]);
    }
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
  await writeJson(path.join(opt.out, "times.json"), { ...info, times });
  console.log(`${info.width}x${info.height}, ${info.duration.toFixed(1)}s. Rows read left to right, time and movement (0 is still):`);
  for (let i = 0; i < times.length; i += COLS) {
    console.log(`sheet ${Math.floor(i / PER_SHEET) + 1} row ${((i / COLS) % (PER_SHEET / COLS)) + 1}: ${picks.slice(i, i + COLS).map((c, j) => `${times[i + j]} (${c.moving.toFixed(1)})`).join("  ")}`);
  }
}

async function note(entry) {
  const inbox = await readJson(INBOX);
  const message = opt.message ? Number(opt.message) : undefined;
  if (opt.message && !Number.isInteger(message)) throw new Error("--message must be a number");
  if (entry) inbox.handled.push({ ...entry, ...(message && { message }) });
  else inbox.lastMessage = Math.max(inbox.lastMessage, message);
  await writeJson(INBOX, inbox);
}

const today = () => new Date().toISOString().slice(0, 10);

/** Cuts --times into a directory and returns what the record needs. */
async function cut(dir) {
  const info = await probe(opt.video);
  const times = [...new Set(opt.times.split(",").map(Number))].sort((a, b) => a - b);
  if (times.some((t) => !(t >= 0 && t < info.duration))) throw new Error("A time is outside the film.");
  const cover = frameId(opt.cover ? Number(opt.cover) : times[0]);
  if (!times.some((t) => frameId(t) === cover)) throw new Error("--cover must be one of --times");

  // Cut beside the real directory, so a failure leaves what was there alone.
  const tmp = `${dir}.new`;
  await rm(tmp, { recursive: true, force: true });
  await mkdir(tmp, { recursive: true });
  const frames = [];
  try {
    for (const t of times) {
      const name = frameId(t);
      for (const { suffix, width, quality } of SIZES) {
        const file = path.join(tmp, `${name}${suffix}.webp`);
        await run("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", opt.video, "-frames:v", "1",
          "-vf", scaled(width, info.matrix), "-c:v", "libwebp", "-quality", String(quality), file]);
        if (!existsSync(file)) throw new Error(`No frame at ${t}s`);
      }
      const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "stream=width,height",
        "-of", "csv=p=0", path.join(tmp, `${name}.webp`)]);
      const [w, h] = stdout.trim().split(",").map(Number);
      frames.push({ id: name, t, file: `${name}.webp`, mid: `${name}.mid.webp`,
        thumb: `${name}.thumb.webp`, w, h, origin: "auto" });
    }
    await rm(dir, { recursive: true, force: true });
    await rename(tmp, dir);
  } catch (err) {
    await rm(tmp, { recursive: true, force: true });
    throw err;
  }
  return { info, cover, frames };
}

async function add() {
  need("video", "times", "title", "credit", "source");
  const status = opt.status ?? "published";
  if (!["published", "draft"].includes(status)) throw new Error("--status is published or draft");
  const data = await readJson(PROJECTS);
  const inbox = await readJson(INBOX);
  const id = slug(opt.title);
  if (!id) throw new Error("That title makes no id.");
  const wanted = [opt.source, opt.link].map((u) => u && same(u)).filter(Boolean);
  if (!wanted.length) throw new Error("--source must be a full address");
  const repeat = data.projects.find((p) =>
    p.id === id || [p.source.url, p.link].some((u) => u && wanted.includes(same(u))));
  if (repeat) throw new Error(`Already in the Stills: ${repeat.id}`);
  // Also catches one the owner took off the wall and doesn't want back.
  if (inbox.handled.some((h) => h.result === "added" && wanted.includes(same(h.source)))) {
    throw new Error("Already added once and removed since.");
  }

  const dir = path.join(ASSETS, id);
  if (existsSync(dir)) throw new Error(`${dir} already exists`);
  const { info, cover, frames } = await cut(dir);

  const youtube = opt.source.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/);
  const platform = youtube ? "youtube" : /(^|\/\/|\.)vimeo\.com\//.test(opt.source) ? "vimeo" : "other";
  data.projects.push({
    id, title: opt.title.trim(), credit: opt.credit.trim(), year: opt.year ?? "", note: "",
    tags: (opt.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
    status, addedAt: today(),
    source: { url: opt.source, platform, ...(youtube && { videoId: youtube[1] }) },
    ...(opt.link && { link: opt.link }),
    duration: Number(info.duration.toFixed(2)), width: info.width, height: info.height,
    cover, frames,
  });
  await writeJson(PROJECTS, data);
  await note({ source: opt.source, result: "added", id, date: today() });
  console.log(`${id}: ${frames.length} stills, ${status}`);
}

/** Replaces a project's frames and leaves its title, credit and tags alone. */
async function recut() {
  need("video", "times", "id");
  const data = await readJson(PROJECTS);
  const project = data.projects.find((p) => p.id === opt.id);
  if (!project) throw new Error(`No project named ${opt.id}`);
  if (project.frames.some((f) => f.origin === "hand")) {
    throw new Error("It has frames the owner picked by hand. Leave it to the Curator.");
  }
  const { cover, frames } = await cut(path.join(ASSETS, project.id));
  Object.assign(project, { cover, frames });
  await writeJson(PROJECTS, data);
  console.log(`${project.id}: ${frames.length} stills`);
}

async function skip() {
  need("source", "why");
  await note({ source: opt.source, result: "skipped", why: opt.why, date: today() });
}

async function seen() {
  need("message");
  await note();
}

const command = { look, add, recut, skip, seen }[positionals[0]];
if (!command) {
  console.error("Use look, add, recut, skip or seen. See the top of this file.");
  process.exit(1);
}
command().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
