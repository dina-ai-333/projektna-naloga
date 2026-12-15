const SERVER_URL = 'ws://localhost:8765';

export function connectGestureServer(onData) {
  const gestureText = document.getElementById('gesture');
  const confidenceText = document.getElementById('confidence');

  function connect() {
    const socket = new WebSocket(SERVER_URL);

    socket.onopen = () => {
      gestureText.textContent = 'Povezano';
    };

    socket.onmessage = (event) => {
      const data = JSON.parse(event.data);

      gestureText.textContent = data.gesture;
      confidenceText.textContent = `${Math.round(data.confidence * 100)} %`;

      onData(data);
    };

    // Ponovni poskus povezave, če strežnik ne teče
    socket.onclose = () => {
      gestureText.textContent = 'Strežnik ni povezan';
      confidenceText.textContent = '-- %';
      setTimeout(connect, 2000);
    };
  }

  connect();
}
