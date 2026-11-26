import { connection } from "next/server";

// Liveness check. Rendered per request so it proves the server is up.
// Makes no PageSpeed call and reveals no configuration.
export async function GET() {
  await connection();
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
