// app/sign-in/page.tsx
import Image from "next/image";
import { redirect } from "next/navigation";

import { getServerSession } from "@/lib/auth";
import { SignInForm } from "@/components/auth/sign-in-form";
import { Logo } from "@/components/misc/logo";

export const dynamic = "force-dynamic";

function safeCallback(raw?: string | string[]) {
  const val = Array.isArray(raw) ? raw[0] : raw;
  // Prevent open-redirect attacks: only allow local relative paths
  if (val && val.startsWith("/") && !val.startsWith("//")) {
    return val;
  }
  return "/admin/dashboard";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const sp = await searchParams;
  const callbackUrl = safeCallback(sp.callbackUrl);

  const session = await getServerSession();
  if (session?.user.role === "ADMIN") {
    redirect(callbackUrl);
  }

  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-2">
      {/* Desktop Left Panel: Image + Brand Overlay */}
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-[#097680] via-teal-900 to-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-10">
        {/* Drop any drywall/project photo at public/sign-in.webp (or update src) */}
        <Image
          src="/sign-in-image.png"
          alt="Perfect Joint Drywall project"
          fill
          priority
          sizes="50vw"
          className="object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/30" />

        {/* Top brand badge */}
        <div className="relative z-10 flex items-center gap-3">
          <Logo variant="noBg" size="sm" circular priority />
          <div className="text-white">
            <p className="text-sm font-semibold leading-tight">
              Perfect Joint Drywall
            </p>
            <p className="text-[11px] uppercase tracking-widest text-teal-200/80">
              Admin Portal
            </p>
          </div>
        </div>

        {/* Bottom copy */}
        <div className="relative z-10 max-w-md space-y-3 text-white">
          <h2 className="text-3xl font-bold leading-tight tracking-tight">
            Quotes, jobs &amp; crew — all in one place.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Review incoming leads, assign contractors, and send out quotes from
            the field or the office.
          </p>
        </div>
      </div>

      {/* Right Panel (Mobile + Desktop Form) */}
      <div className="flex flex-col justify-center px-5 py-10 sm:px-8 lg:px-12">
        <div className="mx-auto w-full max-w-sm space-y-7">
          <div className="space-y-4 text-center lg:text-left">
            <Logo
              variant="noBg"
              size="md"
              circular
              priority
              className="mx-auto lg:hidden"
            />
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Sign in
              </h1>
              <p className="text-sm text-muted-foreground">
                Enter your credentials to access the admin portal.
              </p>
            </div>
          </div>

          <SignInForm callbackUrl={callbackUrl} />
        </div>
      </div>
    </main>
  );
}