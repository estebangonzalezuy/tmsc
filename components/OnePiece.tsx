"use client";

import { useEffect, useRef, useState } from "react";
import { usePieces } from "@/components/Pieces";
import { Emphasize } from "@/components/Motifs";
import { useContent } from "@/components/content";

/* The screen under the opening: the same pieces by name, and one of them at
   full size on its own ground. It turns to the next by itself until somebody
   chooses; a resting mouse or keyboard focus holds it. */

const HOLD = 3200;

export default function OnePiece() {
  const { site } = useContent();
  const pieces = usePieces();
  const [open, setOpen] = useState(0);
  const [chosen, setChosen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const held = useRef(false);
  const count = pieces.length;

  const current = pieces[Math.min(open, count - 1)];
  const id = current?.id;

  useEffect(() => {
    const el = box.current;
    if (!el || !id) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0;
    let seen = false;
    const run = () => {
      window.clearInterval(timer);
      if (!seen || reduced.matches) {
        video.current?.pause();
        return;
      }
      void video.current?.play().catch(() => {});
      if (chosen) return;
      timer = window.setInterval(() => {
        if (!held.current) setOpen((i) => (i + 1) % count);
      }, HOLD);
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        seen = entry.isIntersecting;
        run();
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    reduced.addEventListener("change", run);
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      reduced.removeEventListener("change", run);
    };
  }, [id, count, chosen]);

  if (!current) return null;
  const { letter } = current;

  return (
    <div ref={box} className="one-piece" style={{ backgroundColor: current.ground }}>
      <div className="flex flex-col justify-between gap-5 p-5 md:p-6">
        <h2 className="poster max-w-[15em] text-[clamp(1.5rem,2.5vw,2.4rem)] leading-[0.9]">
          <Emphasize text={site.description} />
        </h2>
        <ol
          onPointerLeave={() => {
            held.current = false;
          }}
          onFocus={() => {
            held.current = true;
          }}
          onBlur={() => {
            held.current = false;
          }}
        >
          {pieces.map((piece, i) => (
            <li key={piece.id}>
              <button
                type="button"
                aria-current={i === open}
                onClick={() => {
                  setOpen(i);
                  setChosen(true);
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType !== "mouse") return;
                  held.current = true;
                  setOpen(i);
                }}
              >
                {piece.letter.title}
              </button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center gap-5">
          <a
            href={current.href}
            target="_blank"
            rel="noreferrer"
            className="btn btn-lg btn-on-colour"
          >
            {letter.type === "Interview" ? "Full conversation" : "Read the letter"}
          </a>
          <span>
            {letter.type}, {letter.date}
          </span>
        </div>
      </div>
      <div
        className="one-piece-view"
        aria-hidden
        style={{ backgroundImage: `url(/pieces/${current.id}.jpg)` }}
      >
        <video
          key={current.id}
          ref={video}
          muted
          loop
          playsInline
          preload="none"
          poster={`/pieces/${current.id}.jpg`}
          src={`/pieces/${current.id}.mp4`}
        />
      </div>
    </div>
  );
}
