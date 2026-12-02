import type { NextRequest } from "next/server";
import { jsonError, jsonSuccess } from "@/lib/api/response";
import {
  getDefaultShowingsService,
  ShowingValidationError,
} from "@/services/showings.service";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const service = getDefaultShowingsService();
    const showings = await service.listUpcomingShowings();

    return jsonSuccess({ showings });
  } catch {
    return jsonError(
      "SHOWINGS_FETCH_ERROR",
      "We couldn't load upcoming showings right now.",
      500
    );
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(
      "INVALID_JSON",
      "Please provide a valid JSON request body.",
      400
    );
  }

  try {
    const service = getDefaultShowingsService();
    const showing = await service.createShowing(body);

    return jsonSuccess({ showing }, 201);
  } catch (err) {
    if (err instanceof ShowingValidationError) {
      return jsonError(err.code, err.message, 400, err.fieldErrors);
    }

    return jsonError(
      "SHOWING_CREATE_ERROR",
      "We couldn't save your showing. Please try again.",
      500
    );
  }
}
