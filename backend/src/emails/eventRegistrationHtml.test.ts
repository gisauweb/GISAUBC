import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sendEventCancellationEmail, sendWithRetry } from "../services/mail.js";
import {
  cancellationEmail,
  paymentLine,
  registrationEmail,
} from "./eventRegistrationHtml.js";

const logo = "https://gisaubc.com/emails/gisau-logo.png";
const base = {
  firstName: "Ana",
  eventTitle: "Liwetan",
  eventDate: new Date("2026-12-10T19:00:00-08:00"),
  location: "UBC Nest",
  amountDue: "10.00",
};

describe("paymentLine", () => {
  it("states the payment for each method", () => {
    assert.equal(paymentLine("free", "0"), "This event is free.");
    assert.equal(
      paymentLine("interac", "10.00"),
      "We've received your payment screenshot for $10.00. Our finance team will verify it."
    );
    assert.equal(
      paymentLine("cash", "10.00"),
      "Please bring $10.00 in cash to the door."
    );
  });

  it("never says paid for interac", () => {
    const html = registrationEmail({ ...base, paymentMethod: "interac" }, logo).html;
    assert.doesNotMatch(html, /paid/i);
  });
});

describe("registrationEmail", () => {
  it("includes the event date in Vancouver time and the app link", () => {
    const { html } = registrationEmail({ ...base, paymentMethod: "free" }, logo);
    assert.match(html, /Thursday, December 10, 2026/);
    assert.match(html, /7:00 p\.m\./);
    assert.match(html, /https:\/\/gisaubc\.com\/app/);
  });

  it("escapes inserted values", () => {
    const { html } = registrationEmail(
      { ...base, eventTitle: "<script>alert(1)</script>", paymentMethod: "free" },
      logo
    );
    assert.doesNotMatch(html, /<script>/);
    assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  });
});

describe("cancellationEmail", () => {
  it("asks for a refund by email when one is needed", () => {
    const { html } = cancellationEmail(
      { ...base, refundNeeded: true },
      logo
    );
    assert.match(html, /finance\.gisau@gmail\.com/);
    assert.match(html, /refund of \$10\.00/);
  });

  it("says nothing else to do when no refund is needed", () => {
    const { html } = cancellationEmail({ ...base, refundNeeded: false }, logo);
    assert.match(html, /Nothing else to do\./);
    assert.doesNotMatch(html, /finance\.gisau@gmail\.com/);
  });
});

describe("sendWithRetry", () => {
  const ok = { error: null };
  const limited = { error: { name: "rate_limit_exceeded", message: "slow" } };
  const broken = { error: { name: "application_error", message: "boom" } };

  it("retries once after rate limit", async () => {
    const results = [limited, ok];
    let calls = 0;
    await sendWithRetry(async () => {
      calls++;
      return results.shift() ?? ok;
    }, 0);
    assert.equal(calls, 2);
  });

  it("throws when the retry is also rate limited", async () => {
    let calls = 0;
    await assert.rejects(
      sendWithRetry(async () => {
        calls++;
        return limited;
      }, 0),
      /slow/
    );
    assert.equal(calls, 2);
  });

  it("throws without retrying on other errors", async () => {
    let calls = 0;
    await assert.rejects(
      sendWithRetry(async () => {
        calls++;
        return broken;
      }, 0),
      /boom/
    );
    assert.equal(calls, 1);
  });
});

describe("send without config", () => {
  it("returns false and sends nothing when RESEND_API_KEY or MAIL_FROM is missing", async () => {
    const saved = { key: process.env.RESEND_API_KEY, from: process.env.MAIL_FROM };
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    try {
      const sent = await sendEventCancellationEmail({
        ...base,
        to: "ana@example.com",
        refundNeeded: false,
      });
      assert.equal(sent, false);
    } finally {
      if (saved.key !== undefined) process.env.RESEND_API_KEY = saved.key;
      if (saved.from !== undefined) process.env.MAIL_FROM = saved.from;
    }
  });
});
