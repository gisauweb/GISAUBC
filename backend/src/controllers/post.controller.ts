import type { Request, Response } from "express";
import * as PostsService from "../services/post.js";
import {
  CLOSE_AFTER_OPEN,
  closesBeforeOpens,
  validatePostInput,
} from "../services/postInput.js";

/**
 * GET all posts (optional ?year=YYYY)
 */
export async function getAllPosts(req: Request, res: Response) {
  try {
    const yearParam = req.query.year as string | undefined;
    const typeParam = req.query.eventType as PostsService.EventType | undefined;

    let posts: PostsService.Post[] | null;
    if (yearParam) {
      const year = Number(yearParam);
      if (Number.isNaN(year)) {
        return res.status(400).json({ error: "Invalid year" });
      }
      posts = await PostsService.get_posts_by_year(year, typeParam);
    } else {
      posts = await PostsService.get_all_posts();
    }

    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch posts" });
  }
}

/**
 * GET upcoming posts
 */
export async function getUpcomingPosts(req: Request, res: Response) {
  try {
    const typeParam = req.query.eventType as PostsService.EventType | undefined;
    const posts = await PostsService.get_upcoming_posts(typeParam);
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch upcoming posts" });
  }
}

/**
 * GET past posts
 */
export async function getPastPosts(req: Request, res: Response) {
  try {
    const posts = await PostsService.get_past_posts();
    res.json(posts);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch past posts" });
  }
}

const parseId = (raw: unknown): number | null => {
  const id = Number(raw);
  return Number.isInteger(id) && id >= 1 && id <= 2147483647 ? id : null;
};

const invalidPost = (res: Response, details: Record<string, string>) =>
  res
    .status(400)
    .json({ error: "Invalid post data", code: "INVALID_POST", details });

/**
 * GET /posts/admin/all (admin): every post including drafts
 */
export async function getAdminPosts(_req: Request, res: Response) {
  try {
    res.json(await PostsService.get_admin_posts());
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch posts" });
  }
}

/**
 * GET /posts/:id (published only)
 */
export async function getPostById(req: Request, res: Response) {
  try {
    const id = parseId(req.params.id);
    const post = id ? await PostsService.get_published_post(id) : null;
    if (!post) return res.status(404).json({ error: "Post not found" });
    res.json(post);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch post" });
  }
}

/**
 * PATCH /posts/:id
 */
export async function updatePost(req: Request, res: Response) {
  try {
    const id = parseId(req.params.id);
    if (!id) return res.status(404).json({ error: "Post not found" });
    const input = validatePostInput(req.body, { partial: true });
    if (!input.ok) return invalidPost(res, input.details);

    const { registrationOpensAt: o, registrationClosesAt: c } = input.data;
    if ((o === undefined) !== (c === undefined)) {
      const stored = await PostsService.get_registration_window(id);
      if (!stored) return res.status(404).json({ error: "Post not found" });
      if (
        closesBeforeOpens(o === undefined ? stored.opens : o, c === undefined ? stored.closes : c)
      ) {
        return invalidPost(res, { registrationClosesAt: CLOSE_AFTER_OPEN });
      }
    }

    const post = await PostsService.update_post(id, input.data);
    if (!post) return res.status(404).json({ error: "Post not found" });
    res.json(post);
  } catch (err) {
    console.error("Error updating post:", err);
    res.status(500).json({ error: "Failed to update post" });
  }
}

/**
 * POST /posts
 * Adds a new post
 */
export async function addPost(req: Request, res: Response) {
  try {
    const input = validatePostInput(req.body, { partial: false });
    if (!input.ok) return invalidPost(res, input.details);

    // validatePostInput guarantees the required fields on create
    const newPost = await PostsService.add_post(
      input.data as Parameters<typeof PostsService.add_post>[0]
    );

    res.status(201).json(newPost);
  } catch (err) {
    console.error("Error creating post:", err);
    res.status(500).json({ error: "Failed to create post" });
  }
}
