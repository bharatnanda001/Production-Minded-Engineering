import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockListUpcomingShowings = vi.fn();
const mockCreateShowing = vi.fn();

vi.mock("@/services/showings.service", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/services/showings.service")>();
  return {
    ...actual,
    getDefaultShowingsService: () => ({
      listUpcomingShowings: mockListUpcomingShowings,
      createShowing: mockCreateShowing,
    }),
  };
});

import { GET, POST } from "@/app/api/showings/route";
import { ShowingValidationError } from "@/services/showings.service";

describe("/api/showings", () => {
  beforeEach(() => {
    mockListUpcomingShowings.mockReset();
    mockCreateShowing.mockReset();
  });

  it("GET returns 200 with upcoming showings", async () => {
    mockListUpcomingShowings.mockResolvedValue([
      {
        id: "s-1",
        propertyAddress: "123 King St W",
        city: "Toronto",
        showingDate: "2026-12-02",
        timeSlot: "10 AM - 12 PM",
        agentName: "Alex Morgan",
        riskStatus: "GOOD",
        forecastSummary: "Excellent — Clear sky, around 16°C.",
      },
    ]);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.showings).toHaveLength(1);
  });

  it("GET returns 500 without leaking internal DB errors", async () => {
    mockListUpcomingShowings.mockRejectedValue(
      new Error("connection string postgres://secret")
    );

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(500);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("SHOWINGS_FETCH_ERROR");
    expect(JSON.stringify(body)).not.toContain("postgres://");
  });

  it("POST returns 201 when showing is valid", async () => {
    mockCreateShowing.mockResolvedValue({
      id: "s-new",
      propertyAddress: "45 Lakeshore Rd",
      city: "Oakville",
      showingDate: "2026-12-03",
      timeSlot: "2 PM - 4 PM",
      agentName: "Jordan Lee",
    });

    const req = new NextRequest("http://localhost/api/showings", {
      method: "POST",
      body: JSON.stringify({
        propertyAddress: "45 Lakeshore Rd",
        city: "Oakville",
        showingDate: "2026-12-03",
        timeSlot: "2 PM - 4 PM",
        agentName: "Jordan Lee",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body.success).toBe(true);
    expect(body.data.showing.id).toBe("s-new");
  });

  it("POST returns 400 VALIDATION_ERROR on invalid showing input", async () => {
    mockCreateShowing.mockRejectedValue(
      new ShowingValidationError("Please check the showing details.", {
        city: ["Please select a supported GTA city."],
      })
    );

    const req = new NextRequest("http://localhost/api/showings", {
      method: "POST",
      body: JSON.stringify({ city: "Invalid" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.city).toBeDefined();
  });

  it("POST returns 400 INVALID_JSON on malformed JSON", async () => {
    const req = new NextRequest("http://localhost/api/showings", {
      method: "POST",
      body: "{bad",
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body.error.code).toBe("INVALID_JSON");
  });
});
