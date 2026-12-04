export const dynamic = "force-dynamic";

// Read at request time so the client ID lives in the server .env, not in the build.
export function GET() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  return Response.json({ googleClientId });
}
