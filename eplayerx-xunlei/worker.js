// EplayerX / Stremio 字幕插件服务：迅雷看看字幕
// 部署到 Cloudflare Workers 后，把 https://你的域名/manifest.json 添加到 EplayerX 字幕插件
const MANIFEST = {
  id: "xunlei.subtitle",
  name: "迅雷看看字幕",
  version: "1.0.0",
  description: "基于迅雷看看接口的字幕搜索",
  resources: [{ name: "subtitles", types: ["movie", "series"], idPrefixes: ["tt"] }],
  types: ["movie", "series"],
  catalogs: [],
  idPrefixes: ["tt"],
  behaviorHints: { configurable: false }
};
function json(data) {
  return new Response(JSON.stringify(data), { headers: { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*" } });
}
function cleanName(s) {
  return decodeURIComponent(s || "").replace(/\.[a-z0-9]{2,4}$/i, "")
    .replace(/[._]+/g, " ").replace(/\b(1080p|720p|2160p|4k|web|bluray|blu-ray|x264|x265|h264|h265|hevc|aac|dts|atmos|hdr|remux|proper|repack)\b/gi, " ")
    .replace(/\s+/g, " ").trim();
}
async function searchXunlei(query) {
  const url = "https://api-shoulei-ssl.xunlei.com/oracle/subtitle?name=" + encodeURIComponent(query);
  const res = await fetch(url, { headers: { "User-Agent": "ForwardWidgets/1.0.2" } });
  const data = await res.json().catch(() => ({}));
  const list = Array.isArray(data.data) ? data.data : [];
  return list.filter(i => i.url).slice(0, 30).map(i => ({
    id: i.cid || i.url,
    url: i.url,
    lang: (i.languages && i.languages[0]) || "简体",
    label: i.simple_name || i.name || query,
    title: i.simple_name || i.name || query,
    releaseName: i.name || "",
    filename: i.name || ""
  }));
}
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (path === "/manifest.json") return json(MANIFEST);
    // Stremio: /subtitles/{type}/{id}.json 或 /subtitles/{type}/{id}/{extra}.json
    const m = path.match(/^\/subtitles\/([^/]+)\/([^/]+?)(?:\/([^/]+))?\.json$/);
    if (m) {
      let query = url.searchParams.get("title") || url.searchParams.get("query") || url.searchParams.get("name") || "";
      const extra = m[3] ? decodeURIComponent(m[3]) : "";
      if (!query && extra) {
        for (const pair of extra.split("&")) {
          const [k, v] = pair.split("=");
          if (k === "filename" || k === "title" || k === "query") query = cleanName(v || "");
        }
      }
      if (!query) return json({ subtitles: [] });
      try { return json({ subtitles: await searchXunlei(query) }); }
      catch (e) { return json({ subtitles: [] }); }
    }
    if (path === "/search") {
      const q = url.searchParams.get("q") || url.searchParams.get("title") || "";
      if (!q) return json({ subtitles: [] });
      return json({ subtitles: await searchXunlei(q) });
    }
    return json(MANIFEST);
  }
};
