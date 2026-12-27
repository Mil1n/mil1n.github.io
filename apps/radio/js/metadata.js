// Read one ICY metadata block per poll, never an entire continuous stream.
// Browsers require the station to allow CORS and expose the icy-metaint header.
async function icyTrack(url, signal) {
  const response = await fetch(url, { signal, headers: { "Icy-MetaData": "1" } });
  if (!response.body) return null;
  const reader = response.body.getReader();
  try {
    const interval = Number(response.headers.get("icy-metaint"));
    if (!response.ok || !Number.isInteger(interval) || interval <= 0 || interval > 262144) return null;
    const bytes = new Uint8Array(interval + 1 + 255 * 16);
    let offset = 0;
    while (offset <= interval || offset < interval + 1 + bytes[interval] * 16) {
      const { value, done } = await reader.read();
      if (done) return null;
      const chunk = value.subarray(0, bytes.length - offset);
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const block = bytes.slice(interval + 1, interval + 1 + bytes[interval] * 16);
    let text = new TextDecoder().decode(block);
    if (text.includes("\uFFFD")) text = new TextDecoder("windows-1251").decode(block);
    const title = text.match(/StreamTitle='(.*?)';/i)?.[1]?.trim();
    if (!title) return null;
    const parts = title.split(" - ");
    const artist = parts.length > 1 ? parts.shift() : "";
    const art = text.match(/(?:artworkURL|StreamUrl)='(.*?)';/i)?.[1];
    return { artist, title: parts.join(" - "), cover: /\.(?:png|webp|jpe?g)(?:\?|$)/i.test(art) ? webUrl(art) : "" };
  } finally {
    reader.cancel().catch(() => {});
  }
}

async function currentTrack(station, signal) {
  if (station.url_resolved === "https://stream.radioparadise.com/mp3-192") {
    const res = await fetch("https://api.radioparadise.com/api/now_playing?chan=0", { signal });
    const data = await res.json();
    if (!data.title) return null;
    const cover = webUrl(data.cover) || (data.cover ? webUrl("https://img.radioparadise.com/covers/" + data.cover) : "");
    return { artist: data.artist, title: data.title, cover };
  }
  if (station.url_resolved === "https://ice2.somafm.com/groovesalad-128-mp3") {
    const res = await fetch("https://api.somafm.com/songs/groovesalad.json", { signal });
    const song = (await res.json()).songs?.[0];
    return song && { artist: song.artist, title: song.title, cover: webUrl(song.artwork) };
  }
  return icyTrack(station.url_resolved, signal);
}

function watchTrack(station, update) {
  let timer, controller, stopped = false, receivedTrack = false;
  async function poll() {
    controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    try {
      const track = await currentTrack(station, controller.signal);
      if (stopped) return;
      if (track?.title) {
        receivedTrack = true;
        update(track);
      }
      timer = setTimeout(poll, track ? 30000 : 90000);
    } catch {
      // Retry transient failures only for sources known to provide metadata.
      if (!stopped && receivedTrack) timer = setTimeout(poll, 60000);
    } finally {
      clearTimeout(timeout);
    }
  }
  poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
    controller.abort();
  };
}

function publishTrack(station, track) {
  if (!navigator.mediaSession || !window.MediaMetadata) return;
  const src = track?.cover || station.favicon || new URL("assets/icon-512.png", location.href).href;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track?.title || station.name,
      artist: track?.artist || station.name,
      album: track ? station.name : "Radio Online",
      artwork: [{ src }],
    });
  } catch { /* An unsupported artwork URL must not interrupt playback. */ }
}
