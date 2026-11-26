import { describe, expect, it } from "vitest";

const backendUrl = process.env.SECURITY_TEST_BACKEND_URL;
const publicKey = process.env.SECURITY_TEST_PUBLIC_KEY;
const token = process.env.SECURITY_TEST_TOKEN;
const viewerId = process.env.SECURITY_TEST_USER_ID;

async function request(path: string, body?: object, authenticated = true) {
  return fetch(`${backendUrl}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      apikey: publicKey ?? "",
      Authorization: `Bearer ${authenticated ? token : publicKey}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// Live integration checks use an ephemeral test session supplied by the runner.
// No credentials or application records are written by these tests.
describe.skipIf(!token || !viewerId || !backendUrl || !publicKey)("selected security access rules", () => {
  it("lets a signed-in student read reviews only for approved properties or themselves", async () => {
    const approved = await request("hostels_teaser?select=id&approval_status=eq.approved");
    expect(approved.ok).toBe(true);
    const ids = new Set((await approved.json()).map((row: { id: string }) => row.id));
    const response = await request("hostel_reviews?select=hostel_id,user_id");
    expect(response.ok).toBe(true);
    const reviews = await response.json();
    expect(reviews.length).toBeGreaterThan(0);
    for (const review of reviews) {
      expect(review.user_id === viewerId || ids.has(review.hostel_id)).toBe(true);
    }
  });

  it("denies signing an unattached property photo for a signed-in student", async () => {
    const response = await request("rpc/can_read_approved_hostel_media", {
      _object_name: `${viewerId}/photos/unattached-security-check.jpg`,
      _viewer_id: viewerId,
    });
    expect(response.ok).toBe(true);
    expect(await response.json()).toBe(false);
  });

  it("denies using another viewer identity to access property media", async () => {
    const response = await request("rpc/can_read_approved_hostel_media", {
      _object_name: `${viewerId}/photos/unattached-security-check.jpg`,
      _viewer_id: "00000000-0000-0000-0000-000000000000",
    });
    expect(response.ok).toBe(true);
    expect(await response.json()).toBe(false);
  });

  it("does not expose the media authorization function to signed-out visitors", async () => {
    const response = await request("rpc/can_read_approved_hostel_media", {
      _object_name: `${viewerId}/photos/unattached-security-check.jpg`,
      _viewer_id: viewerId,
    }, false);
    expect(response.ok).toBe(false);
    expect([401, 403, 404]).toContain(response.status);
  });
});