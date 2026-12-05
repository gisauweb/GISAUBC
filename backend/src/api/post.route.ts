import express from "express";
import * as PostController from "../controllers/post.controller.js";
import { requireAdmin, requireAuth } from "../middleware.js";

const router = express.Router();

/**
 * GET all posts
 */
router.get("/", PostController.getAllPosts);

/**
 * GET upcoming posts
 */
router.get("/upcoming", PostController.getUpcomingPosts);

/**
 * GET past posts
 */
router.get("/past", PostController.getPastPosts);

/**
 * GET /posts/admin/all (admin): includes drafts
 */
router.get("/admin/all", requireAuth, requireAdmin, PostController.getAdminPosts);

/**
 * GET a published post by id (keep after the fixed paths above)
 */
router.get("/:id", PostController.getPostById);

/**
 * PATCH /posts/:id
 * Only accessible by admins.
 */
router.patch("/:id", requireAuth, requireAdmin, PostController.updatePost);

/**
 * POST /posts
 * Adds a new post to the database.
 * Only accessible by admins.
 */
router.post("/", requireAuth, requireAdmin, PostController.addPost);

export default router;
