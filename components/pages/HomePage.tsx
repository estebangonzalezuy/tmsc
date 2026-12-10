"use client";

import Link from "next/link";
import { hiddenSet, studioSection, useContent } from "@/components/content";
import Cta from "@/components/Cta";
import {
  Emphasize,
  LoopRule,
  Orbit,
  RegMarks,
  RoomIndex,
  SectionHeading,
} from "@/components/Motifs";
import OfferBlock from "@/components/learn/OfferBlock";
import PostList from "@/components/PostList";
import { ROOM_SPECS, type RoomCounts, type RoomPreviews } from "@/lib/rooms";

const FALLBACK_HEADLINE =
  "Tools change every week. *Criteria, craft and practice* don't.";

export default function HomePage({
  counts = {},
  previews = {},
}: {
  counts?: RoomCounts;
  previews?: RoomPreviews;
}) {
  const content = useContent();
  const { site, archive, quotes, stats, practiceExercises } = content;
  const hidden = hiddenSet(content);
  const latestPosts = archive.flatMap((y) => y.posts).slice(0, 5);

  /* A room follows the same two switches its nav link does: the content
     section behind it, and the Studio's own navigation toggle. A page the
     owner has taken out of the menu is a page that isn't ready, and the index
     is a louder front door than the menu. */
  const rooms = (content as { rooms?: { id: string; name: string; line: string }[] }).rooms ?? [];
  const visibleRooms = ROOM_SPECS.flatMap((spec) => {
    const copy = rooms.find((r) => r.id === spec.id);
    if (!copy) return [];
    if (hidden.has(spec.section) || hidden.has(`nav:${spec.navId}`)) return [];
    return [{ spec, copy }];
  });

  return (
    <>
      {/* Hero: the orbit card, at the size of a screen. The spiral winds
          behind the headline the way it winds behind "What the tech!", the
          kicker sits over it in poster type, and the headline is printed. */}
      <section
        {...studioSection("site", "Site & links")}
        className="relative flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center overflow-hidden px-5 py-20 text-center md:px-6"
      >
        <Orbit
          seed="hero"
          className="pointer-events-none absolute left-1/2 top-1/2 h-[min(92vh,64rem)] w-[min(150vw,92rem)] -translate-x-1/2 -translate-y-1/2"
        />
        <div className="relative flex flex-col items-center">
          <p className="poster text-[clamp(1.5rem,3vw,2.4rem)] leading-none">
            <em className="mr-[0.2em]">the</em>Motion Social Club&rsquo;s
          </p>
          <h1 className="mt-5 max-w-[11em] font-serif text-[clamp(2.9rem,7.6vw,6.9rem)] leading-[0.92]">
            <Emphasize text={site.headline || FALLBACK_HEADLINE} />
          </h1>
          <p className="poster mt-8 max-w-[22em] text-[clamp(1.4rem,2.6vw,2.1rem)] leading-[0.95]">
            {site.description}
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-5">
            <a
              href={site.subscribe}
              target="_blank"
              rel="noreferrer"
              className="btn btn-lg btn-primary handles"
            >
              Join the newsletter
            </a>
            <Link href="/about" className="textlink">
              What is the club? →
            </Link>
          </div>
        </div>
      </section>

      {/* What the club is, in four numbers, set the way the survey sets its
          count: poster figures on a sun field. */}
      {!hidden.has("stats") && (
        <section
          {...studioSection("stats", "Stats")}
          className="field-sun blueprint px-5 py-14 md:px-6 md:py-20"
        >
          <dl className="grid grid-cols-2 gap-y-10 md:grid-cols-4">
            {stats.map((s) => (
              <div key={s.label} className="pr-6">
                <dd className="poster ink-m text-[clamp(3.5rem,8vw,6.5rem)] leading-[0.85] [font-variant-numeric:tabular-nums]">
                  {s.value}
                </dd>
                <dt className="label mt-3">{s.label}</dt>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* The letters first. The club publishes these; the rooms are ways in. */}
      {!hidden.has("archive") && (
        <section
          {...studioSection("archive", "Newsletter archive")}
          className="px-5 md:px-6 py-16 md:py-24"
        >
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHeading
              label="The newsletter"
              title={
                <>
                  The latest <em>letters</em>
                </>
              }
            />
            <Link href="/newsletter" className="textlink">
              Browse the full archive →
            </Link>
          </div>
          <div className="mt-10">
            <PostList posts={latestPosts} />
          </div>
        </section>
      )}

      {/* The rooms. This is the index: the ways into the club, as a list
          with a preview beside it, the way a portfolio lists its work. */}
      {visibleRooms.length > 0 && (
        <section
          {...studioSection("rooms", "Rooms")}
          className="px-5 py-16 md:px-6 md:py-24"
        >
          {/* The count is read off the rooms rather than written down, so
              hiding one in the Studio doesn't leave the label lying. */}
          <SectionHeading
            label={`${visibleRooms.length} rooms, one club`}
            title={
              <>
                Ways <em>in</em>
              </>
            }
          />
          <div className="mt-10">
            <RoomIndex
              rooms={visibleRooms.map(({ spec, copy }, i) => ({
                id: spec.id,
                href: spec.href,
                number: String(i + 1).padStart(2, "0"),
                name: copy.name,
                line: copy.line,
                count: counts[spec.id],
                preview:
                  spec.id === "practice"
                    ? { items: practiceExercises.map((e) => e.title) }
                    : previews[spec.id],
              }))}
            />
          </div>
        </section>
      )}

      {/* The library. The same block the Learn page carries, so the offer is
          written once and the index shows it rather than describing it. */}
      {!hidden.has("learn") && !hidden.has("nav:learn") && (
        <section
          {...studioSection("learn", "Learn")}
          className="px-5 md:px-6 py-16 md:py-24"
        >
          <OfferBlock compact />
        </section>
      )}

      {/* Quote band — a red sheet, the quote printed across it in poster
          type, trim marks inside the corners. */}
      {!hidden.has("quotes") && quotes.length > 0 && (
        <section
          {...studioSection("quotes", "Quotes")}
          className="field-red blueprint relative px-5 py-20 md:px-6 md:py-28"
        >
          <RegMarks inset="22px" />
          <p className="poster ink-l mx-auto max-w-[14em] text-center text-[clamp(2.6rem,7vw,6.5rem)] leading-[0.86]">
            {quotes[0]}
          </p>
        </section>
      )}

      <LoopRule className="pt-14" />
      <Cta />
    </>
  );
}
