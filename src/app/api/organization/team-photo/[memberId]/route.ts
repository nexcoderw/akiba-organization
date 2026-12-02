import { fetchTeamMemberPhoto } from "@/lib/team/team.server";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ memberId: string }> },
) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return new Response(null, {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  try {
    const { memberId } = await params;
    return await fetchTeamMemberPhoto(memberId);
  } catch {
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
