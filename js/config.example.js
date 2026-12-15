// Default configuration. To personalize, either:
//   1. copy this file to js/config.js and edit it (js/config.js is gitignored
//      and overrides this file when present), or
//   2. open config.html — a visual editor that exports a ready-made config.js.
// {q} in a URL is replaced with the URL-encoded query.
window.STARTPAGE_CONFIG = {
  search: {
    name: "Google",
    url: "https://www.google.com/search?q={q}",
    placeholder: "Search — or !yt, !gh, !gpt…",
  },

  // `search` handles "!bang query"; `home` handles a bare "!bang".
  bangs: {
    // AI
    gpt: { name: "ChatGPT", search: "https://chatgpt.com/?q={q}", home: "https://chatgpt.com" },
    cl: { name: "Claude", search: "https://claude.ai/new?q={q}", home: "https://claude.ai" },
    grok: { name: "Grok", search: "https://grok.com/?q={q}", home: "https://grok.com" },
    kimi: { name: "Kimi", home: "https://www.kimi.com" },
    pp: { name: "Perplexity", search: "https://www.perplexity.ai/search?q={q}", home: "https://www.perplexity.ai" },

    // Search & reference
    g: { name: "Google", search: "https://www.google.com/search?q={q}", home: "https://www.google.com" },
    ddg: { name: "DuckDuckGo", search: "https://duckduckgo.com/?q={q}", home: "https://duckduckgo.com" },
    w: { name: "Wikipedia", search: "https://en.wikipedia.org/wiki/Special:Search?search={q}", home: "https://en.wikipedia.org" },
    mdn: { name: "MDN", search: "https://developer.mozilla.org/en-US/search?q={q}", home: "https://developer.mozilla.org" },
    maps: { name: "Google Maps", search: "https://www.google.com/maps/search/?api=1&query={q}", home: "https://www.google.com/maps" },

    // Dev & media
    gh: { name: "GitHub", search: "https://github.com/search?q={q}&type=repositories", home: "https://github.com" },
    hn: { name: "Hacker News", search: "https://hn.algolia.com/?q={q}", home: "https://news.ycombinator.com" },
    yt: { name: "YouTube", search: "https://www.youtube.com/results?search_query={q}", home: "https://www.youtube.com" },
    x: { name: "X", search: "https://x.com/search?q={q}", home: "https://x.com" },
    r: { name: "Reddit", search: "https://www.reddit.com/search/?q={q}", home: "https://www.reddit.com" },

    // Shopping
    a: { name: "Amazon", search: "https://www.amazon.com/s?k={q}", home: "https://www.amazon.com" },
    ebay: { name: "eBay", search: "https://www.ebay.com/sch/i.html?_nkw={q}", home: "https://www.ebay.com" },
    tcg: { name: "TCGplayer", search: "https://www.tcgplayer.com/search/all/product?q={q}", home: "https://www.tcgplayer.com" },
    steam: { name: "Steam", search: "https://store.steampowered.com/search/?term={q}", home: "https://store.steampowered.com" },
  },

  // `icon` refers to a key in assets/icons.js.
  groups: [
    {
      title: "AI",
      links: [
        { name: "ChatGPT", url: "https://chatgpt.com", icon: "openai" },
        { name: "Claude", url: "https://claude.ai", icon: "claude" },
        { name: "Grok", url: "https://grok.com", icon: "grok" },
        { name: "Kimi", url: "https://www.kimi.com", icon: "kimi" },
        { name: "Perplexity", url: "https://www.perplexity.ai", icon: "perplexity" },
      ],
    },
    {
      title: "Dev",
      links: [
        { name: "GitHub", url: "https://github.com", icon: "github" },
        { name: "Hacker News", url: "https://news.ycombinator.com", icon: "ycombinator" },
        { name: "Railway", url: "https://railway.app", icon: "railway" },
        { name: "Tailscale", url: "https://login.tailscale.com/admin", icon: "tailscale" },
        { name: "Cloudflare", url: "https://dash.cloudflare.com", icon: "cloudflare" },
      ],
    },
    {
      title: "Google",
      links: [
        { name: "Gmail", url: "https://mail.google.com", icon: "gmail" },
        { name: "Calendar", url: "https://calendar.google.com", icon: "googlecalendar" },
        { name: "Drive", url: "https://drive.google.com", icon: "googledrive" },
        { name: "Maps", url: "https://www.google.com/maps", icon: "googlemaps" },
        { name: "Photos", url: "https://photos.google.com", icon: "googlephotos" },
      ],
    },
    {
      title: "Media & Social",
      links: [
        { name: "YouTube", url: "https://www.youtube.com", icon: "youtube" },
        { name: "X", url: "https://x.com", icon: "x" },
        { name: "Reddit", url: "https://www.reddit.com", icon: "reddit" },
        { name: "Twitch", url: "https://www.twitch.tv", icon: "twitch" },
        { name: "Spotify", url: "https://open.spotify.com", icon: "spotify" },
      ],
    },
    {
      title: "Shopping",
      links: [
        { name: "Amazon", url: "https://www.amazon.com", icon: "amazon" },
        { name: "eBay", url: "https://www.ebay.com", icon: "ebay" },
        { name: "TCGplayer", url: "https://www.tcgplayer.com", icon: "tcgplayer" },
        { name: "Steam", url: "https://store.steampowered.com", icon: "steam" },
        { name: "Newegg", url: "https://www.newegg.com", icon: "newegg" },
      ],
    },
    {
      title: "Homelab",
      links: [
        { name: "Forgejo", url: "https://git.example.com", icon: "forgejo" },
        { name: "Jellyfin", url: "https://jellyfin.example.com", icon: "jellyfin" },
        { name: "Uptime Kuma", url: "https://uptime.example.com", icon: "uptimekuma" },
        { name: "Karakeep", url: "https://karakeep.example.com", icon: "karakeep" },
        { name: "Beszel", url: "https://beszel.example.com", icon: "beszel" },
      ],
    },
  ],

  // Coordinates for the Open-Meteo weather widget (no API key needed).
  // Set to null to hide the widget. Default: New York City.
  weather: {
    name: "New York",
    url: "https://forecast7.com/en/40d71n74d01/new-york/",
    latitude: 40.7128,
    longitude: -74.006,
    unit: "fahrenheit", // or "celsius"
    cacheMinutes: 15,
  },

  clock: {
    hour12: true,
  },

  // Фон: shader = neuro | dithering | perlin | simplex | warp | off
  backdrop: {
    shader: "neuro",
    motion: "auto",
    speed: 0.12,
  },
};
