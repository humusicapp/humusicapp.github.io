// hum share page: reads the playlist packed into the link (after #) and shows it. Nothing is sent anywhere.
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ART_HOSTS = [['https://lh3.googleusercontent.com/', '~g'], ['https://yt3.googleusercontent.com/', '~G'], ['https://i.ytimg.com/', '~y'], ['https://i1.sndcdn.com/', '~s'],
    ...[1, 2, 3, 4, 5].map(n => [`https://is${n}-ssl.mzstatic.com/image/thumb/`, '~a' + n])];
  const longArt = u => { for (const [a, b] of ART_HOSTS) if (u.startsWith(b) && !u.startsWith('http')) return a + u.slice(b.length); return u; };
  const unb64url = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const clock = s => s ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '';
  const heart = '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>';
  const ext = '<svg viewBox="0 0 24 24"><path d="M14 4.5h5.5V10M19.5 4.5 11 13M17.5 14v4.5a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1H10"/></svg>';

  async function unpack(code) {
    const data = new Blob([unb64url(code)]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return JSON.parse(await new Response(data).text());
  }

  function fail() {
    document.title = 'Link not found · hum';
    $('.sh').innerHTML = `<div class="sh-error"><h1>This link doesn’t work</h1>
      <p>It may have been cut off when it was copied. Ask your friend to send it again.</p>
      <a class="btn btn-lg" href="./">See what hum is</a></div>`;
  }

  async function show() {
    const code = location.hash.slice(1);
    if (!code) return fail();
    let d;
    try { d = await unpack(code); } catch { return fail(); }
    if (!d || !Array.isArray(d.t) || !d.t.length) return fail();

    const tracks = d.t.map(([key, title, artist = '', secs = 0, art = '', vid = '']) => {
      const [src, ...rest] = String(key).split(':'), id = rest.join(':');
      const yt = src === 'youtube' ? id : vid;
      return { title, artist, secs, art: art ? longArt(art) : yt ? `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` : '', link: yt ? 'https://music.youtube.com/watch?v=' + yt : src === 'spotify' ? 'https://open.spotify.com/track/' + id : '' };
    });
    const one = d.k === 'song', liked = d.k === 'liked', who = d.by ? esc(d.by) : 'Someone';
    const name = one ? tracks[0].title : d.n || 'Playlist';
    document.title = `${name} · shared on hum`;

    // cover: one picture, four in a grid, or the Liked Songs heart
    const arts = [...new Set(tracks.map(t => t.art).filter(Boolean))];
    const cov = $('#cover'); cov.classList.remove('skel');
    if (liked) { cov.classList.add('liked'); cov.innerHTML = heart; }
    else if (!one && arts.length >= 4) { cov.classList.add('quad'); cov.innerHTML = arts.slice(0, 4).map(a => `<img src="${esc(a)}" alt="">`).join(''); }
    else if (arts[0]) cov.innerHTML = `<img src="${esc(one ? arts[0].replace(/=w226-h226/, '=w544-h544') : arts[0])}" alt="">`;
    if (arts[0]) { const bg = $('#shareBg'); bg.style.backgroundImage = `url("${arts[0]}")`; requestAnimationFrame(() => bg.classList.add('in')); }

    const mins = Math.round(tracks.reduce((s, t) => s + (t.secs || 0), 0) / 60);
    $('#eyebrow').textContent = `${d.by || 'Someone'} shared ${one ? 'a song' : liked ? 'their Liked Songs' : 'a playlist'}`;
    $('#title').textContent = name;
    $('#meta').textContent = one ? tracks[0].artist : `${tracks.length} song${tracks.length === 1 ? '' : 's'}${mins ? ` · about ${mins} min` : ''}`;
    $('#actions').hidden = false;
    $('#blend').hidden = !liked;
    if (one) document.querySelector('.sh').classList.add('one');

    const open = $('#openHum');
    open.href = 'hum://s/' + code;
    open.addEventListener('click', () => setTimeout(() => { $('#hint').hidden = false; }, 1800));

    $('#list').innerHTML = tracks.map((t, i) => `<li class="sh-row" style="animation-delay:${Math.min(i, 30) * 35}ms">
      <span class="n">${i + 1}</span>
      ${t.art ? `<img src="${esc(t.art)}" alt="" loading="lazy">` : '<span class="ph"></span>'}
      <div><div class="t">${esc(t.title)}</div><div class="a">${esc(t.artist)}</div></div>
      <span class="d">${clock(t.secs)}</span>
      ${t.link ? `<a class="go" href="${esc(t.link)}" target="_blank" rel="noopener" title="Listen on the web" aria-label="Listen to ${esc(t.title)} on the web">${ext}</a>` : '<span></span>'}
    </li>`).join('');
  }
  show();
  addEventListener('hashchange', () => location.reload());
})();
