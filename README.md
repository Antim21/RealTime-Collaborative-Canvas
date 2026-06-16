<p align="center">
  <img src="./public/banner.png" alt="CollabCanvas Banner" width="100%" />
</p>

<h1 align="center">🎨 CollabCanvas</h1>

<p align="center">
  <strong>A real-time collaborative drawing whiteboard powered by CRDTs, WebSockets & HTML5 Canvas</strong>
</p>

<p align="center">
  <a href="https://github.com/Antim21/RealTime-Collaborative-Canvas/stargazers">
    <img src="https://img.shields.io/github/stars/Antim21/RealTime-Collaborative-Canvas?style=for-the-badge&color=a8dadc" alt="Stars" />
  </a>
  <a href="https://github.com/Antim21/RealTime-Collaborative-Canvas/network/members">
    <img src="https://img.shields.io/github/forks/Antim21/RealTime-Collaborative-Canvas?style=for-the-badge&color=f4efe6" alt="Forks" />
  </a>
  <a href="https://github.com/Antim21/RealTime-Collaborative-Canvas/issues">
    <img src="https://img.shields.io/github/issues/Antim21/RealTime-Collaborative-Canvas?style=for-the-badge&color=ffd166" alt="Issues" />
  </a>
  <img src="https://img.shields.io/badge/React-19-61dafb?style=for-the-badge&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Yjs-CRDT-4da89b?style=for-the-badge" alt="Yjs" />
  <img src="https://img.shields.io/badge/Vite-8-646cff?style=for-the-badge&logo=vite" alt="Vite" />
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-tools--shapes">Tools</a> •
  <a href="#-keyboard-shortcuts">Shortcuts</a> •
  <a href="#-deploy">Deploy</a>
</p>

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔄 **Real-Time Sync** | All users see changes instantly via WebSocket + Yjs CRDT |
| 🧠 **CRDT Convergence** | Conflict-free merges — no last-write-wins data loss |
| 🖱️ **Live Cursors** | See every collaborator's cursor in real time with name labels |
| 📴 **Offline Mode** | Draw offline; changes auto-sync when back online via IndexedDB |
| 🏠 **Room System** | Create or join named rooms via URL hash (`#my-room`) |
| 🔁 **Undo / Redo** | Per-user undo/redo history tracked by Yjs UndoManager |
| 🔍 **Zoom & Pan** | Scroll-wheel zoom, space-to-pan, middle-click pan |
| 🎨 **Color Palette** | 15 curated pastel + classic colors |
| 🌙 **Dark Mode** | Toggle between light cream and dark themes |
| 📋 **Share Link** | One-click copy of the room URL for instant sharing |
| 💬 **Smart Drag** | Drag any shape or text while any drawing tool is active |
| ✏️ **Text Editing** | Click to place text, double-click to edit, drag to reposition |

---

## 🛠️ Tech Stack

### Frontend
| Technology | Role |
|---|---|
| **React 19** | UI components and state management |
| **Vite 8** | Lightning-fast dev server and build tool |
| **HTML5 Canvas** | Custom 2D rendering engine (no external canvas lib) |
| **Lucide React** | Icon library for all toolbar icons |
| **Vanilla CSS** | Custom design system with CSS variables |

### Real-Time Collaboration
| Technology | Role |
|---|---|
| **Yjs** | CRDT document model — the source of truth |
| **y-websocket** | WebSocket sync provider for Yjs |
| **y-indexeddb** | Local persistence for offline-first support |
| **WebSocket (ws)** | Node.js server for relaying Yjs updates |

