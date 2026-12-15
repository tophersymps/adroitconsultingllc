// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  requireAdminApiMock,
  getOrderRefundPreviewMock,
  executeAdminFullRefundMock,
} = vi.hoisted(() => ({
  requireAdminApiMock: vi.fn(),
  getOrderRefundPreviewMock: vi.fn(),
  executeAdminFullRefundMock: vi.fn(),
}));

vi.mock("@/lib/admin", () => ({
  requireAdminApi: requireAdminApiMock,
  notFoundJson: () => new Response(JSON.stringify({ error: "Not found" }), { status: 404 }),
}));

vi.mock("@/lib/db/payments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/db/payments")>();
  return {
    ...actual,
    getOrderRefundPreview: getOrderRefundPreviewMock,
  };
});

vi.mock("@/lib/payments/refund-service", () => ({
  executeAdminFullRefund: executeAdminFullRefundMock,
}));

import { GET, POST } from "./route";

function postRefund(body: Record<string, unknown>, sameOrigin = true) {
  return new NextRequest("http://localhost:3000/api/admin/orders/ord-1/refund", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(sameOrigin
        ? {
            origin: "http://localhost:3000",
            host: "localhost:3000",
            "sec-fetch-site": "same-origin",
          }
        : { "sec-fetch-site": "cross-site" }),
    },
    body: JSON.stringify(body),
  });
}

describe("admin order refund API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("denies non-admin callers on GET and POST with 403", async () => {
    requireAdminApiMock.mockResolvedValue({
      ok: false,
      response: new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 }),
    });

    const getRes = await GET(
      new NextRequest("http://localhost:3000/api/admin/orders/ord-1/refund"),
      { params: Promise.resolve({ id: "ord-1" }) },
    );
    const postRes = await POST(postRefund({ confirmed: true, reason: "test" }), {
      params: Promise.resolve({ id: "ord-1" }),
    });
    expect(getRes.status).toBe(403);
    expect(postRes.status).toBe(403);
  });

  it("requires explicit confirmed=true and a non-empty reason", async () => {
    requireAdminApiMock.mockResolvedValue({ ok: true, userId: "admin-1" });

    const unconfirmed = await POST(postRefund({ confirmed: false, reason: "test" }), {
      params: Promise.resolve({ id: "ord-1" }),
    });
    expect(unconfirmed.status).toBe(400);

    const shortReason = await POST(postRefund({ confirmed: true, reason: "no" }), {
      params: Promise.resolve({ id: "ord-1" }),
    });
    expect(shortReason.status).toBe(400);
  });

  it("executes full refund + subscription cancel via executeAdminFullRefund", async () => {
    requireAdminApiMock.mockResolvedValue({ ok: true, userId: "admin-1" });
    executeAdminFullRefundMock.mockResolvedValueOnce({
      ok: true,
      orderId: "ord-sub-1",
      refundedCents: 34800,
      revokedCourseIds: [],
      reassignedCourseIds: [],
      subscriptionCanceled: true,
    });

    const res = await POST(
      postRefund({
        confirmed: true,
        reason: "Customer requested cancellation",
        stripeReason: "requested_by_customer",
      }),
      { params: Promise.resolve({ id: "ord-sub-1" }) },
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      ok: boolean;
      subscriptionCanceled: boolean;
      refundedCents: number;
    };
    expect(json.ok).toBe(true);
    expect(json.subscriptionCanceled).toBe(true);
    expect(json.refundedCents).toBe(34800);
    expect(executeAdminFullRefundMock).toHaveBeenCalledWith({
      orderId: "ord-sub-1",
      actorUserId: "admin-1",
      reason: "Customer requested cancellation",
      stripeReason: "requested_by_customer",
    });
  });
});
