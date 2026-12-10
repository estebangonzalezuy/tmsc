
/* The rooms: the seven things the club actually holds, as the homepage lists
 * them.
 *
 * Which rooms exist, what they are called and what each one says are three
 * different kinds of fact, so they live in three places:
 *
 * - **Here**: where a room goes and which content section switches it off.
 *   Wiring, not copy.
 * - **content/site.json → rooms**: the name and the one line under it, edited
 *   in the Studio like everything else the owner writes.
 * - **The data**: the count on a room's pill is read off the walls and the
 *   manifests at build time, never typed. A room that says "744 entries" when
 *   the Directory holds 683 is worse than a room that says nothing.
 *
 * - **The preview**: what the index shows beside a room — a real frame, a
 *   real cover, or the first few things inside it — read in lib/home.ts the
 *   same way the counts are.
 *
 * This module is data only, so a server component can read it.
 */

export type RoomSpec = {
  id: string;
  href: string;
  /** The content section that powers it; hiding that hides the room. */
  section: string;
  /** The Studio's navigation toggle, which hides the room with the link. */
  navId: string;
};

export const ROOM_SPECS: RoomSpec[] = [
  {
    id: "directory",
    href: "/directory",
    section: "directory",
    navId: "directory",
  },
  {
    id: "stills",
    href: "/stills",
    section: "stills",
    navId: "stills",
  },
  {
    id: "clips",
    href: "/clips",
    section: "clips",
    navId: "clips",
  },
  {
    id: "fundamentals",
    href: "/fundamentals",
    section: "fundamentals",
    navId: "fundamentals",
  },
  {
    id: "learn",
    href: "/learn",
    section: "learn",
    navId: "learn",
  },
  {
    id: "newsletter",
    href: "/newsletter",
    section: "archive",
    navId: "newsletter",
  },
  {
    id: "practice",
    href: "/practice",
    section: "practiceExercises",
    navId: "practice",
  },
];

/** What a room's pill says, keyed by room id. Built in the page's server
 *  wrapper from the walls and the manifests. */
export type RoomCounts = Record<string, string>;

/** The small picture beside a room on the index: a real image out of the
 *  room (a frame, a clip's poster, the latest letter's cover), or, for a room
 *  that holds words rather than pictures, the first few things in it. */
export type RoomPreview = { image?: string; items?: string[] };

export type RoomPreviews = Record<string, RoomPreview>;
