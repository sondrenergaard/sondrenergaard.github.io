// ♫ DAGENS SPIN ♫
// Lim inn en Spotify-lenke (sang, album eller spilleliste) mellom anførselstegnene.
// La det stå tomt ("") for å skjule cover-bildet.
export const DAGENS_SPIN = "https://open.spotify.com/album/4K7poAysJnh9CCbBjxieMC";

export interface Spin {
  url: string;
  title?: string;
  artist?: string;
  kind?: string;
  released?: Date;
  cover?: string;
}

// Spotify skriver typen på engelsk; her er den norske varianten.
const KINDS: Record<string, string> = {
  album: "album",
  single: "singel",
  ep: "EP",
  compilation: "samlealbum",
  song: "sang",
};

const decodeEntities = (s: string) =>
  s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");

// Spotify-siden for sanger og album har en beskrivelse som starter med
// artisten og inneholder typen, f.eks. "Hiroshi Yoshimura · album · 2006 · 11 songs",
// og en egen linje med utgivelsesdatoen.
const getDetails = async (
  url: string,
): Promise<Pick<Spin, "artist" | "kind" | "released">> => {
  if (!/open\.spotify\.com\/(intl-[a-z]+\/)?(album|track)\//.test(url)) return {};
  try {
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return {};
    const html = await res.text();
    const description = html.match(
      /<meta property="og:description" content="([^"]*)"/,
    )?.[1];
    const parts = description ? decodeEntities(description).split(" · ") : [];
    const artist = parts[0]?.trim() || undefined;
    const kindKey = parts
      .slice(1)
      .map((p) => p.trim().toLowerCase())
      .find((p) => p in KINDS);
    const date = html.match(
      /<meta name="music:release_date" content="(\d{4}-\d{2}-\d{2})"/,
    )?.[1];
    return {
      artist,
      kind: kindKey ? KINDS[kindKey] : undefined,
      released: date ? new Date(`${date}T00:00:00Z`) : undefined,
    };
  } catch {
    return {};
  }
};

// Henter navn, artist og cover-bilde fra Spotify når siden bygges.
export const getSpin = async (): Promise<Spin | undefined> => {
  const url = DAGENS_SPIN.trim();
  if (!url) return undefined;
  const details = await getDetails(url);
  try {
    const res = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`,
    );
    if (!res.ok) return { url, ...details };
    const data = (await res.json()) as {
      title?: string;
      thumbnail_url?: string;
    };
    return { url, title: data.title, ...details, cover: data.thumbnail_url };
  } catch {
    return { url, ...details };
  }
};
