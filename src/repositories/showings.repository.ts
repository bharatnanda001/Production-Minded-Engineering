import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { CityName } from "@/lib/cities";
import type { ShowingTimeSlot } from "@/lib/slots";
import { getSupabaseServerClient } from "@/lib/supabase/server";

export interface ShowingRecord {
  id: string;
  propertyAddress: string;
  city: CityName;
  showingDate: string;
  timeSlot: ShowingTimeSlot;
  agentName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateShowingRecordInput {
  propertyAddress: string;
  city: CityName;
  showingDate: string;
  timeSlot: ShowingTimeSlot;
  agentName: string;
}

export interface ShowingsRepository {
  listUpcoming(fromDateToronto: string): Promise<ShowingRecord[]>;
  create(input: CreateShowingRecordInput): Promise<ShowingRecord>;
}

interface ShowingRow {
  id: string;
  property_address: string;
  city: CityName;
  showing_date: string;
  time_slot: ShowingTimeSlot;
  agent_name: string;
  created_at: string;
  updated_at: string;
}

function mapRowToRecord(row: ShowingRow): ShowingRecord {
  return {
    id: row.id,
    propertyAddress: row.property_address,
    city: row.city,
    showingDate: row.showing_date,
    timeSlot: row.time_slot,
    agentName: row.agent_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createShowingsRepository(
  clientFactory: () => SupabaseClient = getSupabaseServerClient
): ShowingsRepository {
  return {
    async listUpcoming(fromDateToronto: string): Promise<ShowingRecord[]> {
      const supabase = clientFactory();
      const { data, error } = await supabase
        .from("showings")
        .select(
          "id, property_address, city, showing_date, time_slot, agent_name, created_at, updated_at"
        )
        .gte("showing_date", fromDateToronto)
        .order("showing_date", { ascending: true })
        .order("created_at", { ascending: true });

      if (error) {
        throw new Error(`Failed to fetch showings: ${error.message}`);
      }

      return ((data ?? []) as ShowingRow[]).map(mapRowToRecord);
    },

    async create(input: CreateShowingRecordInput): Promise<ShowingRecord> {
      const supabase = clientFactory();
      const payload = {
        property_address: input.propertyAddress,
        city: input.city,
        showing_date: input.showingDate,
        time_slot: input.timeSlot,
        agent_name: input.agentName,
      };

      const { data, error } = await supabase
        .from("showings")
        .insert(payload)
        .select(
          "id, property_address, city, showing_date, time_slot, agent_name, created_at, updated_at"
        )
        .single();

      if (error) {
        throw new Error(`Failed to create showing: ${error.message}`);
      }

      return mapRowToRecord(data as ShowingRow);
    },
  };
}
