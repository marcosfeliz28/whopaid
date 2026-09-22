import { NextResponse, type NextRequest } from "next/server";

// Protege /admin y /api/admin con usuario/contraseña del navegador (Basic auth).
export function middleware(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const pass = auth.startsWith("Basic ") ? atob(auth.slice(6)).split(":")[1] : "";
  if (pass && pass === process.env.ADMIN_PASSWORD) return NextResponse.next();
  return new NextResponse("Login required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="whopaid admin"' } });
}

export const config = { matcher: ["/admin", "/api/admin"] };
