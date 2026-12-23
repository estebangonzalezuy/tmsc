#!/usr/bin/env node
/* Turns letters' Substack covers into films the home can afford: a gif of
   several megabytes becomes an mp4 of a few hundred kilobytes. Reads which
   letters from content/pieces/floating.json and their covers from the archive
   in content/site.json; writes public/pieces/<id>.{mp4,jpg} and
   content/pieces/covers.json.

   A cover that already has its mp4 is left alone, which is also how a letter
   uses something better than its own cover: put the mp4 there yourself. Pass
   --force <id> to fetch one again.

   A letter listed there stays off the home until this has run. Needs ffmpeg
   and ffprobe. Not part of `npm run build`. */

import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);
const root = join(import.meta.dirname, "..", "..");
const out = join(root, "public", "pieces");
const forced = process.argv.includes("--force")
  ? process.argv[process.argv.indexOf("--force") + 1]
  : null;

const site = JSON.parse(readFileSync(join(root, "content", "site.json"), "utf8"));
const tmp = mkdtempSync(join(tmpdir(), "pieces-"));
mkdirSync(out, { recursive: true });

// Every path in a call is an absolute one this script made.
const ffmpeg = (...args) => exec("ffmpeg", ["-v", "error", "-y", ...args], { encoding: "buffer" });

async function build(post) {
  const id = post.href?.split("/p/")[1]?.split(/[/?#]/)[0];
  if (!id || !/^[a-z0-9-]+$/.test(id)) return null;
  const film = join(out, `${id}.mp4`);
  const poster = join(out, `${id}.jpg`);

  if (!existsSync(film) || forced === id) {
    if (!post.image) return null;
    const res = await fetch(post.image);
    if (!res.ok) throw new Error(`${id}: cover answered ${res.status}`);
    const cover = join(tmp, id);
    writeFileSync(cover, Buffer.from(await res.arrayBuffer()));
    // prettier-ignore
    await ffmpeg("-t", "6", "-i", cover, "-an", "-vf", "fps=20,scale=trunc(min(iw\\,1000)/2)*2:-2",
      "-c:v", "libx264", "-preset", "medium", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", film);
  }
  // A few frames in, where a cover has usually begun; a still only has one.
  await ffmpeg("-i", film, "-vf", "select=eq(n\\,0)+eq(n\\,8)", "-fps_mode", "passthrough", "-update", "1", "-q:v", "5", poster);

  // prettier-ignore
  const probe = await exec("ffprobe", ["-v", "error", "-select_streams", "v",
    "-show_entries", "stream=width,height", "-of", "csv=p=0", film]);
  const [width, height] = probe.stdout.trim().split(",").map(Number);
  // The ground a cover opens on is its own: the colour in its corner.
  // prettier-ignore
  const corner = await ffmpeg("-i", poster, "-vf", "crop=2:2:6:6,scale=1:1", "-frames:v", "1",
    "-f", "rawvideo", "-pix_fmt", "rgb24", "-");
  return [id, { width, height, ground: `#${corner.stdout.subarray(0, 3).toString("hex")}` }];
}

const letters = new Map(site.archive.flatMap((y) => y.posts).map((p) => [p.href, p]));
const queue = JSON.parse(readFileSync(join(root, "content", "pieces", "floating.json"), "utf8")).map(
  ({ href }) => {
    if (!letters.has(href)) throw new Error(`No letter in the archive at ${href}`);
    return letters.get(href);
  },
);
const built = new Map();
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let post = queue.shift(); post; post = queue.shift()) {
      const cover = await build(post);
      if (cover) built.set(...cover);
    }
  }),
);
rmSync(tmp, { recursive: true });

const sorted = Object.fromEntries([...built].sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(join(root, "content", "pieces", "covers.json"), `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${built.size} covers`);
