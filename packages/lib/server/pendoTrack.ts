import process from "node:process";
import { fetchWithTimeout } from "@calcom/lib/fetchWithTimeout";
import logger from "@calcom/lib/logger";
import { safeStringify } from "@calcom/lib/safeStringify";

const log = logger.getSubLogger({ prefix: ["pendoTrack"] });

const PENDO_TRACK_URL = "https://data.pendo-security.pendo-dev.com/data/track";
// Bounded so a slow analytics endpoint can't noticeably delay the request that triggered the event.
const PENDO_TRACK_TIMEOUT_MS = 2000;

type PendoTrackPropertyValue = string | number | boolean | null;

export type PendoTrackInput = {
  event: string;
  visitorId: string | number | null | undefined;
  accountId?: string | number | null;
  properties?: Record<string, PendoTrackPropertyValue | undefined>;
};

/**
 * Sends a server-side Track Event to Pendo.
 *
 * Never throws: analytics failures must not break the business flow that emitted the event.
 * It's a no-op when PENDO_TRACK_EVENT_SECRET isn't set, so local and self-hosted instances send nothing.
 * Users without an organization are treated as their own Pendo account.
 */
export async function pendoTrack({ event, visitorId, accountId, properties = {} }: PendoTrackInput) {
  const integrationKey = process.env.PENDO_TRACK_EVENT_SECRET;
  if (!integrationKey) return;

  const resolvedVisitorId = visitorId !== null && visitorId !== undefined ? String(visitorId) : "system";
  const resolvedAccountId =
    accountId !== null && accountId !== undefined ? String(accountId) : resolvedVisitorId;

  try {
    const response = await fetchWithTimeout(
      PENDO_TRACK_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-pendo-integration-key": integrationKey,
        },
        body: JSON.stringify({
          type: "track",
          event,
          visitorId: resolvedVisitorId,
          accountId: resolvedAccountId,
          timestamp: Date.now(),
          properties: Object.fromEntries(
            Object.entries(properties).filter(([, value]) => value !== undefined)
          ),
        }),
      },
      PENDO_TRACK_TIMEOUT_MS
    );

    if (!response.ok) {
      log.warn(`Pendo track request for "${event}" failed with status ${response.status}`);
    }
  } catch (error) {
    log.warn(`Pendo track request for "${event}" failed`, safeStringify(error));
  }
}
