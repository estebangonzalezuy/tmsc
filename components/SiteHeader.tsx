"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { CircleLetter } from "@/components/Motifs";
import { hiddenSet, studioSection, useContent } from "@/components/content";

// A link disappears when the section powering its page is hidden, or when
// the link itself is hidden from the Navigation panel in the Studio.
const allMenuLinks = [
  { label: "Index", href: "/", section: "", navId: "" },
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

export default function SiteHeader() {
  const content = useContent();
  const { site } = content;
  const hidden = hiddenSet(content);
  const menuLinks = allMenuLinks.filter(
    (l) =>
      (!l.section || !hidden.has(l.section)) &&
      (!l.navId || !hidden.has("nav:" + l.navId)),
  );
  const [open, setOpen] = useState(false);

  const pathname = usePathname() ?? "/";
  const isOn = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    /* The bar is the page itself: the same ground as the hero, ink type, a
       hairline under it so it still reads while the page scrolls beneath, and
       the one button in sun. It sticks — the index is long and the way back
       has to stay reachable. The page you're on carries a dot. */
    <header
      {...studioSection("nav", "Navigation")}
      className="sticky top-0 z-20 border-b border-line bg-background text-foreground"
    >
      {/* Desktop nav */}
      <nav className="hidden h-14 items-center justify-between gap-6 pl-5 text-[15px] md:flex md:pl-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 font-semibold tracking-[-0.03em]">
          <CircleLetter size="size-7" className="text-[15px]">M</CircleLetter>
          <span className="xl:hidden">{site.short}</span>
          <span className="hidden xl:inline">{site.name}</span>
        </Link>
        <div className="flex items-center gap-5">
          {menuLinks.slice(1).map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={isOn(l.href) ? "page" : undefined}
              className="flex items-center gap-1.5 transition-colors duration-300 hover:text-ultra"
            >
              {isOn(l.href) && (
                <span aria-hidden className="circle block size-1.5 bg-current" />
              )}
              {l.label}
            </Link>
          ))}
        </div>
        <a
          href={site.subscribe}
          target="_blank"
          rel="noreferrer"
          className="flex h-14 shrink-0 items-center bg-sun px-6 font-semibold text-ink transition-colors duration-300 hover:bg-ink hover:text-paper"
        >
          Join the club
        </a>
      </nav>

      {/* Mobile nav */}
      <nav className="flex h-12 items-center justify-between pl-5 text-[15px] md:hidden">
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2 font-semibold tracking-[-0.03em]"
        >
          <CircleLetter size="size-6" className="text-[13px]">M</CircleLetter>
          {site.short}
        </Link>
        <button
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          className="h-12 bg-sun px-5 font-semibold text-ink"
        >
          Menu
        </button>
      </nav>

      {open && (
        <div className="field-sun blueprint fixed inset-0 z-30 flex flex-col md:hidden">
          <div className="flex items-center justify-between pl-5 text-[15px]">
            <span className="font-semibold tracking-[-0.03em]">{site.name}</span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="h-12 bg-ink px-5 font-semibold text-paper"
            >
              Close
            </button>
          </div>
          <div className="flex flex-1 flex-col justify-center gap-1.5 px-5">
            {menuLinks.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="poster flex items-baseline gap-3 text-[clamp(2.6rem,13vw,3.8rem)]"
              >
                <span className="label w-6 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                {l.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center justify-between px-5 py-5 text-[15px]">
            <span>
              {site.name} © {new Date().getFullYear()}
            </span>
            <a href={site.subscribe} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              Join the club
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
