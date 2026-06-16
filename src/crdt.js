import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';
import { IndexeddbPersistence } from 'y-indexeddb';

// Extract or generate a room name from URL hash
export let roomName = window.location.hash.slice(1);
if (!roomName) {
  roomName = 'room-' + Math.random().toString(36).substring(2, 9);
  window.location.hash = roomName;
}

// Reload the page when hash changes to tear down and recreate Yjs providers for the new room
window.addEventListener('hashchange', () => {
  window.location.reload();
});

// Pastel colors for user cursors
const colors = [
  '#f28b82', // pastel red
  '#fbbc04', // pastel orange
  '#fff475', // pastel yellow
  '#ccff90', // pastel green
  '#a7ffeb', // pastel teal
  '#cbf0f8', // pastel blue
  '#aecbfa', // pastel dark blue
  '#d7aefb', // pastel purple
  '#fdcfe8', // pastel pink
  '#e6c9a8'  // pastel brown
];

const animalNames = [
  'Creative Koala', 'Sketchy Panda', 'Ink Raven', 'Paint Penguin',
  'Design Dolphin', 'Doodle Duck', 'Canvas Chameleon', 'Pixel Fox',
  'Artistic Otter', 'Drafting Deer', 'Brush Beaver', 'Glow Giraffe'
];

// Load or assign persistent user identities
export let username = localStorage.getItem('collab_username');
if (!username) {
  username = animalNames[Math.floor(Math.random() * animalNames.length)];
  localStorage.setItem('collab_username', username);
}

export let userColor = localStorage.getItem('collab_usercolor');
if (!userColor) {
  userColor = colors[Math.floor(Math.random() * colors.length)];
  localStorage.setItem('collab_usercolor', userColor);
}

// Initialize Yjs Document
export const ydoc = new Y.Doc();

// Initialize local IndexedDB persistence (offline-first)
export const indexeddbProvider = new IndexeddbPersistence(roomName, ydoc);

// Initialize remote WebSocket synchronization
// Resolves dynamically to the local IP/hostname on port 1234 during local development
// (which allows other devices on the same Wi-Fi network to connect), supports
// environment variable configuration, and falls back to a public Yjs demo sync server for production/Netlify.
const getWsUrl = () => {
  if (import.meta.env.VITE_WS_SERVER_URL) {
    return import.meta.env.VITE_WS_SERVER_URL;
  }

  const hostname = window.location.hostname;
  
  // Detect local development (localhost, loopback, private Wi-Fi IPs, or mDNS .local domains)
  const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
  const isPrivateIp = hostname.startsWith('192.168.') || 
                      hostname.startsWith('10.') || 
                      (hostname.startsWith('172.') && (parseInt(hostname.split('.')[1], 10) >= 16 && parseInt(hostname.split('.')[1], 10) <= 31));
  const isLocalDomain = hostname.endsWith('.local');

  if (isLocalhost || isPrivateIp || isLocalDomain) {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${hostname}:1234`;
  }

  return 'wss://demos.yjs.dev';
};

const wsUrl = getWsUrl();

export const websocketProvider = new WebsocketProvider(wsUrl, roomName, ydoc);

// Shared map for canvas elements: key is element ID, value is shape object
export const sharedElements = ydoc.getMap('elements');

// Shared undo manager for local operations
export const undoManager = new Y.UndoManager(sharedElements);

// Awareness protocol for user presence (cursors, identity)
export const awareness = websocketProvider.awareness;

// Initialize local user presence state
awareness.setLocalStateField('user', {
  name: username,
  color: userColor,
  cursor: null // { x, y } coordinates on canvas
});

console.log(`[Yjs] Initialized room "${roomName}" for user "${username}" (color: ${userColor})`);
