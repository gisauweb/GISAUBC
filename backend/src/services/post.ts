import type { InferSelectModel } from "drizzle-orm";
import { and, desc, eq, gt, gte, lt } from "drizzle-orm";
import db from "../db/database.js";
import { posts } from "../db/schema/index.js";
import type { PostInput } from "./postInput.js";
import { get_counts_for_events } from "./registration.js";

// Automatically inferred type of a post
export type Post = InferSelectModel<typeof posts>;

export type PostWithCounts = Post & {
  registeredCount: number;
  spotsLeft: number | null;
};

export enum EventType {
  Event = "event",
  Rantangan = "rantangan",
}

export enum PostStatus {
  Draft = "draft",
  Published = "published",
}

const withCounts = async (rows: Post[]): Promise<PostWithCounts[]> => {
  const counts = await get_counts_for_events(
    rows.filter((p) => p.registrationMode === "internal").map((p) => p.id),
  );
  return rows.map((p) => {
    const registeredCount = counts.get(p.id) ?? 0;
    const spotsLeft =
      p.capacity === null ? null : Math.max(0, p.capacity - registeredCount);
    return { ...p, registeredCount, spotsLeft };
  });
};

/**
 * Get all published posts
 */
export const get_all_posts = async (): Promise<Post[] | null> => {
  try {
    const result = await db
      .select()
      .from(posts)
      .where(eq(posts.status, PostStatus.Published));
    return result;
  } catch (err) {
    console.error("Error fetching posts:", err);
    throw err;
  }
};

/**
 * Adds a new post to the database.
 */
export const add_post = async (
  postData: PostInput & Pick<Post, "title" | "date" | "location" | "type" | "coverImage">,
): Promise<Post> => {
  try {
    const [result] = await db.insert(posts).values(postData).returning();
    if (!result) throw new Error("Failed to insert post");
    return result;
  } catch (err) {
    console.error("Error adding post:", err);
    throw err;
  }
};

export const get_admin_posts = async (): Promise<PostWithCounts[]> =>
  withCounts(await db.select().from(posts).orderBy(desc(posts.date)));

/**
 * Published post by id with registration questions and counts; null if missing or draft.
 */
export const get_published_post = async (
  id: number,
): Promise<PostWithCounts | null> => {
  const [row] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, id), eq(posts.status, PostStatus.Published)));
  if (!row) return null;
  const [withCount] = await withCounts([row]);
  return withCount ?? null;
};

export const get_registration_window = async (id: number) => {
  const [row] = await db
    .select({
      opens: posts.registrationOpensAt,
      closes: posts.registrationClosesAt,
    })
    .from(posts)
    .where(eq(posts.id, id));
  return row ?? null;
};

export const update_post = async (
  id: number,
  patch: PostInput,
): Promise<Post | null> => {
  const [row] = await db
    .update(posts)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(posts.id, id))
    .returning();
  return row ?? null;
};

/**
 * Get upcoming posts
 * - Filters posts where date is in the future
 */
export const get_upcoming_posts = async (
  type: EventType | undefined
): Promise<Omit<PostWithCounts, "registrationQuestions">[]> => {
  try {
    const rows = await db
      .select()
      .from(posts)
      .where(
        and(
          gt(posts.date, new Date()),
          eq(posts.status, PostStatus.Published),
          type ? eq(posts.type, type) : undefined
        )
      );
    return (await withCounts(rows)).map(
      ({ registrationQuestions: _q, ...rest }) => rest
    );
  } catch (err) {
    console.error("Error fetching upcoming posts:", err);
    throw err;
  }
};

/**
 * Get past posts
 * - Filters posts where date is in the past
 */
export const get_past_posts = async (): Promise<Post[]> => {
  try {
    const now = new Date();
    return await db
      .select()
      .from(posts)
      .where(and(lt(posts.date, now), eq(posts.status, PostStatus.Published))); // date < now
  } catch (err) {
    console.error("Error fetching past posts:", err);
    throw err;
  }
};

/**
 * Get posts given a year
 */
export const get_posts_by_year = async (
  year: number,
  type: EventType | undefined
): Promise<Post[]> => {
  // Academic year:
  // start: June 1 (year)
  // end: June 1 (year + 1)

  const start = new Date(`${year}-06-01T00:00:00Z`);
  const end = new Date(`${Number(year) + 1}-06-01T00:00:00Z`);

  try {
    const now = new Date();

    if (type) {
      return await db
        .select()
        .from(posts)
        .where(
          and(
            gte(posts.date, start),
            lt(posts.date, end),
            lt(posts.date, now),
            eq(posts.type, type),
            eq(posts.status, PostStatus.Published)
          )
        )
        .orderBy(desc(posts.date));
    }

    return await db
      .select()
      .from(posts)
      .where(
        and(
          gte(posts.date, start),
          lt(posts.date, end),
          lt(posts.date, now),
          eq(posts.status, PostStatus.Published)
        )
      )
      .orderBy(desc(posts.date));
  } catch (err) {
    console.error("Error fetching posts by academic year:", err);
    throw err;
  }
};
