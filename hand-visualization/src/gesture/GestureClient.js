const SERVER_URL = 'ws://localhost:8765';

export function connectGestureServer(onData) {
  // Prikaz prepoznane geste
  const label = document.createElement('div');
  label.id = 'gesture-label';
  label.style.position = 'fixed';
  label.style.bottom = '20px';
  label.style.left = '20px';
  label.style.color = '#00d4ff';
  label.style.fontFamily = 'monospace';
  label.style.fontSize = '18px';
  label.textContent = 'POVEZOVANJE...';
  document.body.appendChild(label);

  function connect() {
    const socket = new WebSocket(SERVER_URL);

    socket.onopen = () => {
      label.textContent = 'POVEZANO';
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      label.textContent =
        `GESTA: ${data.gesture} (${Math.round(data.confidence * 100)} %)`;

      onData(data);
    };

    // Ponovni poskus povezave, če strežnik ne teče
    socket.onclose = () => {
      label.textContent = 'STREŽNIK NI POVEZAN';
      setTimeout(connect, 2000);
    };
  }

  connect();
}
