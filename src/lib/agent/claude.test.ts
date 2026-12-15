import { describe, expect, it } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { bronnenUit } from "./claude";

const citatie = (url: string, title: string | null) => ({
  type: "web_search_result_location" as const,
  url,
  title,
  cited_text: "…",
  encrypted_index: "x",
});

describe("bronnenUit", () => {
  it("haalt unieke bronnen uit de citaties van tekstblokken", () => {
    const content = [
      { type: "text", text: "Voor lassen geldt §4.16. ", citations: [citatie("https://iplo.nl/lassen", "Lassen - IPLO")] },
      { type: "text", text: "Meer info.", citations: [citatie("https://iplo.nl/lassen", "Lassen - IPLO"), citatie("https://wetten.overheid.nl/bal", null)] },
      { type: "text", text: "Zonder bron.", citations: null },
    ] as unknown as Anthropic.Beta.BetaContentBlock[];

    expect(bronnenUit(content)).toEqual([
      { url: "https://iplo.nl/lassen", titel: "Lassen - IPLO" },
      { url: "https://wetten.overheid.nl/bal", titel: "https://wetten.overheid.nl/bal" },
    ]);
  });

  it("telt pagina's die met web_fetch zijn geopend ook als bron", () => {
    const content = [
      {
        type: "web_fetch_tool_result",
        tool_use_id: "x",
        content: { type: "web_fetch_result", url: "https://iplo.nl/bal", retrieved_at: null, content: { type: "document", title: "Bal - IPLO" } },
      },
    ] as unknown as Anthropic.Beta.BetaContentBlock[];
    expect(bronnenUit(content)).toEqual([{ url: "https://iplo.nl/bal", titel: "Bal - IPLO" }]);
  });
});
