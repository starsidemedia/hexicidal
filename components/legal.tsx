import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import { links, site } from "@/lib/site-config";

export const UPDATED = "December 18, 2026";

export function Contact() {
  const email = site.email && !site.email.startsWith("TODO") ? site.email : null;
  return (
    <>
      {email ? (
        <>
          email <a href={`mailto:${email}`}>{email}</a> or{" "}
        </>
      ) : null}
      send a message on <a href={links.instagram}>Instagram</a> or <a href={links.youtube}>YouTube</a>
    </>
  );
}

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h1 className="font-display text-4xl font-black uppercase sm:text-5xl">{title}</h1>
        <p className="mt-2 font-body text-sm font-semibold text-ink/60">Last updated {UPDATED}</p>
        <div className="mt-8 space-y-4 font-body text-base leading-relaxed [&_a]:font-bold [&_a]:underline [&_h2]:mt-10 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:uppercase [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1">
          {children}
        </div>
      </main>
      <Footer />
    </>
  );
}
