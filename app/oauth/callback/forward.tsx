"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

// TikTok and Instagram send sign-in codes here (they require an https address).
// Hexicidal Studio on the PC starts sign-in with a state beginning "hexpost-"
// and listens on 127.0.0.1:8765, so the code is forwarded straight to it.
// Nothing is stored on this site.
const STUDIO = "http://127.0.0.1:8765/callback";

export function Forward() {
  const params = useSearchParams();
  const code = params.get("code");
  const state = params.get("state") ?? "";
  const error = params.get("error_description") || params.get("error_reason") || params.get("error");
  const fromStudio = state.startsWith("hexpost-");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (code && fromStudio) {
      const q = new URLSearchParams({ code, state });
      window.location.replace(`${STUDIO}?${q.toString()}`);
    }
  }, [code, state, fromStudio]);

  if (error) {
    return (
      <p className="font-body text-lg">
        Sign-in didn&apos;t go through: <span className="font-bold">{error}</span>. Start it again from Hexicidal Studio.
      </p>
    );
  }
  if (!code || !fromStudio) {
    return <p className="font-body text-lg">Nothing to do here. Sign-ins start from Hexicidal Studio.</p>;
  }
  return (
    <div className="space-y-4 font-body text-lg">
      <p>Sending you back to Hexicidal Studio&hellip;</p>
      <p className="text-base text-ink/70">
        If Studio doesn&apos;t pick it up, copy this code and paste it into Studio:
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <code className="max-w-full break-all rounded-lg border-[3px] border-ink bg-white px-3 py-2 text-sm">{code}</code>
        <button
          type="button"
          className="btn bg-pop-yellow"
          onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true))}
        >
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
    </div>
  );
}