### DevOps & Deployment
| Technology | Role |
|---|---|
| **Netlify** | Frontend static hosting with SPA redirect rules |
| **Node.js** | Lightweight WebSocket sync server |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CollabCanvas App                          │
│                                                                  │
│  ┌──────────┐    ┌─────────────┐    ┌───────────────────────┐   │
│  │  Lobby   │───▶│   Canvas    │◀──▶│   Properties Panel    │   │
│  │  Screen  │    │  (HTML5)    │    │  (Color, Stroke, Fill) │   │
│  └──────────┘    └──────┬──────┘    └───────────────────────┘   │
│                         │                                        │
│                  ┌──────▼──────┐                                 │
│                  │  Yjs Y.Doc  │  ← single source of truth       │
│                  └──┬──────┬───┘                                 │
│                     │      │                                     │
│          ┌──────────▼──┐ ┌─▼──────────────┐                     │
│          │ y-indexeddb │ │ y-websocket     │                     │
│          │ (offline)   │ │ provider        │                     │
│          └─────────────┘ └────────┬────────┘                     │
│                                   │                              │
└───────────────────────────────────┼──────────────────────────────┘
                                    │ WebSocket
                        ┌───────────▼────────────┐
                        │  Node.js WebSocket      │
                        │  Sync Server (port 1234)│
                        │  y-websocket utils.cjs  │
                        └────────────────────────┘
```

### Data Flow
1. User draws on the **HTML5 Canvas** → action updates the **Yjs Y.Map** (`sharedElements`)
2. Yjs **encodes the delta** as a compact binary update
3. **y-websocket** broadcasts the update to all connected clients via the Node.js server
4. **y-indexeddb** simultaneously persists the update to IndexedDB for offline resilience
5. All other clients receive the update → Yjs **merges it (CRDT)** → React re-renders the canvas
6. **Awareness protocol** carries cursor positions and user metadata separately (ephemeral, not persisted)

---

## 📁 Project Structure

```
RealTime-Collaborative-Canvas/
├── public/
│   └── banner.png              # Project banner image
├── src/
│   ├── App.jsx                 # Main application component
│   │                           #   - Lobby screen (room entry)
│   │                           #   - Canvas interactions (draw, drag, resize)
│   │                           #   - All toolbars and panels
│   ├── canvas.js               # Pure drawing engine
│   │                           #   - drawElement() for all shape types
│   │                           #   - hitTestElement() for click detection
│   │                           #   - getResizeHandles() and bounding boxes
│   ├── crdt.js                 # Yjs CRDT initialization
│   │                           #   - Room name from URL hash
│   │                           #   - WebSocket + IndexedDB providers
│   │                           #   - User identity, awareness, undo manager
│   ├── index.css               # Design system (CSS variables, panels, animations)
│   └── main.jsx                # React entry point
├── server.js                   # Node.js WebSocket sync server
├── netlify.toml                # Netlify deploy config (SPA redirects)
├── vite.config.js              # Vite configuration
└── package.json
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** ≥ 18
- **npm** ≥ 9

### 1. Clone the repository

```bash
git clone https://github.com/Antim21/RealTime-Collaborative-Canvas.git
cd RealTime-Collaborative-Canvas
```

### 2. Install dependencies

```bash
npm install
```

### 3. Run the development servers

You need **two terminals** — one for the WebSocket sync server, one for the Vite frontend:

**Terminal 1 — WebSocket Server:**
```bash
npm run server
# Starts on ws://localhost:1234
```

**Terminal 2 — Frontend Dev Server:**
```bash
npm run dev
# Opens at http://localhost:5173
```

### 4. Open and collaborate!

1. Open `http://localhost:5173` in your browser
2. Enter a **nickname** and a **room name** (or use the auto-generated one)
3. Click **Enter Whiteboard**
4. Open the **same URL** in another tab or browser window — both users will see each other's cursors and drawing in real time!

> **Tip:** Share the URL (with the `#room-name` hash) with a friend and collaborate across different machines!

---

## 🎨 Tools & Shapes

### Basic Tools
| Tool | Shortcut | Description |
|---|---|---|
| 🖱️ Select | `V` or `1` | Click to select, drag to move, handles to resize |
| ⬜ Rectangle | `R` or `2` | Draw rectangles |
| ⭕ Ellipse | `O` or `3` | Draw circles and ellipses |
| ➖ Line | `L` or `4` | Draw straight lines |
| ➡️ Arrow | `A` or `5` | Draw lines with arrowheads |
| ✏️ Pencil | `P` or `6` | Freehand drawing |
| 🔤 Text | `T` or `7` | Click to place text, double-click to edit |
| 🧹 Eraser | `E` or `8` | Click/drag to erase elements |

