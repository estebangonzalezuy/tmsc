"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Asterisk } from "@/components/Motifs";
import { hiddenSet, studioSection, useContent } from "@/components/content";
import type { RoomCounts } from "@/lib/rooms";

// A link disappears when the section powering its page is hidden, or when
// the link itself is hidden from the Navigation panel in the Studio.
const allMenuLinks = [
  { label: "About", href: "/about", section: "", navId: "about" },
  { label: "Newsletter", href: "/newsletter", section: "archive", navId: "newsletter" },
  { label: "the Directory", href: "/directory", section: "directory", navId: "directory" },
  { label: "Stills", href: "/stills", section: "stills", navId: "stills" },
  { label: "Clips", href: "/clips", section: "clips", navId: "clips" },
  { label: "Learn", href: "/learn", section: "learn", navId: "learn" },
  { label: "Fundamentals", href: "/fundamentals", section: "fundamentals", navId: "fundamentals" },
  { label: "Practice", href: "/practice", section: "practiceExercises", navId: "practice" },
  { label: "Offerings", href: "/offerings", section: "offerings", navId: "offerings" },
];

/* The club's lockup, the way the hero sets it: an italic "the", then the rest
   in poster type. */
function Lockup({ name }: { name: string }) {
  const rest = name.replace(/^the\s+/i, "");
  return (
    <>
      {rest !== name && <em>the</em>} {rest}
    </>
  );
}

/* Two navigations, one list of links.

   On a wide screen everything is one line of type: the name and the pages at
   the same size, the page you're on in Lora italic. It gets smaller once the
   page moves. The header keeps its height while the bar inside it shrinks,
   so nothing under it jumps.

   On a phone there are two pieces, the name and a sun block. The block grows
   into a sheet with every page and how much is in it. */
export default function SiteHeader({ counts = {} }: { counts?: RoomCounts }) {
  const content = useContent();
  const { site } = content;
  const hidden = hiddenSet(content);
  const menuLinks = allMenuLinks.filter(
    (l) => (!l.section || !hidden.has(l.section)) && !hidden.has("nav:" + l.navId),
  );
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const read = () => setScrolled(window.scrollY > 40);
    read();
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const pathname = usePathname() ?? "/";
  const current = (href: string) =>
    pathname === href || pathname.startsWith(href + "/") ? ("page" as const) : undefined;

  return (
    <header {...studioSection("nav", "Navigation")} className="site-nav">
      <nav aria-label="Main" className="nav-line" data-scrolled={scrolled || undefined}>
        <Link href="/" className="nav-lockup">
          <Lockup name={site.name} />
        </Link>
        <ul>
          {menuLinks.map((l) => (
            <li key={l.href}>
              <Link href={l.href} aria-current={current(l.href)}>
                <span>{l.label}</span>
                <em aria-hidden>{l.label}</em>
              </Link>
            </li>
          ))}
        </ul>
        <a href={site.subscribe} target="_blank" rel="noreferrer" className="nav-join">
          Join
        </a>
      </nav>

      <nav aria-label="Main" className="nav-phone" data-open={open || undefined}>
        <div className="nav-phone-bar">
          <Link href="/" onClick={() => setOpen(false)} className="nav-lockup">
            <Lockup name={site.name} />
          </Link>
          <button
            ref={button}
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="nav-sheet"
          >
            {open ? "Close" : "Index"}
            <Asterisk className="size-[17px]" />
          </button>
        </div>
        <div id="nav-sheet" className="nav-sheet field-sun blueprint">
          <ul>
            {menuLinks.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={current(l.href)} onClick={() => setOpen(false)}>
                  <span className="font-serif">{l.label}</span>
                  {counts[l.navId] && <small>{counts[l.navId].split(" · ")[0]}</small>}
                </Link>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={site.subscribe} target="_blank" rel="noreferrer" className="btn btn-lg btn-on-colour">
              Join the club
            </a>
            <a href={site.substack} target="_blank" rel="noreferrer" className="textlink">
              Substack
            </a>
            <a href={site.instagram} target="_blank" rel="noreferrer" className="textlink">
              Instagram
            </a>
          </div>
        </div>
      </nav>
    </header>
  );
}
