"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { hash01 } from "@/lib/illus/drawers";
import Illustration from "@/components/Illustration";
import type { RoomPreview } from "@/lib/rooms";

/* The two hover helpers live in lib/accent.ts rather than here, because this
   module is "use client" and a server component cannot call a function out of
   one — only render a component from it. They are re-exported so every
   existing import of them from Motifs keeps working, and so this stays the
   one place to look for the design system. */
export { accentHover, accentHoverText } from "@/lib/accent";

/* Circled letter — the orbit cards' mark: a hairline circle with one italic
   Lora letter in it, on whatever ground it sits on. */
export function CircleLetter({
  children,
  size = "size-9",
  className = "",
}: {
  children: ReactNode;
  size?: string;
  className?: string;
}) {
  return (
    <span
      className={`circle inline-flex shrink-0 items-center justify-center border border-current font-serif italic font-normal leading-none ${size} ${className}`}
    >
      {children}
    </span>
  );
}

/* The orbit: the spiral of circled letters, running. The club's signature
   since December 2026 — behind the homepage's headline, beside every
   interior page's title, in a room. The line boils (`.boil`, see Ink.tsx). */
export function Orbit({
  className = "",
  ink = "currentColor",
  seed,
  kind = "spiral",
}: {
  className?: string;
  ink?: string;
  seed?: string;
  kind?: "spiral" | "loop";
}) {
  return (
    <OrbitCanvas kind={kind} ink={ink} seed={seed} className={`boil ${className}`} />
  );
}

/* The newsletter's section break: a line tied once, letters going round. */
export function LoopRule({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`px-5 md:px-6 ${className}`}>
      <Orbit kind="loop" className="h-16 w-full md:h-20" />
    </div>
  );
}

/* A canvas can't read `currentColor`, so the orbit resolves it off its own
   element once mounted. */
