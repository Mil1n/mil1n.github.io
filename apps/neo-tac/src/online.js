const Online = (() => {
  const identity = 'neo-id';
  const session = 'neo-room';
  let socket, retry, request, callbacks;
  let active = '';
  let timer;

  function send(data) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
  }

  function disconnect() {
    clearTimeout(timer);
    clearTimeout(retry);
    if (socket) {
      socket.onclose = socket.onmessage = socket.onopen = null;
      socket.close();
      socket = null;
    }
  }

  function close() {
    send({ type: 'leave' });
    disconnect();
    active = '';
    try { sessionStorage.removeItem(session); } catch { /* No persistent storage. */ }
  }

  function connect() {
    disconnect();
    callbacks.status(active ? 'reconnect' : 'connected');
    const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
    socket = ws;
    timer = setTimeout(() => ws.close(), 7500);
    ws.onopen = () => send(active ? { ...request, type: 'resume', code: active } : request);
    ws.onmessage = event => {
      clearTimeout(timer);
      const msg = JSON.parse(event.data);
      if (msg.type === 'state') {
        active = msg.code;
        try { sessionStorage.setItem(session, active); } catch { /* Reconnect without reload. */ }
        callbacks.state(msg);
        if (msg.ended) close();
      } else if (msg.type === 'qr') callbacks.qr(msg.url);
      else if (msg.type === 'reaction') callbacks.reaction(msg.value);
      else if (msg.type === 'error') {
        if (!active || msg.error === 'missing') { close(); callbacks.error(msg.error); }
        else callbacks.status(msg.error);
      }
    };
    ws.onclose = event => {
      clearTimeout(timer);
      if (!active || event.code === 4001) {
        close();
        callbacks.error(event.code === 4001 ? 'busy' : 'offline');
        return;
      }
      callbacks.status('reconnect');
      retry = setTimeout(connect, 1500);
    };
  }

  function open(type, code, name, avatar, handlers) {
    callbacks = handlers;
    let key;
    try {
      key = localStorage.getItem(identity);
      if (!key) {
        key = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(identity, key);
      }
    } catch { return callbacks.error('storage'); }
    request = { type, code, key, name, avatar, origin: location.origin };
    connect();
  }

  function previous() {
    try { return sessionStorage.getItem(session); } catch { return null; }
  }

  return { open, send, close, previous };
})();
