import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isOwnProofUrl } from "./paymentProof.js";

const supabaseUrl = "https://abc.supabase.co";
const userId = "user-123";
const base = `https://abc.supabase.co/storage/v1/object/public/payment_proofs/${userId}/`;

describe("isOwnProofUrl", () => {
  it("accepts own folder path", () => {
    assert.equal(isOwnProofUrl(`${base}shot.png`, userId, supabaseUrl), true);
  });

  it("rejects other user folder", () => {
    assert.equal(
      isOwnProofUrl(
        "https://abc.supabase.co/storage/v1/object/public/payment_proofs/other-user/x.png",
        userId,
        supabaseUrl,
      ),
      false,
    );
  });

  it("rejects another bucket", () => {
    assert.equal(
      isOwnProofUrl(
        `https://abc.supabase.co/storage/v1/object/public/other_bucket/${userId}/x.png`,
        userId,
        supabaseUrl,
      ),
      false,
    );
  });

  it("rejects path traversal", () => {
    assert.equal(isOwnProofUrl(`${base}../evil.png`, userId, supabaseUrl), false);
  });

  it("rejects query string", () => {
    assert.equal(isOwnProofUrl(`${base}x.png?token=1`, userId, supabaseUrl), false);
  });

  it("rejects fragment and backslash", () => {
    assert.equal(isOwnProofUrl(`${base}x.png#frag`, userId, supabaseUrl), false);
    assert.equal(isOwnProofUrl(`${base}a\\b.png`, userId, supabaseUrl), false);
  });

  it("rejects percent-encoding", () => {
    assert.equal(isOwnProofUrl(`${base}%2e%2e/x.png`, userId, supabaseUrl), false);
  });

  it("rejects non-string", () => {
    assert.equal(isOwnProofUrl(42, userId, supabaseUrl), false);
  });
});