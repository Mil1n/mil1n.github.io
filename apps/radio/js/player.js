// An Audio instance belongs to one tuning attempt. Superseded events and play()
// rejections cannot advance the new station or consume another queue item.
class RadioPlayer {
  constructor({ onChange, onPlaying, onNext, onPrevious, onMessage }) {
    this.onChange = onChange;
    this.onPlaying = onPlaying;
    this.onNext = onNext;
    this.onMessage = onMessage;
    this.state = "idle";
    const storedVolume = read("volume", .85);
    this.volume = Number.isFinite(storedVolume) ? Math.min(1, Math.max(0, storedVolume)) : .85;
    this.muted = !!read("muted", false);
    this.failed = new Set();
    this.autoFallback = read("auto-fallback", true) !== false;
    this.sleepEnd = 0;
    this.mode = "";
    this.remaining = 0;
    window.addEventListener("offline", () => {
      if (this.active) this.waitForNetwork();
    });
    window.addEventListener("online", () => {
      if (this.state === "offline") this.play(this.current, { resume: true });
    });
    if (navigator.mediaSession) {
      const actions = {
        play: () => { if (!this.active) this.play(this.current); },
        pause: () => this.pause(), stop: () => this.pause(),
        nexttrack: () => onNext(), previoustrack: onPrevious,
      };
      for (const [action, handler] of Object.entries(actions)) {
        try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Unsupported key */ }
      }
    }
  }

  get active() {
    return ["playing", "connecting", "reconnecting", "offline"].includes(this.state);
  }

  get level() {
    const fade = this.sleepEnd ? Math.min(1, Math.max(0, (this.sleepEnd - Date.now()) / 30000)) : 1;
    return this.volume * fade;
  }

  setVolume(value, muted = false) {
    if (!Number.isFinite(value)) return;
    value = Math.min(1, Math.max(0, value));
    RadioExperience.tick(this);
    this.volume = value;
    this.muted = Boolean(muted);
    if (this.audio) {
      this.audio.muted = this.muted;
      this.audio.volume = this.level;
    }
    save("volume", value);
    save("muted", this.muted);
    RadioExperience.tick(this);
    this.onChange();
  }

  setState(state) {
    if (this.state === "playing" && this.mode) {
      this.remaining = Math.max(0, this.deadline - Date.now());
      clearTimeout(this.modeTimer);
    }
    this.state = state;
    RadioExperience.tick(this, true);
    if (state === "playing" && this.mode) {
      this.deadline = Date.now() + this.remaining;
      this.modeTimer = setTimeout(() => this.onNext(), this.remaining);
    }
    if (navigator.mediaSession) navigator.mediaSession.playbackState = state === "playing" ? "playing" : "paused";
    this.onChange();
  }

  setMode(mode) {
    clearTimeout(this.modeTimer);
    this.mode = mode;
    this.remaining = mode === "scan" ? 15000 : 180000;
    this.deadline = Date.now() + this.remaining;
    this.onChange();
  }

  setSleep(minutes) {
    clearInterval(this.sleepTimer);
    this.sleepEnd = minutes ? Date.now() + minutes * 60000 : 0;
    if (this.audio) this.audio.volume = this.level;
    if (minutes) {
      this.sleepTimer = setInterval(() => {
        if (Date.now() >= this.sleepEnd) {
          this.pause();
          this.setMode("");
          this.setSleep(0);
          this.onMessage("Таймер остановил эфир");
        } else if (this.audio && this.sleepEnd - Date.now() < 30000) {
          this.audio.volume = this.level;
        }
      }, 500);
    }
    this.onChange();
  }

  release(fade = false) {
    clearTimeout(this.timeout);
    clearInterval(this.fadeIn);
    this.stopTrack?.();
    this.stopTrack = null;
    const old = this.audio;
    if (old) RadioStudio.release(old);
    this.audio = null;
    if (!old) return;
    const stop = () => {
      old.pause();
      RadioDSP.detach(old);
      old.removeAttribute("src");
      old.load();
    };
    if (!fade || old.paused) return stop();
    const start = Date.now(), level = old.volume;
    const timer = setInterval(() => {
      const fraction = Math.max(0, 1 - (Date.now() - start) / 260);
      old.volume = level * fraction;
      if (!fraction) {
        clearInterval(timer);
        stop();
      }
    }, 20);
  }

  pause() {
    this.release();
    this.setState("paused");
  }

  setFallback(enabled) {
    this.autoFallback = Boolean(enabled);
    save("auto-fallback", this.autoFallback);
  }

  waitForNetwork() {
    this.release();
    this.setState("offline");
  }

  play(station, { automatic = false, reconnect = false, resume = false, plain = false } = {}) {
    if (!station) return;
    if (!automatic) this.failed.clear();
    this.release(this.state === "playing");
    this.current = station;
    this.track = null;
    this.setState(reconnect ? "reconnecting" : "connecting");
    if (this.mode && !resume && !reconnect) this.remaining = this.mode === "scan" ? 15000 : 180000;
    if (!navigator.onLine) return this.waitForNetwork();

    const audio = new Audio();
    this.audio = audio;
    RadioStudio.attempt(audio);
    const useDSP = !plain && RadioDSP.wants(station);
    if (useDSP) audio.crossOrigin = "anonymous";
    audio.muted = this.muted;
    audio.volume = 0;
    let connected = false;
    const fail = error => {
      if (this.audio !== audio) return;
      if (!navigator.onLine) return this.waitForNetwork();
      this.release();
      if (error?.name === "NotAllowedError") {
        this.setState("paused");
        this.onMessage("Браузер ждёт нажатия кнопки воспроизведения");
        return;
      }
      if (useDSP && !connected) {
        RadioDSP.markUnsupported(station);
        this.play(station, { automatic: true, resume: true, plain: true });
        return;
      }
      if (connected && !reconnect) {
        this.setState("reconnecting");
        this.timeout = setTimeout(() => this.play(station, { automatic: true, reconnect: true }), 1400);
        return;
      }
      RadioExperience.mark(station,"failed");
      this.failed.add(stationId(station));
      if (this.autoFallback && this.failed.size < 8 && this.onNext(true)) return;
      this.setMode("");
      this.setState("error");
      this.onMessage(this.autoFallback ? "Не удалось подключиться к выбранным потокам. Попробуйте другую станцию." : "Не удалось подключиться к этой станции. Повторите попытку или выберите другую.");
    };

    const watchBuffer = () => {
      if (this.audio !== audio || this.state === "connecting" || this.state === "reconnecting") return;
      this.setState("reconnecting");
      this.timeout = setTimeout(fail, 15000);
    };
    audio.addEventListener("waiting", watchBuffer);
    audio.addEventListener("error", fail);
    audio.addEventListener("ended", fail);
    audio.addEventListener("playing", () => {
      if (this.audio !== audio || this.state === "playing") return;
      clearTimeout(this.timeout);
      this.setState("playing");
      if (connected) return;
      connected = true;
      this.failed.clear();
      this.onPlaying(station);
      RadioExperience.started(station,this);
      publishTrack(station, null);
      const start = Date.now();
      this.fadeIn = setInterval(() => {
        const fraction = Math.min(1, (Date.now() - start) / 420);
        audio.volume = this.level * fraction;
        if (fraction === 1) clearInterval(this.fadeIn);
      }, 20);
      this.stopTrack = watchTrack(station, track => {
        if (this.audio !== audio) return;
        this.track = track;
        publishTrack(station, track);
        this.onChange();
      });
    });
    this.timeout = setTimeout(fail, 15000);
    if (useDSP && !RadioDSP.attach(audio)) {
      RadioDSP.markUnsupported(station);
      this.play(station,{automatic:true,resume:true,plain:true});
      return;
    }
    audio.src = station.url_resolved;
    audio.play().catch(fail);
  }
}
