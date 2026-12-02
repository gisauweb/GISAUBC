import cors from "cors";
import "dotenv/config";
import express, { Router } from "express";
import auth from "./api/auth.route.js";
import * as AuthController from "./controllers/auth.controller.js";
import { requireAuth } from "./middleware.js";
import member from "./api/member.route.js";
import merch from "./api/merch.route.js";
import payment from "./api/payment.route.js";
import post from "./api/post.route.js";
import registration from "./api/registration.route.js";
import {
  authReadLimiter,
  generalLimiter,
  sensitiveLimiter,
} from "./rateLimits.js";

const app = express();
const port = process.env.PORT || 3000;

// Vercel (and any reverse proxy) sets X-Forwarded-For. Required so
// express-rate-limit does not throw ERR_ERL_UNEXPECTED_X_FORWARDED_FOR.
app.set("trust proxy", 1);

app.use(generalLimiter);

app.use(
  cors({
    origin: `${process.env.CLIENT_ORIGIN}`,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true, // if you use cookies or auth
  })
);

// Exclude the Stripe webhook path from JSON parsing — it needs the raw body for signature verification
app.use((req, res, next) => {
  if (req.originalUrl === "/api/v1/payment/webhook") return next();
  express.json()(req, res, next);
});

const api = Router();
api.use("/posts", post);
// /auth/me is registered directly here — bypasses the sensitive limiter entirely
api.get("/auth/me", authReadLimiter, requireAuth, AuthController.me);
api.use("/auth", sensitiveLimiter, auth);   // register, google, callback — strict limit
api.use("/members", authReadLimiter, member);
api.use("/merch", merch);
api.use("/payment", sensitiveLimiter, payment);
api.use("/registrations", registration);

app.use("/api/v1", api);

app.get("/", (req, res) => {
  res.json({ message: "GISAU Backend API" });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});

export default app;
