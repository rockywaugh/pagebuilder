export async function GET() {
  return Response.json(
    { ok: true, service: "pagebuilder" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
