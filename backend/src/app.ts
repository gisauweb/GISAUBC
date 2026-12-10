import cors from "cors";
import "dotenv/config";
import express, { Router } from "express";
import auth from "./api/auth.route.js";
import member from "./api/member.route.js";
import merch from "./api/merch.route.js";
import post from "./api/post.route.js";
import registration from "./api/registration.route.js";
import { authReadLimiter, generalLimiter } from "./rateLimits.js";

const app = express();
const port = process.env.PORT || 3000;

// Vercel (and any reverse proxy) sets X-Forwarded-For. Required so
// express-rate-limit does not throw ERR_ERL_UNEXPECTED_X_FORWARDED_FOR.
app.set("trust proxy", 1);

// cors first, so the browser can read 429 responses
app.use(
  cors({
    origin: `${process.env.CLIENT_ORIGIN}`,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true, // if you use cookies or auth
  })
);

app.use(generalLimiter);

app.use(express.json());

const api = Router();
api.use("/posts", post);
api.use("/auth", auth);
api.use("/members", authReadLimiter, member);
api.use("/merch", merch);
api.use("/registrations", registration);

app.use("/api/v1", api);

app.get("/", (req, res) => {
  res.json({ message: "GISAU Backend API" });
});

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});

export default app;
