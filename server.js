import { WebSocketServer } from 'ws';
import http from 'http';
import { setupWSConnection } from './node_modules/y-websocket/bin/utils.cjs';

const port = process.env.PORT || 1234;
const host = process.env.HOST || '0.0.0.0';

const server = http.createServer((request, response) => {
  response.writeHead(200, { 
    'Content-Type': 'text/plain', 
    'Access-Control-Allow-Origin': '*' 
  });
  response.end('Real-time Canvas Collaboration server is running!\n');
});

const wss = new WebSocketServer({ noServer: true });

wss.on('connection', (conn, req) => {
  setupWSConnection(conn, req, { gc: true });
  console.log(`[WebSocket] New connection established for room: ${req.url}`);
});

server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

server.listen(port, host, () => {
  console.log(`[Server] Canvas collaboration server running on http://${host}:${port}`);
});
