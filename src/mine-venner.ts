// ~*~ MINE VENNER ~*~
// Lim inn lenken til vennenes nettsider, én per linje, mellom anførselstegn
// og med komma bak. Rekkefølgen her er rekkefølgen på siden.
// Vil du bruke et eget profilbilde for en venn, legg bildet i public/venner/
// og skriv { url: "https://...", bilde: "/venner/navn.png" } i stedet for bare lenken.
export const MINE_VENNER: (string | { url: string; bilde?: string })[] = [
  { url: "https://anastasia-netlifecity.netlify.app/", bilde: "/venner/anastasia.png" },
];

export interface Friend {
  url: string;
  name: string;
  description?: string;
  avatar?: string;
}

type Tag = Record<string, string>;

const ATTR = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;

const decodeEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");

const tags = (html: string, name: string): Tag[] =>
  [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map(([tag]) => {
    const attrs: Tag = {};
    for (const m of tag.matchAll(ATTR)) {
      attrs[m[1].toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? "");
    }
    return attrs;
  });

const meta = (metas: Tag[], ...keys: string[]) => {
  for (const key of keys) {
    const hit = metas.find((m) => (m.property ?? m.name)?.toLowerCase() === key);
    if (hit?.content?.trim()) return hit.content.trim();
  }
};

const icon = (links: Tag[], ...rels: string[]) => {
  for (const rel of rels) {
    const hit = links.find(
      (l) =>
        l.rel?.toLowerCase().split(/\s+/).includes(rel) &&
        l.href &&
        !/^data:,?$/.test(l.href.trim()),
    );
    if (hit?.href) return hit.href;
  }
};

const absolute = (href: string | undefined, base: string) => {
  if (!href) return;
  try {
    return new URL(href, base).href;
  } catch {
    return;
  }
};

// Henter navn, beskrivelse og profilbilde fra en venns nettside.
// Profilbildet er ikonet siden viser i nettleserfanen (på nettsteder fra
// Netlife-malen er det profilbildet), ellers delingsbildet (og:image).
const getFriend = async (url: string): Promise<Friend> => {
  const fallback = { url, name: new URL(url).hostname.replace(/^www\./, "") };
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (mine venner)" },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return fallback;
    const html = await res.text();
    const base = res.url || url;
    const metas = tags(html, "meta");
    const links = tags(html, "link");
    const title = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
    return {
      url,
      name:
        meta(metas, "og:site_name", "og:title") ??
        (title ? decodeEntities(title).trim() : undefined) ??
        fallback.name,
      description: meta(metas, "description", "og:description"),
      avatar: absolute(
        icon(links, "apple-touch-icon", "icon", "shortcut") ??
          meta(metas, "og:image"),
        base,
      ),
    };
  } catch {
    return fallback;
  }
};

export const getFriends = () =>
  Promise.all(
    MINE_VENNER.map((v) => (typeof v === "string" ? { url: v } : v))
      .map((v) => ({ ...v, url: v.url.trim() }))
      .filter((v) => v.url)
      .map(async ({ url, bilde }) => {
        const friend = await getFriend(url);
        return bilde ? { ...friend, avatar: bilde } : friend;
      }),
  );
