import type { Metadata } from "next";
import { Suspense } from "react";
import { Forward } from "./forward";

export const metadata: Metadata = {
  title: "Signing in",
  robots: { index: false, follow: false },
};

export default function OAuthCallback() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-24">
      <h1 className="mb-6 font-display text-4xl font-black uppercase">Signing in</h1>
      <Suspense fallback={null}>
        <Forward />
      </Suspense>
    </main>
  );
}
