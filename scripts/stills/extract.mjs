#!/usr/bin/env node
// Cuts stills from a film without the Curator, for the daily run that files the
// projects the owner approved with Grok. See "The daily run" in
// docs/THE-STILLS.md. Needs ffmpeg and ffprobe; no npm dependencies.
//
//   node scripts/stills/extract.mjs look --video <file> --out <dir>
//     Writes numbered contact sheets and times.json, to choose frames from.
//
//   node scripts/stills/extract.mjs add --video <file> --times 1.2,3.4
//     --title "…" --credit "…" --source <url> [--link <url>] [--year 2026]
//     [--tags a,b] [--cover 3.4] [--status published|draft] [--message 130]
//     Writes the images and the project, and notes it in inbox.json.
//
//   node scripts/stills/extract.mjs skip --source <url> --why "…" [--message 130]
//     Notes a project that could not be cut, so it isn't tried every day.
//
//   node scripts/stills/extract.mjs seen --message 130
//     Moves the mailbox marker forward.

import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
const MAX_CANDIDATES = 60;

const { values: opt, positionals } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(
    ["video", "out", "times", "title", "credit", "source", "link", "year", "tags",
      "cover", "status", "message", "why"].map((k) => [k, { type: "string" }]),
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

/** The middle of every shot, topped up with an even spread for long shots. */
async function candidates(video, duration) {
  const { stderr } = await run("ffmpeg", ["-hide_banner", "-i", video, "-an", "-vf",
    "scale=320:-2,select='gt(scene,0.25)',showinfo", "-f", "null", "-"], big);
  const cuts = [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1]));
  const edges = [0, ...cuts, duration];
  const times = [];
  for (let i = 1; i < edges.length; i++) {
    const length = edges[i] - edges[i - 1];
    if (length >= 0.25) times.push(edges[i - 1] + length / 2);
  }
  for (let i = 0; i < 40; i++) times.push(((i + 0.5) / 40) * duration);
  const gap = Math.max(0.3, duration / 150);
  const kept = times.sort((a, b) => a - b)
    .filter(((last) => (t) => t - last >= gap && ((last = t), true))(-Infinity));
  if (kept.length <= MAX_CANDIDATES) return kept;
  return Array.from({ length: MAX_CANDIDATES },
    (_, i) => kept[Math.floor((i * kept.length) / MAX_CANDIDATES)]);
}

async function look() {
  need("video", "out");
  const info = await probe(opt.video);
  const times = (await candidates(opt.video, info.duration)).map((t) => Number(t.toFixed(3)));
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
  console.log(`${info.width}x${info.height}, ${info.duration.toFixed(1)}s. Rows read left to right:`);
  for (let i = 0; i < times.length; i += COLS) {
    console.log(`sheet ${Math.floor(i / PER_SHEET) + 1} row ${((i / COLS) % (PER_SHEET / COLS)) + 1}: ${times.slice(i, i + COLS).join("  ")}`);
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

  const info = await probe(opt.video);
  const times = [...new Set(opt.times.split(",").map(Number))].sort((a, b) => a - b);
  if (times.some((t) => !(t >= 0 && t < info.duration))) throw new Error("A time is outside the film.");
  const cover = frameId(opt.cover ? Number(opt.cover) : times[0]);
  if (!times.some((t) => frameId(t) === cover)) throw new Error("--cover must be one of --times");

  const dir = path.join(ASSETS, id);
  if (existsSync(dir)) throw new Error(`${dir} already exists`);
  await mkdir(dir, { recursive: true });
  const frames = [];
  try {
    for (const t of times) {
      const name = frameId(t);
      for (const { suffix, width, quality } of SIZES) {
        const file = path.join(dir, `${name}${suffix}.webp`);
        await run("ffmpeg", ["-v", "error", "-y", "-ss", String(t), "-i", opt.video, "-frames:v", "1",
          "-vf", scaled(width, info.matrix), "-c:v", "libwebp", "-quality", String(quality), file]);
        if (!existsSync(file)) throw new Error(`No frame at ${t}s`);
      }
      const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "stream=width,height",
        "-of", "csv=p=0", path.join(dir, `${name}.webp`)]);
      const [w, h] = stdout.trim().split(",").map(Number);
      frames.push({ id: name, t, file: `${name}.webp`, mid: `${name}.mid.webp`,
        thumb: `${name}.thumb.webp`, w, h, origin: "auto" });
    }
  } catch (err) {
    await rm(dir, { recursive: true, force: true });
    throw err;
  }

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

async function skip() {
  need("source", "why");
  await note({ source: opt.source, result: "skipped", why: opt.why, date: today() });
}

async function seen() {
  need("message");
  await note();
}

const command = { look, add, skip, seen }[positionals[0]];
if (!command) {
  console.error("Use look, add, skip or seen. See the top of this file.");
  process.exit(1);
}
command().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
