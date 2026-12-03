import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveRequestOrigin } from "@/lib/utils/request-origin";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const { pathname, searchParams } = request.nextUrl;
  const oauthError = searchParams.get("error_code") || searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  const hasOAuthErrorOnRoot = pathname === "/" && Boolean(oauthError && (searchParams.has("error_code") || searchParams.has("error_description")));

  // Skip Supabase Auth round-trip when the visitor has no Supabase session cookie.
  const hasAuthCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith("sb-"));
  if (!hasAuthCookie) {
    if (hasOAuthErrorOnRoot) {
      const loginUrl = new URL("/auth/login", resolveRequestOrigin(request));
      loginUrl.searchParams.set("error", oauthErrorDescription || "Sign-in session expired. Please try again.");
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "https://ifywkbanpwerjtlmvnew.supabase.co";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || "sb_publishable_m1BcPrEy6WMIFI5blWl8_g_YaqkdS3I";

  const supabase = createServerClient(
    url,
    key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (hasOAuthErrorOnRoot) {
    const origin = resolveRequestOrigin(request);
    if (user) {
      return NextResponse.redirect(new URL("/dashboard", origin));
    }
    const loginUrl = new URL("/auth/login", origin);
    loginUrl.searchParams.set("error", oauthErrorDescription || "Sign-in session expired. Please try again.");
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
