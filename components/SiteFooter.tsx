"use client";

import Link from "next/link";
import { hiddenSet, studioSection, useContent } from "@/components/content";
import { Asterisk, Label } from "@/components/Motifs";

const allColumns = [
  {
    title: "Club",
    links: [
      { label: "About", href: "/about", section: "", navId: "about" },
      { label: "Newsletter", href: "/newsletter", section: "archive", navId: "newsletter" },
      { label: "Offerings", href: "/offerings", section: "offerings", navId: "offerings" },
    ],
  },
  {
    title: "Practice",
    links: [
      { label: "Learn", href: "/learn", section: "learn", navId: "learn" },
      { label: "Fundamentals", href: "/fundamentals", section: "fundamentals", navId: "fundamentals" },
      { label: "Practice", href: "/practice", section: "practiceExercises", navId: "practice" },
      { label: "the Directory", href: "/directory", section: "directory", navId: "directory" },
      { label: "Stills", href: "/stills", section: "stills", navId: "stills" },
      { label: "Clips", href: "/clips", section: "clips", navId: "clips" },
    ],
  },
];

const typefaces = [
  { name: "Lora", href: "https://fonts.google.com/specimen/Lora" },
  { name: "Archivo Narrow", href: "https://fonts.google.com/specimen/Archivo+Narrow" },
];

export default function SiteFooter() {
  const content = useContent();
  const { site } = content;
  const hidden = hiddenSet(content);
  const columns = allColumns
    .map((c) => ({
      ...c,
      links: c.links.filter(
        (l) =>
          (!l.section || !hidden.has(l.section)) &&
          (!l.navId || !hidden.has("nav:" + l.navId)),
      ),
    }))
    .filter((c) => c.links.length > 0);
  return (
    /* The back cover: a light grey field ruled as a blueprint, the wordmark across
       it in poster type, the columns under it, trim marks in the corners. */
    <footer
      {...studioSection("site", "Site & links")}
      className="field-mist blueprint relative overflow-hidden px-5 pt-14 md:px-6 md:pt-20"
    >
      <p className="poster ink-l text-[clamp(3.6rem,13.5vw,13rem)] leading-[0.8]">
        the Motion
        <br />
        Social Club
        <Asterisk className="ml-[0.06em] inline-block size-[0.42em] align-top" />
      </p>
      <div className="mt-14 grid gap-10 border-t border-ink pt-8 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div>
          <p className="font-serif text-2xl font-bold leading-[1.05] tracking-[-0.03em]">
            {site.description}
          </p>
          <a
            href={site.subscribe}
            target="_blank"
            rel="noreferrer"
            className="btn btn-lg btn-primary mt-6"
          >
            Join the newsletter
          </a>
        </div>
        {columns.map((c) => (
          <div key={c.title}>
            <Label>{c.title}</Label>
            <ul className="mt-3.5 space-y-1.5 text-lg">
              {c.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition-colors duration-300 hover:text-ultra">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
        <div>
          <Label>Elsewhere</Label>
          <ul className="mt-3.5 space-y-1.5 text-lg">
            <li>
              <a href={site.substack} target="_blank" rel="noreferrer" className="transition-colors duration-300 hover:text-ultra">
                Substack
              </a>
            </li>
            <li>
              <a href={site.instagram} target="_blank" rel="noreferrer" className="transition-colors duration-300 hover:text-ultra">
                Instagram
              </a>
            </li>
            <li>
              <a href={site.linkedin} target="_blank" rel="noreferrer" className="transition-colors duration-300 hover:text-ultra">
                LinkedIn
              </a>
            </li>
            <li>
              <a href={`mailto:${site.email}`} className="transition-colors duration-300 hover:text-ultra">
                {site.email}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="mt-12 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-ink py-6 text-sm">
        <span>
          {site.name} © {new Date().getFullYear()}
        </span>
        {/* The two faces the site is set in. Pirata One is Posts Studio
            material, not the site's, so it stays out of this. */}
        <span className="flex flex-wrap items-center gap-x-1.5">
          Set in
          {typefaces.map((f, i) => (
            <span key={f.name} className="flex items-center gap-x-1.5">
              <a
                href={f.href}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                {f.name}
              </a>
              {i < typefaces.length - 1 && <span aria-hidden>&amp;</span>}
            </span>
          ))}
        </span>
        <span>Made by Esteban González, Montevideo</span>
      </div>
    </footer>
  );
}
