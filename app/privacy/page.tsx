import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What hexicidal.com and Hexicidal Studio collect, and what they don't.",
};

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This covers hexicidal.com and Hexicidal Studio, the tool Hexicidal uses to edit and post its own videos.
        Short version: the site has no accounts, no ads and no cookies. It counts visits anonymously, and Studio only
        ever touches Hexicidal&apos;s own social accounts.
      </p>

      <h2>The website</h2>
      <ul>
        <li>There are no sign-ups, comments, forms or cookies set by this site.</li>
        <li>
          Visits are counted with Vercel Web Analytics and Speed Insights, which don&apos;t use cookies or identify you.
          They record things like the page, the site you came from, your country, device type and how fast the page
          loaded, and only show totals. See{" "}
          <a href="https://vercel.com/docs/analytics/privacy-policy">Vercel&apos;s analytics privacy notes</a>.
        </li>
        <li>
          If you arrive from a link like hexicidal.com/links?from=tiktok, the site remembers &ldquo;tiktok&rdquo; in your
          browser for that visit only (session storage, not a cookie) so TCGplayer links can say which platform sent
          you.
        </li>
        <li>
          The site is hosted on Vercel, which keeps standard server logs (such as IP address and pages requested) to run
          and protect the service.
        </li>
        <li>
          Links to TCGplayer, Ko-fi, Patreon and social networks take you to those sites, and their own privacy policies
          apply there. TCGplayer links are affiliate links through impact.com: they tell TCGplayer which platform, video and card the
          click came from (never who you are), and TCGplayer and impact.com may set their own cookies once you&apos;re on
          their site. Hexicidal earns a commission on purchases made through them.
        </li>
      </ul>

      <h2>Hexicidal Studio and connected accounts</h2>
      <p>
        Studio runs on the creator&apos;s own computer. It connects to YouTube, TikTok and Instagram only so the creator can
        upload and schedule videos to his own channels. When it is connected:
      </p>
      <ul>
        <li>
          It uses the account&apos;s basic profile (name/username) to show which account is connected, and permission to
          upload and publish videos.
        </li>
        <li>
          Sign-in tokens are stored only on that computer. They are not sent to hexicidal.com or anyone else, and they
          are deleted when the account is disconnected.
        </li>
        <li>
          For Instagram, the video is placed on a temporary unlisted link on Vercel Blob for the few minutes
          Instagram needs to fetch it, then deleted.
        </li>
        <li>It doesn&apos;t read, collect or store anyone else&apos;s data, messages or followers.</li>
      </ul>
      <p>
        Use of YouTube data follows the{" "}
        <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>.
        You can remove the app&apos;s access any time from your{" "}
        <a href="https://myaccount.google.com/permissions">Google</a>, TikTok or Instagram account settings.
      </p>

      <h2>Questions or deletion requests</h2>
      <p>
        To ask about or delete anything related to you, <Contact />.
      </p>
    </LegalPage>
  );
}
