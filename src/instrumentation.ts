import type { Instrumentation } from "next";

/**
 * Larmen (docs/sakerhet.md): ramverket anropar det här när något går fel på servern, på en sida, i en åtgärd
 * eller i en adress under /api. Felet sparas så att det syns på ägarsidan.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { recordThrown } = await import("@/core/alarms");
  await recordThrown(err, context.routeType, context.routePath);
};
