import express from "express";
import * as RegistrationController from "../controllers/registration.controller.js";
import { requireAdmin, requireAuth } from "../middleware.js";
import { registrationReadLimiter, registrationWriteLimiter } from "../rateLimits.js";

const router = express.Router();
const admin = [requireAuth, requireAdmin];

// Specific paths come before /:eventId.
router.get("/me", requireAuth, registrationReadLimiter, RegistrationController.getMyRegistrations);
router.get("/quote/:eventId", requireAuth, registrationReadLimiter, RegistrationController.getQuote);
router.post("/", requireAuth, registrationWriteLimiter, RegistrationController.registerForEvent);

router.get("/admin/event/:eventId", ...admin, RegistrationController.getEventRegistrations);
router.get("/admin/refunds", ...admin, RegistrationController.getRefunds);
router.post("/admin/walk-in", ...admin, RegistrationController.addWalkIn);
router.post("/admin/:id/resend-email", ...admin, RegistrationController.resendConfirmation);
router.patch("/admin/:id", ...admin, RegistrationController.adminUpdateRegistration);

router.delete("/:eventId", requireAuth, registrationWriteLimiter, RegistrationController.cancelRegistration);

export default router;
