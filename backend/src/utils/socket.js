let ioInstance = null;

function initSocket(io) {
  ioInstance = io;
  io.on('connection', (socket) => {
    socket.on('join:session', (sessionId) => {
      if (sessionId) socket.join(`session:${sessionId}`);
    });
    socket.on('join:role', (role) => {
      if (role) socket.join(`role:${role}`);
    });
  });
}

function emitEvent(event, payload, rooms = []) {
  if (!ioInstance) return;
  if (rooms.length === 0) {
    ioInstance.emit(event, payload);
  } else {
    rooms.forEach((room) => ioInstance.to(room).emit(event, payload));
  }
}

module.exports = { initSocket, emitEvent };
