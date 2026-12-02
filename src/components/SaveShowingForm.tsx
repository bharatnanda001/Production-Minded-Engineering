"use client";

import { useEffect, useState } from "react";
import { SUPPORTED_CITIES, type CityName } from "@/lib/cities";
import { SHOWING_TIME_SLOTS, type ShowingTimeSlot } from "@/lib/slots";

interface SaveShowingFormProps {
  selectedCity: CityName;
  todayToronto: string;
  prefilledDate: string | null;
  prefilledSlot: ShowingTimeSlot | null;
  onShowingSaved: () => Promise<void>;
}

export function SaveShowingForm({
  selectedCity,
  todayToronto,
  prefilledDate,
  prefilledSlot,
  onShowingSaved,
}: SaveShowingFormProps) {
  const [propertyAddress, setPropertyAddress] = useState("");
  const [city, setCity] = useState<CityName>(selectedCity);
  const [showingDate, setShowingDate] = useState(prefilledDate ?? todayToronto);
  const [timeSlot, setTimeSlot] = useState<ShowingTimeSlot>(
    prefilledSlot ?? "10 AM - 12 PM"
  );
  const [agentName, setAgentName] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setCity(selectedCity);
  }, [selectedCity]);

  useEffect(() => {
    if (prefilledDate) {
      setShowingDate(prefilledDate);
    }
  }, [prefilledDate]);

  useEffect(() => {
    if (prefilledSlot) {
      setTimeSlot(prefilledSlot);
    }
  }, [prefilledSlot]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});
    setSuccessMessage(null);

    if (propertyAddress.trim().length < 3) {
      setFieldErrors({
        propertyAddress: ["Property address must be at least 3 characters."],
      });
      return;
    }

    if (agentName.trim().length < 2) {
      setFieldErrors({
        agentName: ["Agent name must be at least 2 characters."],
      });
      return;
    }

    if (showingDate < todayToronto) {
      setFieldErrors({
        showingDate: ["Showing date cannot be in the past."],
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/showings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          propertyAddress: propertyAddress.trim(),
          city,
          showingDate,
          timeSlot,
          agentName: agentName.trim(),
        }),
      });

      const json = await response.json();

      if (!response.ok || !json.success) {
        if (json?.error?.details) {
          setFieldErrors(json.error.details);
        }
        setErrorMessage(
          json?.error?.code === "VALIDATION_ERROR"
            ? json.error.message
            : "We couldn't save your showing. Please try again."
        );
        return;
      }

      setPropertyAddress("");
      setSuccessMessage("Showing saved and added to your upcoming schedule.");
      await onShowingSaved();
    } catch {
      setErrorMessage("We couldn't save your showing. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section
      id="save-showing-section"
      aria-labelledby="save-showing-heading"
      className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3">
        <h2
          id="save-showing-heading"
          className="text-base font-semibold text-stone-900"
        >
          Save a Planned Showing
        </h2>
        <p className="text-xs text-stone-500">
          Book a daytime showing and monitor forecast risk automatically.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" noValidate>
        <div>
          <label
            htmlFor="showing-address"
            className="block text-xs font-medium text-stone-700 mb-1"
          >
            Property Address
          </label>
          <input
            id="showing-address"
            name="propertyAddress"
            type="text"
            required
            placeholder="e.g. 245 Lakeshore Rd E"
            value={propertyAddress}
            onChange={(e) => setPropertyAddress(e.target.value)}
            className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
          />
          {fieldErrors.propertyAddress?.[0] && (
            <p className="mt-1 text-xs text-rose-700">
              {fieldErrors.propertyAddress[0]}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="showing-city"
              className="block text-xs font-medium text-stone-700 mb-1"
            >
              City
            </label>
            <select
              id="showing-city"
              name="city"
              value={city}
              onChange={(e) => setCity(e.target.value as CityName)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {fieldErrors.city?.[0] && (
              <p className="mt-1 text-xs text-rose-700">
                {fieldErrors.city[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="showing-date"
              className="block text-xs font-medium text-stone-700 mb-1"
            >
              Date
            </label>
            <input
              id="showing-date"
              name="showingDate"
              type="date"
              required
              min={todayToronto}
              value={showingDate}
              onChange={(e) => setShowingDate(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
            />
            {fieldErrors.showingDate?.[0] && (
              <p className="mt-1 text-xs text-rose-700">
                {fieldErrors.showingDate[0]}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="showing-slot"
              className="block text-xs font-medium text-stone-700 mb-1"
            >
              Time Slot
            </label>
            <select
              id="showing-slot"
              name="timeSlot"
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value as ShowingTimeSlot)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
            >
              {SHOWING_TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            {fieldErrors.timeSlot?.[0] && (
              <p className="mt-1 text-xs text-rose-700">
                {fieldErrors.timeSlot[0]}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="showing-agent"
              className="block text-xs font-medium text-stone-700 mb-1"
            >
              Agent Name
            </label>
            <input
              id="showing-agent"
              name="agentName"
              type="text"
              required
              placeholder="e.g. Jordan Lee"
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none focus:ring-1 focus:ring-amber-600"
            />
            {fieldErrors.agentName?.[0] && (
              <p className="mt-1 text-xs text-rose-700">
                {fieldErrors.agentName[0]}
              </p>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800"
          >
            {errorMessage}
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
          >
            {successMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] w-full rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 disabled:opacity-60"
        >
          {isSubmitting ? "Saving Showing..." : "Save Showing"}
        </button>
      </form>
    </section>
  );
}
