import type { Metadata } from "next";
import { Contact, LegalPage } from "@/components/legal";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms for using hexicidal.com and Hexicidal Studio.",
};

export default function Terms() {
  return (
    <LegalPage title="Terms of Use">
      <p>By using hexicidal.com or Hexicidal Studio you agree to these terms.</p>

      <h2>Prices are estimates</h2>
      <p>
        Card values come from public market data (TCGplayer market prices via Scryfall) on the date shown. They change
        constantly and are not an offer to buy or sell. Nothing here is financial advice, including the Secret Lair
        value tracking.
      </p>

      <h2>Links and support</h2>
      <p>
        Some TCGplayer links are affiliate links: Hexicidal may earn a commission at no extra cost to you. Ko-fi and
        Patreon support is voluntary and handled under those sites&apos; own terms.
      </p>

      <h2>Hexicidal Studio</h2>
      <p>
        Studio is Hexicidal&apos;s own tool for editing and posting its videos to YouTube, TikTok and Instagram. It is used
        only with Hexicidal&apos;s own accounts and follows each platform&apos;s terms, including the{" "}
        <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>.
      </p>

      <h2>Trademarks</h2>
      <p>
        Magic: The Gathering, Pokémon and other card names and images belong to their owners. Hexicidal is not
        affiliated with Wizards of the Coast, The Pokémon Company or Riot Games.
      </p>

      <h2>Contact</h2>
      <p>
        Questions? <Contact />.
      </p>
    </LegalPage>
  );
}
