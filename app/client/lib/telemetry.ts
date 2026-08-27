import { loadTelemetryContracts } from "app/client/lib/imports";
import { logError } from "app/client/models/errors";
import { TelemetryEvent, TelemetryMetadataByLevel } from "app/common/Telemetry";
import { fetchFromHome, getGristConfig, pageHasHome } from "app/common/urlUtils";

export function logTelemetryEvent(event: TelemetryEvent, metadata?: TelemetryMetadataByLevel) {
  doLogTelemetryEvent(event, metadata).catch((e: Error) => {
    console.warn(`Failed to log telemetry event ${event}`, e);
    logError(e);
  });
}

async function doLogTelemetryEvent(event: TelemetryEvent, metadata?: TelemetryMetadataByLevel) {
  if (!pageHasHome()) { return; }

  const { telemetry } = getGristConfig();
  if (!telemetry) { return; }

  // The contracts are loaded on demand: they are a sizable documentation
  // object that only matters once an event is actually being logged.
  const { Level, TelemetryContracts } = await loadTelemetryContracts();
  const { telemetryLevel } = telemetry;
  if (Level[telemetryLevel] < TelemetryContracts[event].minimumTelemetryLevel) { return; }

  await fetchFromHome("/api/telemetry", {
    method: "POST",
    body: JSON.stringify({
      event,
      metadata,
    }),
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
    },
  });
}
