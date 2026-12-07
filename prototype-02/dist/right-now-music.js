/* AP-047 · one permanent body-level official player; the record follows real playback only. */
(() => {
  'use strict';
  const panel = document.querySelector('#right-now-popup');
  const note = panel?.closest('.work-now');
  const section = panel?.querySelector('#now-music');
  if (!panel || !note || !section) return;
  const tracks = [
    {title:'Nicole Kidman',artist:'ADÉLA',id:'3sB4Iv_tM7U'},
    {title:'360',artist:'Charli xcx',id:'WJW-VvmRKsE'},
    {title:'Sports car',artist:'Tate McRae',id:'7InTkBxPtK4'},
    {title:'Ain’t In LA',artist:'ADÉLA',id:'0ijm2Xui5N8'}
  ];
  const copy = {
    en:{region:'A little record corner',playing:'Playing',paused:'Paused',ready:'Ready when you are',loading:'Connecting to the official player…',buffering:'Buffering…',ended:'That was a good one. Play it again?',blocked:'Press play in the visible official video.',offscreen:'Paused: make room for the visible player.',closed:'Paused',error:'The official player couldn’t play this track.',timeout:'The player is taking too long to respond.',retry:'Try again',official:'Open official video ↗',previous:'Previous song',next:'Next song',play:'Play',pause:'Pause',caption:'Official video · full song',network:'Playback depends on YouTube availability in your region.',unavailable:'This track is unavailable here. Try the official link.',identity:'Official YouTube video',label:'RECORD CORNER',track:'Play '},
    'zh-CN':{region:'小小唱片角',playing:'正在播放',paused:'已暂停',ready:'准备好了，随时开播',loading:'正在连接官方播放器…',buffering:'正在缓冲…',ended:'这首好听，再来一遍？',blocked:'请点击可见官方视频里的播放键。',offscreen:'空间不足以完整展示视频，已暂停。',closed:'已暂停',error:'官方播放器暂时无法播放这首歌。',timeout:'播放器响应较慢，请重试。',retry:'重试',official:'打开官方视频 ↗',previous:'上一首',next:'下一首',play:'播放',pause:'暂停',caption:'官方视频 · 完整歌曲',network:'播放取决于所在地区的 YouTube 访问情况。',unavailable:'这首歌在当前环境暂不可用，可尝试官方链接。',identity:'YouTube 官方视频',label:'唱片角',track:'播放 '}
  };
  const icon = (name) => ({play:'<path d="m9 5 10 7-10 7Z" fill="currentColor"/>',pause:'<path d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor"/>',previous:'<path d="M6 5v14m13-14L9 12l10 7Z"/>',next:'<path d="M18 5v14M5 5l10 7-10 7Z"/>'})[name];
  const svg = (name) => '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">'+icon(name)+'</svg>';
  section.innerHTML = `<div class="rn-music-heading"><span class="rn-eyebrow"></span><span class="rn-track-number"></span></div>
    <div class="rn-turntable" aria-hidden="true"><div class="rn-deck-brand">CORA®<span>33⅓</span></div><div class="rn-platter"><div class="rn-record"><div class="rn-record-label"><span>CORA</span><span class="rn-record-title"></span><i></i></div></div></div><div class="rn-tonearm"><i></i><b></b></div><div class="rn-power-light"></div><div class="rn-deck-lines"></div></div>
    <div class="rn-player-row"><div class="rn-playing-title"><strong></strong><span></span></div><div class="rn-controls"><button type="button" data-rn-action="previous">${svg('previous')}</button><button type="button" class="rn-play" data-rn-action="play">${svg('play')}</button><button type="button" data-rn-action="next">${svg('next')}</button></div></div>
    <p class="rn-play-status" role="status" aria-live="polite"></p>
    <div class="rn-video-caption"></div><div class="rn-video-slot" aria-hidden="true"></div>
    <div class="rn-source-row"><a target="_blank" rel="noopener noreferrer"></a><button type="button" class="rn-retry" hidden></button></div><p class="rn-source-note"></p>`;
  const $ = selector => section.querySelector(selector);
  const buttons = [...panel.querySelectorAll('[data-rn-track]')];
  const slot = $('.rn-video-slot');
  const playButton = $('[data-rn-action="play"]');
  const host = document.createElement('section');
  host.id = 'rn-video-host';host.className = 'rn-video-host';host.hidden = true;
  host.setAttribute('role','region');
  host.innerHTML = `<header class="rn-mini-header"><span class="rn-mini-title"></span><button type="button" data-mini-action="play">${svg('play')}</button><button type="button" data-mini-action="close"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header><div class="rn-body-video"><div id="rn-youtube-mount"></div></div>`;
  host.setAttribute('translate','no');section.setAttribute('translate','no');
  document.body.append(host);
  const mount = host.querySelector('#rn-youtube-mount');
  const bodyVideo = host.querySelector('.rn-body-video');
  const miniPlay = host.querySelector('[data-mini-action="play"]');
  const miniClose = host.querySelector('[data-mini-action="close"]');
  let index = 0, state = 'ready', player = null, ready = false, apiPromise = null;
  let serial = 0, intent = false, timeout = 0, dockClosed = true, spin = null, layoutPending = false;
  let safetyDirty = true;
  let safeTop = 96, playerEpoch = 0, frameLoads = 0;
  let recoveries = 0, hasPlayed = false, requestStarted = 0;
  const startupDeadline = 8000;
  const events = [];
  function record(event, detail = {}) {
    events.push({event,at:Math.round(performance.now()),epoch:playerEpoch,...detail});
    if (events.length > 40) events.shift();
    host.dataset.lifecycle = JSON.stringify(events);
  }
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const language = () => document.documentElement.lang === 'zh-CN' ? 'zh-CN' : 'en';
  const t = key => copy[language()][key] || key;
  const reduced = () => media.matches || document.documentElement.classList.contains('reduced');
  const rnOpen = () => note.dataset.open === 'true' && !note.inert && !panel.inert;
  function deckVisible() {
    if (!rnOpen() || section.hidden || document.hidden) return false;
    const r = $('.rn-turntable').getBoundingClientRect(), p = panel.getBoundingClientRect();
    return r.top >= p.top + 44 && r.bottom <= Math.min(innerHeight,p.bottom) && r.right > 0 && r.left < innerWidth;
  }
  function videoVisible() {
    if (dockClosed || host.hidden || document.hidden) return false;
    const r = bodyVideo.getBoundingClientRect();
    return r.width >= 200 && r.height >= 200 && r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1;
  }
  function syncMotion(visibility) {
    const playing = state === 'playing' && (visibility?.deck ?? deckVisible()) && (visibility?.video ?? videoVisible());
    section.dataset.playing = String(playing);
    if (!reduced() && playing && window.gsap) {
      if (!spin) spin = gsap.to($('.rn-record'),{rotation:'+=360',duration:7.2,repeat:-1,ease:'none',paused:true});
      spin.play();
    } else spin?.pause();
    section.dataset.reduced = String(reduced());
  }
  function render() {
    const song = tracks[index], playing = state === 'playing';
    section.setAttribute('aria-label',t('region'));
    $('.rn-eyebrow').textContent = t('label');
    $('.rn-track-number').textContent = String(index+1).padStart(2,'0')+' / 04';
    $('.rn-playing-title strong').textContent = song.title;
    $('.rn-playing-title span').textContent = song.artist;
    $('.rn-record-title').textContent = song.title;
    $('.rn-play-status').textContent = t(state);
    $('.rn-video-caption').textContent = t('caption');
    $('.rn-source-note').textContent = t('network');
    const link = $('.rn-source-row a');
    link.href = 'https://www.youtube.com/watch?v='+song.id;link.textContent = t('official');
    $('.rn-retry').textContent = t('retry');
    $('.rn-retry').hidden = !['error','timeout','unavailable'].includes(state);
    playButton.setAttribute('aria-label',t(playing?'pause':'play'));
    playButton.setAttribute('aria-pressed',String(playing));playButton.innerHTML = svg(playing?'pause':'play');
    $('[data-rn-action="previous"]').setAttribute('aria-label',t('previous'));
    $('[data-rn-action="next"]').setAttribute('aria-label',t('next'));
    buttons.forEach((button,n) => {
      button.setAttribute('aria-pressed',String(!section.hidden && n === index));
      button.setAttribute('aria-label',t('track')+tracks[n].title+' — '+tracks[n].artist);
    });
    const iframe = host.querySelector('iframe');
    if (iframe) iframe.title = song.title+' — '+song.artist+' · '+t('identity');
    host.setAttribute('aria-label',language()==='en'?'Official music player':'官方音乐播放器');
    host.querySelector('.rn-mini-title').textContent = song.title+' — '+song.artist;
    miniPlay.setAttribute('aria-label',t(playing?'pause':'play'));miniPlay.setAttribute('aria-pressed',String(playing));miniPlay.innerHTML = svg(playing?'pause':'play');
    miniClose.setAttribute('aria-label',language()==='en'?'Stop and close music player':'停止并关闭音乐播放器');
    panel.querySelector('.now-updated dd').textContent = language()==='en'?'24 OCT 2026':'2026 年 10 月 24 日';
    section.dataset.state = state;host.dataset.state = state;
    syncMotion();
  }
  function setState(next) {state = next;render();}
  function clearTimeouts() {window.clearTimeout(timeout);timeout = 0;}
  function armTimeout() {
    clearTimeouts();
    const epoch = playerEpoch;
    timeout = window.setTimeout(() => {
      if (epoch !== playerEpoch) return;
      timeout = 0;
      if (!intent || dockClosed || document.hidden) return;
      if (!ready && !hasPlayed && recoverStartup()) return;
      record('timeout',{ready,recoveries});intent = false;try {player?.pauseVideo();} catch {}setState('timeout');
    },ready?18000:startupDeadline);
  }
  function cancelPending() {intent = false;++serial;clearTimeouts();}
  function pause(reason = 'paused') {
    cancelPending();try {player?.pauseVideo();} catch {}
    if (!section.hidden && !['error','timeout','unavailable'].includes(state)) setState(reason);
    else syncMotion();
  }
  function discardUnready() {
    ++playerEpoch;
    try {player?.destroy();} catch {}
    player = null;ready = false;mount.replaceChildren();host.dataset.playerReady = 'false';
  }
  function recoverStartup() {
    if (ready || hasPlayed || recoveries >= 1 || !intent || dockClosed || document.hidden || !videoVisible()) return false;
    record('automatic-recovery',{fromEpoch:playerEpoch});recoveries++;host.dataset.recoveries = String(recoveries);
    const ticket = ++serial;clearTimeouts();discardUnready();setState('loading');
    preparePlayer(ticket);
    return true;
  }
  function updateSafety() {
    if (!safetyDirty) return;
    safetyDirty = false;
    const lang = document.querySelector('.language-switch')?.getBoundingClientRect();
    safeTop = Math.max(72,Math.ceil(lang?.bottom || 72)+12);
    panel.style.setProperty('--rn-safe-top',safeTop+'px');
  }
  function layout() {
    layoutPending = false;
    if (dockClosed || section.hidden || document.hidden) {host.hidden = true;syncMotion({deck:false,video:false});return;}
    updateSafety();
    const r = slot.getBoundingClientRect(), p = panel.getBoundingClientRect();
    const headerBottom = panel.querySelector('.now-titlebar').getBoundingClientRect().bottom;
    const inline = rnOpen() && r.width >= 200 && r.height >= 200 && r.left >= 0 && r.right <= innerWidth && r.top >= Math.max(p.top+44,headerBottom)-1 && r.bottom <= Math.min(innerHeight,p.bottom);
    let x, y, width, height = 244;
    if (inline) {x = r.left;y = r.top;width = r.width;height = r.height;}
    else {
      const sideRoom = rnOpen()?Math.floor(p.left)-24:320;
      width = Math.min(320,innerWidth-24);
      if (sideRoom >= 200) width = Math.min(width,sideRoom);
      x = 12;let bottom = innerHeight-12;
      // Reserve actionable WORK controls rather than covering them with the official video.
      const obstacles = [];
      if (!note.inert && !rnOpen()) obstacles.push(note.querySelector('.now-trigger'));
      const tray = document.querySelector('.pool-add-tray');
      if (tray && !tray.closest('[inert]')) obstacles.push(tray);
      for (const obstacle of obstacles) {
        const o = obstacle.getBoundingClientRect(), css = getComputedStyle(obstacle);
        if (css.visibility !== 'hidden' && css.display !== 'none' && Number(css.opacity) > .05 && o.width > 0 && o.top > 0 && o.top < innerHeight && x < o.right && x+width > o.left) bottom = Math.min(bottom,o.top-12);
      }
      y = bottom-height;
    }
    const fits = width >= 200 && y >= safeTop && x+width <= innerWidth && y+height <= innerHeight;
    const visibleDeck = state === 'playing' && deckVisible();
    host.hidden = !fits;
    host.dataset.mode = inline?'inline':'dock';
    section.dataset.videoMode = inline?'inline':'dock';
    if (fits) {
      host.style.left = Math.round(x)+'px';host.style.top = Math.round(y)+'px';
      host.style.width = Math.floor(width)+'px';host.style.height = Math.floor(height)+'px';
    } else if (intent || state === 'playing' || state === 'buffering') pause('offscreen');
    syncMotion({deck:visibleDeck,video:fits});
  }
  // One scheduled layout per actual scroll/resize event, never a standing frame loop.
  function scheduleLayout() {if (dockClosed || section.hidden || document.hidden) return;if (!layoutPending) {layoutPending = true;requestAnimationFrame(layout);}}
  function showDeck() {
    updateSafety();
    const p = panel.getBoundingClientRect(), heading = $('.rn-music-heading').getBoundingClientRect();
    panel.scrollTop += heading.top - p.top - 44 - 12;
    layout();
  }
  function loadAPI() {
    if (window.YT?.Player) {host.dataset.apiState = 'ready';return Promise.resolve();}
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve,reject) => {
      let settled = false;const oldReady = window.onYouTubeIframeAPIReady;
      host.dataset.apiState = 'loading';record('api-request');
      const script = document.createElement('script');script.src = 'https://www.youtube.com/iframe_api';script.async = true;
      const timer = window.setTimeout(() => finish(false),startupDeadline);
      function finish(ok) {
        if (settled) return;settled = true;window.clearTimeout(timer);script.onerror = null;
        host.dataset.apiState = ok?'ready':'error';record(ok?'api-ready':'api-error');
        if (!ok) {script.remove();apiPromise = null;}
        ok?resolve():reject(new Error('Official player API unavailable'));
      }
      window.onYouTubeIframeAPIReady = () => {if (typeof oldReady === 'function') oldReady();finish(!!window.YT?.Player);};
      script.onerror = () => finish(false);document.head.append(script);
    });return apiPromise;
  }
  function onStateChange(event) {
    if (dockClosed) {try {event.target.pauseVideo();} catch {}if (state !== 'closed') setState('closed');return;}
    const value = event.data;record('player-state',{value});
    if (value === 1) {
      clearTimeouts();layout();if (!videoVisible()) {pause('offscreen');return;}
      intent = true;if (!hasPlayed) host.dataset.firstPlayDelayMs = String(Math.round(performance.now()-requestStarted));hasPlayed = true;host.dataset.playedTrack = tracks[index].id;setState('playing');
    } else if (value === 3) {
      layout();if (!videoVisible()) {pause('offscreen');return;}
      setState('buffering');armTimeout();
    } else if (value === 2) {
      clearTimeouts();intent = false;if (!['offscreen','closed','error','timeout','unavailable'].includes(state)) setState('paused');
    } else if (value === 0) {intent = false;clearTimeouts();setState('ended');}
    else if (value === 5 && !intent) setState('ready');
  }
  function makePlayer() {
    const epoch = ++playerEpoch;record('player-constructed',{track:tracks[index].id});host.dataset.playerEpoch = String(epoch);host.dataset.playerReady = 'false';
    const target = document.createElement('div');target.id = 'rn-youtube-player';
    const initialId = tracks[index].id;
    mount.replaceChildren(target);
    // Use the documented API-owned constructor rather than racing an existing iframe load.
    player = new YT.Player(target,{width:'480',height:'200',videoId:initialId,
      playerVars:{origin:location.origin,playsinline:1,controls:1,autoplay:0,rel:0,hl:language()},events:{
      onReady(event) {
        if (epoch !== playerEpoch) return;record('player-ready');host.dataset.playerReady = 'true';
        ready = true;clearTimeouts();layout();
        if (dockClosed) {intent = false;event.target.pauseVideo();setState('closed');return;}
        if (intent && videoVisible()) {setState('loading');armTimeout();if (initialId !== tracks[index].id) event.target.loadVideoById(tracks[index].id);else event.target.playVideo();}
        else {intent = false;event.target.pauseVideo();setState(videoVisible()?'blocked':'offscreen');}
      },onStateChange(event) {if (epoch === playerEpoch) onStateChange(event);},
      onError(event) {
        if (epoch !== playerEpoch) return;
        intent = false;clearTimeouts();section.dataset.errorCode = String(event.data);
        try {event.target.pauseVideo();} catch {}setState([100,101,150].includes(event.data)?'unavailable':'error');
      },onAutoplayBlocked() {if (epoch !== playerEpoch) return;intent = false;clearTimeouts();setState(dockClosed?'closed':'blocked');}
    }});
    const iframe = player.getIframe();
    iframe.title = tracks[index].title+' — '+tracks[index].artist+' · '+t('identity');
    iframe.referrerPolicy = 'strict-origin-when-cross-origin';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.addEventListener('load',() => {if (epoch === playerEpoch) {host.dataset.frameLoads = String(++frameLoads);record('iframe-load');}});
    armTimeout();
  }
  async function preparePlayer(ticket) {
    try {
      await loadAPI();
      if (ticket !== serial || !intent || dockClosed || document.hidden || player) return;
      layout();if (!videoVisible()) {pause('offscreen');return;}
      makePlayer();
    } catch {
      if (ticket !== serial || !intent || dockClosed || document.hidden) return;
      if (!recoverStartup()) {intent = false;clearTimeouts();setState('error');}
    }
  }
  function select(next) {
    index = (next+tracks.length)%tracks.length;record('song-click',{track:tracks[index].id});const ticket = ++serial;
    section.hidden = false;dockClosed = false;intent = true;delete section.dataset.errorCode;
    if (!requestStarted || state === 'closed') {requestStarted = performance.now();recoveries = 0;hasPlayed = false;host.dataset.recoveries = '0';}
    host.dataset.requestedTrack = tracks[index].id;
    setState('loading');showDeck();
    if (!videoVisible()) {pause('offscreen');return;}
    if (player) {
      if (ready) {armTimeout();player.loadVideoById(tracks[index].id);}
      // An unready instance retains the newest selection until its real onReady.
      else if (!timeout) armTimeout();
      return;
    }
    if (window.YT?.Player) makePlayer();else preparePlayer(ticket);
  }
  function togglePlay() {
    if (state === 'playing' || state === 'buffering') {pause();return;}
    if (!player || !ready || dockClosed) {select(index);return;}
    dockClosed = false;layout();if (!videoVisible()) {setState('offscreen');return;}
    intent = true;setState('loading');armTimeout();player.playVideo();
  }
  buttons.forEach((button,n) => button.addEventListener('click',() => select(n)));
  section.addEventListener('click',event => {
    const action = event.target.closest('[data-rn-action]')?.dataset.rnAction;
    if (action === 'previous') select(index-1);else if (action === 'next') select(index+1);else if (action === 'play') togglePlay();
  });
  $('.rn-retry').addEventListener('click',() => {
    record('manual-retry');
    // Keep one instance. Re-cue the selected official source after a recoverable error.
    if (player && ready) {dockClosed = false;intent = true;layout();setState('loading');armTimeout();player.loadVideoById(tracks[index].id);}
    else {
      // Explicit retry may replace a genuinely stalled player, never a layout change.
      discardUnready();select(index);
    }
  });
  miniPlay.addEventListener('click',togglePlay);
  miniClose.addEventListener('click',() => {
    record('user-stop');dockClosed = true;cancelPending();
    try {player?.stopVideo();} catch {}setState('closed');layout();
  });
  document.addEventListener('cora:nowchange',event => {if (event.detail.open) {safetyDirty=true;updateSafety();loadAPI().catch(() => {});}if (event.detail.open && !section.hidden) showDeck();else scheduleLayout();});
  document.addEventListener('cora:languagechange',() => {safetyDirty=true;if(rnOpen())updateSafety();render();scheduleLayout();});
  document.addEventListener('visibilitychange',() => {if (document.hidden) {record('background-pause');pause();}else layout();});
  window.addEventListener('pagehide',() => {pause();spin?.kill();spin = null;});
  window.addEventListener('pageshow',() => {render();layout();});
  window.addEventListener('resize',() => {safetyDirty=true;if(rnOpen())updateSafety();scheduleLayout();},{passive:true});
  window.addEventListener('scroll',scheduleLayout,{passive:true});
  panel.addEventListener('scroll',scheduleLayout,{passive:true});
  panel.addEventListener('transitionend',scheduleLayout);
  const rootObserver = new MutationObserver(scheduleLayout);
  rootObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  const noteObserver = new MutationObserver(scheduleLayout);
  noteObserver.observe(note,{attributes:true,attributeFilter:['inert','data-open','aria-hidden']});
  const panelObserver = new ResizeObserver(scheduleLayout);panelObserver.observe(panel);
  media.addEventListener('change',syncMotion);
  render();layout();
})();
