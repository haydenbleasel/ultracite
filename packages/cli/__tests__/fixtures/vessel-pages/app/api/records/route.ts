export function GET() {
  return Response.json({ records: [] });
}

export async function DELETE() {
  return Response.json({ ok: true });
}
