import { ShowingPlannerClient } from "@/components/ShowingPlannerClient";
import {
  getTorontoFormattedDate,
  getTorontoTodayDateString,
} from "@/lib/timezone";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const now = new Date();
  const todayToronto = getTorontoTodayDateString(now);
  const torontoFormattedDate = getTorontoFormattedDate(now);

  return (
    <ShowingPlannerClient
      todayToronto={todayToronto}
      torontoFormattedDate={torontoFormattedDate}
    />
  );
}
