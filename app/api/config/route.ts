import { connection } from "next/server";

// Read at request time so the client ID lives in the server .env, not in the build.
export async function GET() {
  await connection();
  const googleClientId = process.env.GOOGLE_CLIENT_ID ?? process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
  return Response.json({ googleClientId });
}