function OrbitCanvas({
  kind,
  ink,
  seed,
  className,
}: {
  kind: "spiral" | "loop";
  ink: string;
  seed?: string;
  className: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [colour, setColour] = useState(ink === "currentColor" ? "" : ink);
  useEffect(() => {
    if (ink !== "currentColor" || !ref.current) return;
    setColour(getComputedStyle(ref.current).color);
  }, [ink]);
  return (
    <span ref={ref} aria-hidden className={`block ${className}`}>
      {colour && (
        <Illustration kind={kind} ink={colour} seed={seed} className="h-full w-full" />
      )}
    </span>
  );
}

/* Registration crosses at the four corners of a poster or a field — the
   survey's trim marks. The parent must be `relative`. */
export function RegMarks({ inset = "-14px" }: { inset?: string }) {
  const cross = (pos: CSSProperties, key: string) => (
    <svg
      key={key}
      aria-hidden
      width="13"
      height="13"
      viewBox="0 0 13 13"
      className="pointer-events-none absolute"
      style={{ ...pos, transform: "translate(-50%, -50%)" }}
    >
      <path d="M6.5 0v13M0 6.5h13" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
  return (
    <>
      {cross({ left: inset, top: inset }, "tl")}
      {cross({ left: `calc(100% - ${inset})`, top: inset }, "tr")}
      {cross({ left: inset, top: `calc(100% - ${inset})` }, "bl")}
      {cross({ left: `calc(100% - ${inset})`, top: `calc(100% - ${inset})` }, "br")}
    </>
  );
}

/* The poster's signature in its bottom corner: an asterisk, drawn. */
export function Asterisk({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={className}>
      {[0, 60, 120].map((a) => (
        <rect
          key={a}
          x="16.5"
          y="1"
          width="7"
          height="38"
          fill="currentColor"
          transform={`rotate(${a} 20 20)`}
        />
      ))}
    </svg>
  );
}

/* The small caps line over a section, on a date, under a count. The site has
   two typefaces and this is not a third: it is Archivo, small, spaced and
   uppercased, which is the whole of the site's "label" register. */
export function Label({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`label ${className}`}>{children}</p>;
}

/* Scrolling band of circled letters.

   The track scrolls left by exactly one run and then snaps back, which is
   invisible only while the copies behind that run still cover the screen.
   Two copies don't: the shift leaves the far side of a wide viewport bare
   before the loop restarts, so the band visibly ends. Hence one copy per
   run-width of viewport, plus the one being scrolled away.

   The count is measured rather than fixed because a run's width depends on
   the text and the breakpoint. SSR renders enough for a laptop and the
   measurement only ever adds copies, so the common case never re-renders
   (a changed count restarts the animation, which would show as a jump) and
   an ultrawide display grows once on hydration. */
const SSR_COPIES = 4;

/* The ticker: the name in poster type on ink, an asterisk between runs,
   moving in held frames (`.brand .animate-marquee` steps it). */
export function LetterMarquee({ text }: { text: string }) {
  const runRef = useRef<HTMLSpanElement>(null);
  const [copies, setCopies] = useState(SSR_COPIES);

  useEffect(() => {
    const fit = () => {
      const runWidth = runRef.current?.offsetWidth;
      if (!runWidth) return;
      const needed = Math.ceil(window.innerWidth / runWidth) + 1;
      setCopies((current) => Math.max(current, needed));
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const words = text.replace(/[·*\s]+$/, "");
  const run = (key: number) => (
    <span
      key={key}
      ref={key === 0 ? runRef : undefined}
      className="poster flex shrink-0 items-center gap-6 pr-6 text-[clamp(2.4rem,6vw,4.75rem)]"
      aria-hidden={key > 0}
    >
      {words}
      <Asterisk className="size-[0.6em] text-sun" />
    </span>
  );

  const style = { "--marquee-shift": `-${100 / copies}%` } as CSSProperties;

  return (
    <div className="field-ink overflow-hidden">
      <div className="ink-m flex w-max animate-marquee py-4" style={style}>
        {Array.from({ length: copies }, (_, i) => run(i))}
      </div>
    </div>
  );
}

/* The club's poster box, still a pill, now a real button: ink by default,
   indigo when it is the one thing to press on the page. */
export function Boxed({
  children,
  className = "",
  primary = false,
}: {
  children: ReactNode;
  className?: string;
  primary?: boolean;
}) {
  return (
    <span className={`btn btn-lg ${primary ? "btn-primary" : ""} ${className}`}>
      {children}
    </span>
  );
}

/* Small caps label + big serif title opening each section. */
export function SectionHeading({
  label,
  title,
  className = "",
}: {
  label: string;
  title: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Label>{label}</Label>
      <h2 className="ink mt-3 font-serif text-[clamp(2.2rem,4.6vw,3.8rem)] leading-[0.95]">
        {title}
      </h2>
    </div>
  );
}

/* The top of an interior page: the same three lines everywhere — what this
   is and how much of it there is, the headline, the paragraph — so /directory,
   /clips and /learn open the same way. */
export function PageHeader({
  label,
  title,
  intro,
  children,
}: {
  label: ReactNode;
  title?: ReactNode;
  intro?: ReactNode;
  /** Filters, search, a row of pills: whatever this page is steered with. */
  children?: ReactNode;
}) {
  /* The title sits inside the orbit's reach on a wide screen: the spiral
     turns at the right, the way it wraps a headline on an orbit card. */
  const seed = typeof title === "string" ? title : typeof label === "string" ? label : undefined;
  return (
    <header className={`relative overflow-hidden px-5 md:px-6 pt-12 md:pt-16 pb-10 ${title ? "lg:min-h-[28rem]" : ""}`}>
      {title && (
        <Orbit
          seed={seed}
          className="pointer-events-none absolute -right-16 top-2 hidden h-[26rem] w-[34rem] opacity-90 lg:block"
        />
      )}
      <div className="relative">
        <Label>{label}</Label>
        {title && (
          <h1 className="mt-4 max-w-[13em] font-serif text-[clamp(2.8rem,7.4vw,6.25rem)] leading-[0.92]">
            {title}
          </h1>
        )}
        {intro && (
          <p className="mt-6 max-w-xl text-lg leading-snug text-foreground md:text-xl">
            {intro}
          </p>
        )}
        {children && <div className="mt-9">{children}</div>}
      </div>
    </header>
  );
}

/* The rooms, as an index — the shape of a portfolio's work list rather than
 * a wall of posters. Each room is a row: its number, its name in the heading
 * face, the one line under it and its count. Beside the list a preview
 * follows the pointer (or the keyboard): a real frame, a real cover, or the
 * first few things the room holds. On a phone there is no pointer to follow,
 * so each row carries its own preview under it.
 *
 * No colour and no drawing: the preview is the picture. */
export type RoomRow = {
  id: string;
  href: string;
  number: string;
  name: string;
  line: string;
  count?: string;
  preview?: RoomPreview;
};

export function RoomIndex({ rooms }: { rooms: RoomRow[] }) {
  const [active, setActive] = useState(0);
  const current = rooms[Math.min(active, rooms.length - 1)];
  return (
    <div className="grid gap-x-10 lg:grid-cols-12">
      <ul className="row-divide border-y border-line lg:col-span-7">
        {rooms.map((room, i) => (
          <li key={room.id}>
            <Link
              href={room.href}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              className="group grid grid-cols-[2.25rem_1fr] gap-x-3 py-6 md:grid-cols-[3rem_1fr_auto] md:py-7"
            >
              <span className="label self-start pt-3">
                {room.number}
              </span>
              <span>
                <span className="flex items-center gap-3 font-serif text-[clamp(2rem,3.6vw,3.1rem)] font-bold leading-[0.98] tracking-[-0.035em] transition-colors duration-300 group-hover:text-ultra">
                  {room.name}
                  <span
                    aria-hidden
                    className={`circle hidden size-2.5 shrink-0 bg-current transition-opacity duration-150 lg:block ${
                      i === active ? "opacity-100" : "opacity-0"
                    }`}
                  />
                </span>
                <span className="mt-2 block max-w-[30rem] text-lg leading-snug text-muted">
                  {room.line}
                </span>
                {room.count && (
                  <span className="label mt-3 block md:hidden">{room.count}</span>
                )}
              </span>
              {room.count && (
                <span className="label hidden pt-3.5 text-right md:block">
                  {room.count}
                </span>
              )}
              <span className="col-start-2 mt-5 block max-w-md lg:hidden">
                <RoomPreviewCard preview={room.preview} name={room.name} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden lg:col-span-5 lg:block">
        <figure className="sticky top-24">
          <RoomPreviewCard preview={current?.preview} name={current?.name ?? ""} />
          <figcaption className="mt-3 flex items-baseline justify-between gap-4">
            <span className="text-lg">{current?.name}</span>
            {current?.count && <span className="label">{current.count}</span>}
          </figcaption>
        </figure>
      </div>
    </div>
  );
}

function RoomPreviewCard({ preview, name }: { preview?: RoomPreview; name: string }) {
  if (preview?.image) {
    return (
      // A frame off the walls or a letter's remote cover (a gif, sometimes):
      // a plain img plays it and needs no remote pattern.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={preview.image}
        alt={name}
        loading="lazy"
        decoding="async"
        className="aspect-[4/3] w-full bg-inset object-cover"
      />
    );
  }
  return (
    <span className="flex aspect-[4/3] w-full flex-col justify-end bg-inset p-5 md:p-7">
      <span className="label">Inside</span>
      <span className="row-divide mt-3 block">
        {(preview?.items ?? []).slice(0, 6).map((item) => (
          <span
            key={item}
            className="block py-1.5 font-serif text-[clamp(1.1rem,1.6vw,1.45rem)] font-bold leading-tight tracking-[-0.02em]"
          >
            {item}
          </span>
        ))}
      </span>
    </span>
  );
}

/* A letter's cover: the same six drawers, stopped at an instant its own
   title puts it at, on a ground picked the same way. Nothing is stored and
   nothing is uploaded — a cover is a function of the headline, so the
   archive illustrates itself and a new letter arrives with a picture. */
/* A letter's swatch: a flat field, picked from the title, sitting beside
   the words. The drawing is gone; the colour is the picture. */
const COVERS = ["field-sun", "field-sky", "field-red", "field-indigo", "field-lilac"] as const;

export function Cover({ title, className = "" }: { title: string; className?: string }) {
  const block = COVERS[Math.floor(hash01(title) * 42) % COVERS.length];
  return <span className={`block ${block} blueprint ${className}`} />;
}

/* Roman and italic inside one line is how the club's display type reads, and
   every headline in `components/pages/` writes that mix as <em> by hand. A
   headline the owner edits in the Studio can't: it arrives as a plain string,
   and letting HTML through a content field opens a door nobody wants open. So
   `*a run like this*` flips to italic — the same markup a slide's title takes
   in the Posts Studio, rather than a second convention for the same idea. */
export function Emphasize({ text }: { text: string }) {
  return (
    <>
      {/* A capture group in the pattern puts the wrapped runs on the odd
          indices, so the split is the parse. */}
      {text.split(/\*([^*]+)\*/g).map((part, i) =>
        i % 2 ? <em key={i}>{part}</em> : part,
      )}
    </>
  );
}
