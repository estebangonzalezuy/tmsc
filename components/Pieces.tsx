"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { letterId } from "@/components/Letters";
import { useContent } from "@/components/content";
import coverData from "@/content/pieces/covers.json";
import floating from "@/content/pieces/floating.json";
import type { Post } from "@/lib/data";

/* The club's own pieces, round the home's headline. Each is a letter's cover
   and a way into that letter. CSS places them; the only script is the one
   that plays them while they are on screen, three at a time on a phone. */

const covers = coverData as Record<string, { width: number; height: number }>;

export default function Pieces() {
  const { archive } = useContent();
  const box = useRef<HTMLDivElement>(null);

  // A letter that has left the archive takes its piece with it.
  const hrefs = new Set((archive as { posts: Post[] }[]).flatMap((y) => y.posts.map((p) => p.href)));
  const pieces = floating.flatMap((piece) => {
    const id = letterId(piece.href);
    return covers[id] && hrefs.has(piece.href) ? [{ ...piece, id, ...covers[id] }] : [];
  });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const wide = window.matchMedia("(min-width: 821px)");
    let seen = false;
    const play = () =>
      el.querySelectorAll("video").forEach((video, i) => {
        if (seen && !reduced.matches && (wide.matches || i < 3)) void video.play().catch(() => {});
        else video.pause();
      });
    const observer = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      play();
    });
    observer.observe(el);
    reduced.addEventListener("change", play);
    wide.addEventListener("change", play);
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change", play);
      wide.removeEventListener("change", play);
    };
  }, []);

  return (
    // The feed under them lists the same letters by name, so a keyboard or a
    // screen reader isn't sent through ten untitled pictures first.
    <div ref={box} aria-hidden className="absolute inset-0">
      {pieces.map(({ id, href, width, height, desk, phone }) => (
        <a
          key={id}
          href={href}
          target="_blank"
          rel="noreferrer"
          tabIndex={-1}
          className="piece"
          style={
            {
              "--dx": `${desk[0]}%`,
              "--dy": `${desk[1]}%`,
              "--dw": `${desk[2]}%`,
              "--px": `${phone[0]}%`,
              "--py": `${phone[1]}%`,
              "--pw": `${phone[2]}%`,
              aspectRatio: `${width} / ${height}`,
            } as CSSProperties
          }
        >
          <video
            muted
            loop
            playsInline
            preload="none"
            poster={`/pieces/${id}.jpg`}
            src={`/pieces/${id}.mp4`}
          />
        </a>
      ))}
    </div>
  );
}