### Extended Shapes
| Shape | Description |
|---|---|
| △ Triangle | Equilateral triangle |
| ◇ Diamond | Rotated square / rhombus |
| ★ Star | 5-pointed star |
| ⬡ Hexagon | Regular hexagon |
| ⬠ Pentagon | Regular pentagon |
| ▭ Rounded Rect | Rectangle with rounded corners |

### Smart Drag
With **any drawing tool** active, if you **click and drag an existing shape**, it moves instead of drawing a new one. The cursor changes to `move` ↕ to indicate this.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Space + Drag` | Pan the canvas |
| `Scroll Wheel` | Zoom in / out |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z` | Redo |
| `Delete` / `Backspace` | Delete selected element |
| `Enter` | Confirm text (while editing) |
| `Escape` | Cancel text edit |
| `V` / `1` | Select tool |
| `R` / `2` | Rectangle |
| `O` / `3` | Ellipse |
| `L` / `4` | Line |
| `A` / `5` | Arrow |
| `P` / `6` | Pencil |
| `T` / `7` | Text |
| `E` / `8` | Eraser |

---

## 🌐 Offline Support

CollabCanvas is **offline-first**:

- Every canvas change is immediately written to **IndexedDB** via `y-indexeddb`
- If the WebSocket connection drops, you can continue drawing locally
- When the connection is restored, Yjs automatically **merges** all offline edits with the server state — no conflicts, no data loss
- The connection status indicator in the top-right corner shows: 🟢 Connected / 🔴 Disconnected

---

## 🚢 Deploy to Netlify

### Frontend (Static Site)

The frontend is a standard Vite React SPA deployable on any static host.

```bash
npm run build
# Output is in the /dist folder
```

Or connect your GitHub repo to Netlify — the `netlify.toml` is pre-configured:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

### WebSocket Server

The `server.js` WebSocket server needs a persistent Node.js environment. Recommended hosts:
- **Railway** — `railway up`
- **Render** — Deploy as a Web Service
- **Fly.io** — `fly deploy`
- **Heroku** — classic Node.js buildpack

Set the `VITE_WS_SERVER_URL` environment variable in Netlify to point to your deployed server:

```
VITE_WS_SERVER_URL=wss://your-server.railway.app
```

> **Note:** Without a deployed WebSocket server, the frontend falls back to `wss://demos.yjs.dev` — a public Yjs demo server — so basic real-time sync still works on Netlify!

---

## 🔧 Environment Variables

| Variable | Default | Description |
|---|---|---|
| `VITE_WS_SERVER_URL` | `ws://localhost:1234` (dev) / `wss://demos.yjs.dev` (prod) | WebSocket sync server URL |

---

## 🧪 How CRDTs Work Here

Yjs implements **Conflict-Free Replicated Data Types (CRDTs)**. This means:

- Every client can edit independently, even offline
- When two users modify the same document simultaneously, Yjs **mathematically guarantees convergence** — both clients end up with the same state
- Unlike operational transforms (used by Google Docs), CRDTs don't require a central server for conflict resolution

In this project:
- `Y.Map` (`sharedElements`) stores all canvas elements keyed by unique ID
- `Y.UndoManager` tracks each user's own undo/redo history
- `WebsocketProvider` + `IndexeddbPersistence` act as dual sync channels

---

## 📸 Screenshots

> Open the app at `http://localhost:5173` after running locally to see it in action!

| | |
|---|---|
| **Lobby Screen** — Enter nickname & room | **Canvas** — Draw with multiple users |

---

## 🤝 Contributing

Contributions, issues, and feature requests are welcome!

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'feat: add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---

## 📄 License

This project is open source and available under the [MIT License](LICENSE).

---

<p align="center">
  Made with ❤️ and lots of ☕ &nbsp;|&nbsp; Built with React + Yjs + HTML5 Canvas
</p>

<p align="center">
  <a href="https://github.com/Antim21/RealTime-Collaborative-Canvas">⭐ Star this repo if you found it helpful!</a>
</p>
