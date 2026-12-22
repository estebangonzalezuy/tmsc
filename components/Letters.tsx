"use client";

import { useEffect, useRef, useState } from "react";
import { hiddenSet, useContent } from "@/components/content";
import coverData from "@/content/pieces/covers.json";
import type { Post } from "@/lib/data";

/* Everything the club has sent, newest first, as the body of the home. One
   letter is open at a time and shows its cover, moving: the one under the
   mouse, or the one the scroll has reached.

   Every cover opens to the same height on purpose. One closing as another
   opens then leaves the rest of the page where it was, so nothing jumps out
   from under the pointer. */

type CoverInfo = { ground: string };
const covers = coverData as Record<string, CoverInfo>;

/** A letter's own address on Substack, which is also its cover's file name. */
export const letterId = (href = "") => href.split("/p/")[1]?.split(/[/?#]/)[0] ?? "";

const GROUPS: { name: string; types: string[] | null }[] = [
  { name: "All", types: null },
  { name: "Conversations", types: ["Interview", "Podcast"] },
  { name: "Essays", types: ["Essay", "Manifesto", "What the tech", "Case study"] },
  { name: "Practice", types: ["Practice File", "Exercises", "Guide"] },
];

const FIRST = 14;
/** How far down the window a letter opens, as a share of its height. */
const REACH = 0.72;

const inGroup = (post: Post, types: string[] | null) => !types || types.includes(post.type);

function Cover({ post, open }: { post: Post; open: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const id = letterId(post.href);
  const made = covers[id];

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    if (open && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [open]);

  return (
    <span className="letter-cover" style={{ backgroundColor: made?.ground }}>
      {made ? (
        <video
          ref={video}
          muted
          loop
          playsInline
          preload="none"
          poster={`/pieces/${id}.jpg`}
          src={`/pieces/${id}.mp4`}
        />
      ) : (
        // A letter sent since the covers were last built: its own gif, which
        // is heavy, so it is only asked for once the letter opens.
        // eslint-disable-next-line @next/next/no-img-element
        open && <img src={post.image} alt="" decoding="async" />
      )}
    </span>
  );
}

export default function Letters() {
  const content = useContent();
  const all = (content.archive as { posts: Post[] }[]).flatMap((y) => y.posts);
  const canBrowse = !hiddenSet(content).has("nav:newsletter");

  const [group, setGroup] = useState(0);
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  const posts = all.filter((p) => inGroup(p, GROUPS[group].types));
  const shown = full ? posts : posts.slice(0, FIRST);

  useEffect(() => {
    let frame = 0;
    const reach = () => {
      frame = 0;
      const line = window.innerHeight * REACH;
      const rows = [...(list.current?.children ?? [])] as HTMLElement[];
      const at = rows.findIndex((row) => {
        const box = row.getBoundingClientRect();
        return box.top <= line && box.bottom > line;
      });
      if (at >= 0 && rows[at].dataset.cover) setOpen(at);
    };
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(reach);
    };
    window.addEventListener("scroll", ask, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", ask);
    };
  }, []);

  return (
    <>
      <h2 className="sr-only">The letters</h2>
      <div
        role="group"
        aria-label="Show"
        className="sticky top-14 z-10 flex flex-wrap gap-x-4 border-b border-line bg-background px-5 py-2 text-[17px] sm:gap-x-6 sm:text-[19px] md:px-6"
      >
        {GROUPS.map((g, i) => (
          <button
            key={g.name}
            type="button"
            aria-pressed={i === group}
            onClick={() => {
              setGroup(i);
              setOpen(0);
            }}
            className="min-h-11 cursor-pointer font-semibold decoration-[3px] underline-offset-[6px] hover:text-ultra aria-pressed:underline"
          >
            {g.name}{" "}
            <span className="text-muted text-xs">
              {all.filter((p) => inGroup(p, g.types)).length}
            </span>
          </button>
        ))}
      </div>
      <ul ref={list} className="[overflow-anchor:none]">
        {shown.map((post, i) => {
          const covered = Boolean(post.image);
          return (
            <li
              key={`${post.date}-${post.title}`}
              data-cover={covered || undefined}
              className="border-b border-line"
            >
              <a
                href={post.href || content.site.substack}
                target="_blank"
                rel="noreferrer"
                data-open={(covered && i === open) || undefined}
                className="letter"
                onFocus={() => covered && setOpen(i)}
                // Not pointerenter: a row that slides under a resting mouse
                // hasn't been chosen, and the scroll is already choosing.
                onMouseMove={(e) => {
                  if (covered && (e.movementX || e.movementY)) setOpen(i);
                }}
              >
                <span className="grid items-baseline gap-x-4 gap-y-1 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] md:px-6">
                  <span className="font-serif text-[clamp(1.65rem,3.5vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.03em] text-balance">
                    {post.title}
                  </span>
                  <span className="text-muted text-sm">
                    {post.type}, {post.date}
                  </span>
                </span>
                {covered && <Cover post={post} open={i === open} />}
              </a>
            </li>
          );
        })}
      </ul>
      {!full && posts.length > FIRST && (
        <div className="px-5 pt-8 md:px-6">
          <button type="button" onClick={() => setFull(true)} className="btn btn-lg btn-primary">
            {canBrowse ? "Show the full archive" : "Show more"}
          </button>
        </div>
      )}
    </>
  );
}
