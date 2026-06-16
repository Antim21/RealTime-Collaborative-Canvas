/* eslint-disable react-hooks/purity */
import { useState, useEffect, useRef, useCallback } from 'react';
import { 
  MousePointer, 
  Square, 
  Circle, 
  Minus, 
  ArrowRight, 
  Pencil, 
  Type, 
  Eraser, 
  Trash2, 
  Undo2, 
  Redo2, 
  ZoomIn, 
  ZoomOut, 
  Sun, 
  Moon, 
  Users, 
  Share2, 
  Wifi, 
  WifiOff, 
  HelpCircle, 
  Check, 
  X,
  Triangle,
  Diamond,
  Star,
  Hexagon,
  Pentagon,
  RectangleHorizontal,
  Zap
} from 'lucide-react';
import { 
  sharedElements, 
  awareness, 
  websocketProvider, 
  undoManager, 
  roomName, 
  username, 
  userColor 
} from './crdt';
import { 
  drawElement, 
  drawGrid, 
  drawSelectionOutline, 
  drawLaserTrail,
  hitTestElement, 
  getResizeHandles, 
  getElementBounds 
} from './canvas';

// A selection of beautiful light pastel colors for drawing shapes
const PASTEL_PALETTE = [
  { hex: '#2c3e3b', label: 'Charcoal' },
  { hex: '#ff7b7b', label: 'Pastel Red' },
  { hex: '#ffab76', label: 'Pastel Orange' },
  { hex: '#ffd166', label: 'Pastel Yellow' },
  { hex: '#83c5be', label: 'Pastel Sage' },
  { hex: '#4da89b', label: 'Pastel Teal' },
  { hex: '#a8dadc', label: 'Pastel Ice' },
  { hex: '#457b9d', label: 'Steel Blue' },
  { hex: '#b5c6e0', label: 'Periwinkle' },
  { hex: '#d8b4f8', label: 'Pastel Purple' },
  { hex: '#fbc3f3', label: 'Pastel Orchid' },
  { hex: '#ffc6ff', label: 'Pastel Pink' },
  { hex: '#e07a5f', label: 'Terracotta' },
  { hex: '#f4f1de', label: 'Cream' },
  { hex: '#ffffff', label: 'White' }
];

function App() {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  
  // Interactive drawing states
  const [activeTool, setActiveTool] = useState('select');
  const [selectedColor, setSelectedColor] = useState('#2c3e3b'); // default dark pastel
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [borderStyle, setBorderStyle] = useState('solid'); // solid | dashed
  const [filled, setFilled] = useState(false);
  
  // Canvas coordinate system (Panning and Zooming)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [spacePressed, setSpacePressed] = useState(false);
  
  // Synchronization lists
  const [elements, setElements] = useState({});
  const [selectedElementIds, setSelectedElementIds] = useState([]);
  const [connectedUsers, setConnectedUsers] = useState([]);
  const [activeUserCount, setActiveUserCount] = useState(1);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  
  // UI control states
  const [darkTheme, setDarkTheme] = useState(() => {
    const savedTheme = localStorage.getItem('collab_dark_theme') === 'true';
    if (savedTheme) {
      document.documentElement.classList.add('dark-theme');
    }
    return savedTheme;
  });
  const [showUserList, setShowUserList] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Text Editor State
  const [editingText, setEditingText] = useState(null); // { id, x, y, value, screenX, screenY }
  const textareaRef = useRef(null);

  // Hover element tracking (for smart drag cursor)
  const [hoverHit, setHoverHit] = useState(false);

  // Laser pointer: own trail, remote trails, RAF handle
  const laserTrailRef = useRef([]); // [{x, y, t}]
  const remoteLasersRef = useRef({}); // { clientID: { trail: [...], color: '#hex' } }
  const laserRafRef = useRef(null);
  // Always hold latest renderCanvas fn so the RAF loop can call it
  const renderCanvasFnRef = useRef(null);

  // Lobby States
  const [hasJoined, setHasJoined] = useState(() => {
    return sessionStorage.getItem('collab_has_joined') === 'true';
  });
  const [lobbyName, setLobbyName] = useState(username);
  const [lobbyRoom, setLobbyRoom] = useState(roomName);

  const handleJoinLobby = () => {
    if (lobbyName.trim() === '') {
      alert('Please enter a nickname.');
      return;
    }
    
    // Set nickname
    localStorage.setItem('collab_username', lobbyName);
    awareness.setLocalStateField('user', {
      name: lobbyName,
      color: userColor,
      cursor: null
    });
    
    // Join room
    const cleanRoom = lobbyRoom.trim().replace(/\s+/g, '-');
    sessionStorage.setItem('collab_has_joined', 'true');
    
    if (cleanRoom !== roomName) {
      window.location.hash = cleanRoom; // Hash change will reload the page
    } else {
      setHasJoined(true);
    }
  };

  // Mouse Interaction States (Internal Refs to prevent re-renders on quick mouse movements)
  const interactionRef = useRef({
    dragging: null, // 'pan' | 'move' | 'resize' | 'drawing' | 'erasing'
    dragStartMouse: { x: 0, y: 0 },
    dragStartPan: { x: 0, y: 0 },
    dragStartOffset: { x: 0, y: 0 },
    drawingId: null,
    resizeHandle: null,
    resizeInitialBounds: null,
    selectedId: null
  });

  // Track key events for Spacebar pan and shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.code === 'Space') {
        setSpacePressed(true);
        e.preventDefault();
      }

      // Delete elements
      if (e.key === 'Delete' || e.key === 'Backspace') {
        selectedElementIds.forEach(id => {
          sharedElements.delete(id);
        });
        setSelectedElementIds([]);
      }

      // Undo / Redo
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        if (e.shiftKey) {
          undoManager.redo();
        } else {
          undoManager.undo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
        undoManager.redo();
      }

      // Toolbar Hotkeys
      if (e.key === '1' || e.key === 'v') setActiveTool('select');
      if (e.key === '2' || e.key === 'r') setActiveTool('rectangle');
      if (e.key === '3' || e.key === 'o') setActiveTool('ellipse');
      if (e.key === '4' || e.key === 'l') setActiveTool('line');
      if (e.key === '5' || e.key === 'a') setActiveTool('arrow');
      if (e.key === '6' || e.key === 'p') setActiveTool('pencil');
      if (e.key === '7' || e.key === 't') setActiveTool('text');
      if (e.key === '8' || e.key === 'e') setActiveTool('eraser');
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [selectedElementIds]);

  // Set dark mode helper
  const toggleTheme = () => {
    const nextTheme = !darkTheme;
    setDarkTheme(nextTheme);
    localStorage.setItem('collab_dark_theme', String(nextTheme));
    if (nextTheme) {
      document.documentElement.classList.add('dark-theme');
    } else {
      document.documentElement.classList.remove('dark-theme');
    }
  };

  // Sync WebSocket connection status
  useEffect(() => {
    const handleStatus = () => {
      setConnectionStatus(websocketProvider.wsconnected ? 'connected' : 'disconnected');
    };
    
    websocketProvider.on('status', handleStatus);
    handleStatus();
    
    return () => {
      websocketProvider.off('status', handleStatus);
    };
  }, []);

  // Synchronize Yjs Map changes into React State
  useEffect(() => {
    const handleMapChange = () => {
      const newElements = {};
      sharedElements.forEach((value, key) => {
        newElements[key] = value;
      });
      setElements(newElements);
    };

    handleMapChange(); // Initial load
    sharedElements.observe(handleMapChange);
    
    return () => {
      sharedElements.unobserve(handleMapChange);
    };
  }, []);

  // Synchronize Awareness cursors into React State
  useEffect(() => {
    const handleAwarenessChange = () => {
      const states = awareness.getStates();
      const users = [];
      const remoteLasers = {};
      states.forEach((state, clientID) => {
        if (clientID !== awareness.clientID && state.user) {
          users.push({
            clientID,
            name: state.user.name,
            color: state.user.color,
            cursor: state.user.cursor
          });
          // Capture remote laser trails (ephemeral, stored in ref not state)
          if (state.laser && state.laser.trail && state.laser.trail.length > 0) {
            remoteLasers[clientID] = {
              trail: state.laser.trail,
              color: state.user.color || '#ff3333'
            };
          }
        }
      });
      setConnectedUsers(users);
      setActiveUserCount(states.size);
      remoteLasersRef.current = remoteLasers;
    };

    handleAwarenessChange();
    awareness.on('change', handleAwarenessChange);
    
    return () => {
      awareness.off('change', handleAwarenessChange);
    };
  }, []);

  // Force redraw whenever element states, viewport coordinate offsets, or selections change
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear and draw grid background
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Grid rendering (behind shapes)
    drawGrid(ctx, canvas.width, canvas.height, pan, zoom, darkTheme);

    // Apply Workspace viewport offsets (Panning and Zooming)
    ctx.save();
    ctx.translate(pan.x, pan.y);
    ctx.scale(zoom, zoom);

    // Render drawings
    Object.values(elements).forEach(element => {
      // Hide element if it's currently being inline text edited
      if (editingText && editingText.id === element.id) return;
      drawElement(ctx, element);
    });

    // Render selection outlines & handles for selected elements
    selectedElementIds.forEach(id => {
      const element = elements[id];
      if (element) {
        drawSelectionOutline(ctx, element, zoom);
      }
    });

    // ── Laser trails ──────────────────────────────────────────
    // Own trail
    if (laserTrailRef.current.length > 0) {
      drawLaserTrail(ctx, laserTrailRef.current, '#ff3333');
    }
    // Remote users' trails
    Object.values(remoteLasersRef.current).forEach(({ trail, color }) => {
      if (trail && trail.length > 0) {
        drawLaserTrail(ctx, trail, color);
      }
    });
    // ─────────────────────────────────────────────────────────

    ctx.restore();
  }, [elements, pan, zoom, selectedElementIds, darkTheme, editingText]);

  // Keep renderCanvasFnRef always pointing at the latest renderCanvas
  useEffect(() => {
    renderCanvasFnRef.current = renderCanvas;
  });

  // Handle Resize of canvas viewport element
  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        const canvas = canvasRef.current;
        if (canvas) {
          // Compensate for Retina displays (High DPI)
          const dpr = window.devicePixelRatio || 1;
          canvas.width = width * dpr;
          canvas.height = height * dpr;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.scale(dpr, dpr);
          }
          renderCanvas();
        }
      }
    });

    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }
    return () => resizeObserver.disconnect();
  }, [renderCanvas]);

  // Trigger redraw on state dependency changes
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Laser RAF loop: runs while laser tool is active (or while trail is still fading)
  useEffect(() => {
    if (activeTool !== 'laser') return;

    const FADE_MS = 2000;
    let rafId = null;

    const animate = () => {
      const now = Date.now();
      // Prune expired points from own trail
      laserTrailRef.current = laserTrailRef.current.filter(p => now - p.t < FADE_MS);
      // Re-render via latest renderCanvas
      renderCanvasFnRef.current?.();
      // Keep looping while there are still points or tool is still active
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    laserRafRef.current = rafId;

    return () => {
      cancelAnimationFrame(rafId);
      laserRafRef.current = null;
      // Clear awareness laser state when leaving tool
      awareness.setLocalStateField('laser', null);
    };
  }, [activeTool]);

  // Convert screen coordinates to canvas-space coordinates
  const getCanvasCoords = (clientX, clientY) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = (clientX - rect.left - pan.x) / zoom;
    const y = (clientY - rect.top - pan.y) / zoom;
    return { x, y };
  };

  // Convert canvas-space coordinates back to screen coordinates
  const getScreenCoords = (cx, cy) => {
    // The canvas is absolute positioned at top:0, left:0, covering the viewport.
    // So its screen left and top offsets are 0. Removing rect.left/top reference
    // prevents "Cannot access refs during render" eslint error.
    const sx = cx * zoom + pan.x;
    const sy = cy * zoom + pan.y;
    return { x: sx, y: sy };
  };

  // Double-click handler: open text editor for text elements in any tool mode
  const handleDoubleClick = (e) => {
    if (e.target && e.target.tagName === 'TEXTAREA') return;
    const canvasPoint = getCanvasCoords(e.clientX, e.clientY);
    const allElements = Object.values(elements).reverse();
    const hitText = allElements.find(el => el.type === 'text' && hitTestElement(canvasPoint.x, canvasPoint.y, el));
    if (hitText) {
      const screenPos = getScreenCoords(hitText.x, hitText.y);
      setEditingText({
        id: hitText.id,
        x: hitText.x,
        y: hitText.y,
        value: hitText.text,
        screenX: screenPos.x,
        screenY: screenPos.y
      });
    }
  };

  // Mouse/Touch Handlers for Interactive Drawing/Panning/Resizing/Moving
  const handleMouseDown = (e) => {
    // Don't interfere if clicking inside the textarea
    if (e.target && (e.target.tagName === 'TEXTAREA')) return;
    if (editingText) {
      finishTextEditing();
      return;
    }

    const { clientX, clientY, button } = e;
    const canvasPoint = getCanvasCoords(clientX, clientY);
    const interaction = interactionRef.current;

    // 1. Pan Action: space key holds or middle click drags
    if (spacePressed || button === 1) {
      interaction.dragging = 'pan';
      interaction.dragStartMouse = { x: clientX, y: clientY };
      interaction.dragStartPan = { ...pan };
      return;
    }

    // Left click interactions
    if (button === 0) {
      const allElementsList = Object.values(elements).reverse();

      // 2. Select Tool: Select shapes, drag elements, drag resize handles
      if (activeTool === 'select') {
        // A. Handle Resizing check if a shape is already selected
        if (selectedElementIds.length === 1) {
          const selectedId = selectedElementIds[0];
          const element = elements[selectedId];
          if (element && element.type !== 'pencil') {
            const handles = getResizeHandles(element);
            const handleSize = 8 / zoom;
            const clickedHandle = handles.find(h => {
              return Math.abs(canvasPoint.x - h.x) <= handleSize && Math.abs(canvasPoint.y - h.y) <= handleSize;
            });
            if (clickedHandle) {
              interaction.dragging = 'resize';
              interaction.selectedId = selectedId;
              interaction.resizeHandle = clickedHandle.name;
              interaction.resizeInitialBounds = getElementBounds(element);
              return;
            }
          }
        }

        // B. Drag Shape check
        const hit = allElementsList.find(el => hitTestElement(canvasPoint.x, canvasPoint.y, el));
        if (hit) {
          if (!selectedElementIds.includes(hit.id)) setSelectedElementIds([hit.id]);
          interaction.dragging = 'move';
          interaction.selectedId = hit.id;
          interaction.dragStartOffset = { x: canvasPoint.x - hit.x, y: canvasPoint.y - hit.y };
          return;
        }

        // C. Click on blank canvas clears selection
        setSelectedElementIds([]);
        interaction.dragging = null;
      }
      
      // 3. Eraser Tool
      else if (activeTool === 'eraser') {
        const hit = allElementsList.find(el => hitTestElement(canvasPoint.x, canvasPoint.y, el));
        if (hit) sharedElements.delete(hit.id);
        interaction.dragging = 'erasing';
      }

      // 4. Text Tool
      else if (activeTool === 'text') {
        const hitText = allElementsList.find(el => el.type === 'text' && hitTestElement(canvasPoint.x, canvasPoint.y, el));
        if (hitText) {
          const screenPos = getScreenCoords(hitText.x, hitText.y);
          setEditingText({ id: hitText.id, x: hitText.x, y: hitText.y, value: hitText.text, screenX: screenPos.x, screenY: screenPos.y });
        } else {
          const textId = 'txt_' + Math.random().toString(36).substring(2, 9);
          setEditingText({ id: textId, x: canvasPoint.x, y: canvasPoint.y, value: '', screenX: clientX, screenY: clientY });
        }
      }

      // 5. Pencil Tool — always draw
      else if (activeTool === 'pencil') {
        const newId = 'shape_' + Math.random().toString(36).substring(2, 9);
        const newElement = { id: newId, type: 'pencil', x: canvasPoint.x, y: canvasPoint.y, width: 0, height: 0, color: selectedColor, strokeWidth, borderStyle, filled, points: [{ x: canvasPoint.x, y: canvasPoint.y }], text: '', createdBy: username, updatedAt: Date.now() };
        sharedElements.set(newId, newElement);
        interaction.dragging = 'drawing';
        interaction.drawingId = newId;
      }

      // 6. Shape drawing tools — but support smart drag: if pointer lands on a shape, move it instead
      else {
        const hit = allElementsList.find(el => hitTestElement(canvasPoint.x, canvasPoint.y, el));
        if (hit) {
          // Smart drag: grab and move any shape without switching to select
          if (!selectedElementIds.includes(hit.id)) setSelectedElementIds([hit.id]);
          interaction.dragging = 'move';
          interaction.selectedId = hit.id;
          interaction.dragStartOffset = { x: canvasPoint.x - hit.x, y: canvasPoint.y - hit.y };
        } else {
          // Draw new shape
          const newId = 'shape_' + Math.random().toString(36).substring(2, 9);
          const newElement = { id: newId, type: activeTool, x: canvasPoint.x, y: canvasPoint.y, width: 0, height: 0, color: selectedColor, strokeWidth, borderStyle, filled, points: null, text: '', createdBy: username, updatedAt: Date.now() };
          sharedElements.set(newId, newElement);
          interaction.dragging = 'drawing';
          interaction.drawingId = newId;
        }
      }
    }
  };

  const handleMouseMove = (e) => {
    const { clientX, clientY } = e;
    const canvasPoint = getCanvasCoords(clientX, clientY);
    const interaction = interactionRef.current;

    // Send cursor awareness state to other clients
    awareness.setLocalStateField('user', {
      name: username,
      color: userColor,
      cursor: { x: canvasPoint.x, y: canvasPoint.y }
    });

    // ── Laser pointer: add point to trail on every move ────────
    if (activeTool === 'laser') {
      const now = Date.now();
      laserTrailRef.current.push({ x: canvasPoint.x, y: canvasPoint.y, t: now });
      // Cap trail length to prevent memory creep
      if (laserTrailRef.current.length > 200) {
        laserTrailRef.current = laserTrailRef.current.slice(-200);
      }
      // Share last 40 points via awareness (collaborative laser)
      awareness.setLocalStateField('laser', {
        trail: laserTrailRef.current.slice(-40)
      });
      return; // laser doesn't drag or interact with shapes
    }
    // ──────────────────────────────────────────────────────────

    // Update hover hit for smart drag cursor feedback
    if (!interaction.dragging) {
      const allEl = Object.values(elements).reverse();
      const anyHit = allEl.some(el => hitTestElement(canvasPoint.x, canvasPoint.y, el));
      setHoverHit(anyHit);
    }

    if (!interaction.dragging) return;

    if (interaction.dragging === 'pan') {
      const dx = clientX - interaction.dragStartMouse.x;
      const dy = clientY - interaction.dragStartMouse.y;
      setPan({
        x: interaction.dragStartPan.x + dx,
        y: interaction.dragStartPan.y + dy
      });
    }

    else if (interaction.dragging === 'move') {
      const selectedId = interaction.selectedId;
      const el = elements[selectedId];
      if (el) {
        // Maintain offset relative to click point
        let newX = canvasPoint.x - interaction.dragStartOffset.x;
        let newY = canvasPoint.y - interaction.dragStartOffset.y;

        // If pencil shape, shift all points
        if (el.type === 'pencil') {
          const dx = newX - el.x;
          const dy = newY - el.y;
          const updatedPoints = el.points.map(p => ({ x: p.x + dx, y: p.y + dy }));
          sharedElements.set(selectedId, {
            ...el,
            x: newX,
            y: newY,
            points: updatedPoints,
            updatedAt: Date.now()
          });
        } else {
          sharedElements.set(selectedId, {
            ...el,
            x: newX,
            y: newY,
            updatedAt: Date.now()
          });
        }
      }
    }

    else if (interaction.dragging === 'resize') {
      const selectedId = interaction.selectedId;
      const el = elements[selectedId];
      if (el) {
        const handle = interaction.resizeHandle;
        const initial = interaction.resizeInitialBounds;

        let nx = el.x;
        let ny = el.y;
        let nw = el.width;
        let nh = el.height;

        // Bounding calculation variables
        const initialMaxX = initial.x + initial.width;
        const initialMaxY = initial.y + initial.height;

        switch (handle) {
          case 'tl':
            nx = canvasPoint.x;
            ny = canvasPoint.y;
            nw = initialMaxX - canvasPoint.x;
            nh = initialMaxY - canvasPoint.y;
            break;
          case 'tm':
            ny = canvasPoint.y;
            nh = initialMaxY - canvasPoint.y;
            break;
          case 'tr':
            ny = canvasPoint.y;
            nw = canvasPoint.x - initial.x;
            nh = initialMaxY - canvasPoint.y;
            break;
          case 'ml':
            nx = canvasPoint.x;
            nw = initialMaxX - canvasPoint.x;
            break;
          case 'mr':
            nw = canvasPoint.x - initial.x;
            break;
          case 'bl':
            nx = canvasPoint.x;
            nw = initialMaxX - canvasPoint.x;
            nh = canvasPoint.y - initial.y;
            break;
          case 'bm':
            nh = canvasPoint.y - initial.y;
            break;
          case 'br':
            nw = canvasPoint.x - initial.x;
            nh = canvasPoint.y - initial.y;
            break;
        }

        sharedElements.set(selectedId, {
          ...el,
          x: nx,
          y: ny,
          width: nw,
          height: nh,
          updatedAt: Date.now()
        });
      }
    }

    else if (interaction.dragging === 'drawing') {
      const drawingId = interaction.drawingId;
      const el = elements[drawingId];
      if (el) {
        if (el.type === 'pencil') {
          const updatedPoints = [...el.points, { x: canvasPoint.x, y: canvasPoint.y }];
          sharedElements.set(drawingId, {
            ...el,
            points: updatedPoints,
            updatedAt: Date.now()
          });
        } else {
          sharedElements.set(drawingId, {
            ...el,
            width: canvasPoint.x - el.x,
            height: canvasPoint.y - el.y,
            updatedAt: Date.now()
          });
        }
      }
    }

    else if (interaction.dragging === 'erasing') {
      const allElements = Object.values(elements).reverse();
      const hit = allElements.find(el => hitTestElement(canvasPoint.x, canvasPoint.y, el));
      if (hit) {
        sharedElements.delete(hit.id);
      }
    }
  };

  const handleMouseUp = () => {
    const interaction = interactionRef.current;
    
    if (interaction.dragging === 'drawing') {
      const drawingId = interaction.drawingId;
      const el = elements[drawingId];
      
      if (el) {
        // If pencil stroke is a simple click or tiny shape, clean it up
        if (el.type === 'pencil' && el.points.length < 3) {
          sharedElements.delete(drawingId);
        } else if (el.type !== 'pencil' && Math.abs(el.width) < 3 && Math.abs(el.height) < 3) {
          sharedElements.delete(drawingId);
        } else {
          // Normalize coordinates of rectangles & circles to always be positive dimensions
          if (el.type !== 'pencil' && el.type !== 'line' && el.type !== 'arrow') {
            const normalizedX = Math.min(el.x, el.x + el.width);
            const normalizedY = Math.min(el.y, el.y + el.height);
            const normalizedW = Math.abs(el.width);
            const normalizedH = Math.abs(el.height);
            sharedElements.set(drawingId, {
              ...el,
              x: normalizedX,
              y: normalizedY,
              width: normalizedW,
              height: normalizedH
            });
          }
          // Automatically select newly drawn element
          setSelectedElementIds([drawingId]);
        }
      }
      
      // Auto-switch to Select tool to let user manipulate their newly drawn shape
      if (activeTool !== 'pencil') {
        setActiveTool('select');
      }
    }
    
    interaction.dragging = null;
    interaction.drawingId = null;
    interaction.resizeHandle = null;
    interaction.resizeInitialBounds = null;
    interaction.selectedId = null;
  };

  // Zoom actions
  const handleZoomIn = () => setZoom(z => Math.min(z * 1.2, 10));
  const handleZoomOut = () => setZoom(z => Math.max(z / 1.2, 0.1));
  const handleZoomReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Mouse wheel scroll to pan / pinch-zoom
  const handleWheel = useCallback((e) => {
    e.preventDefault();
    const zoomFactor = 1.08;
    let nextZoom;

    if (e.deltaY < 0) {
      nextZoom = Math.min(zoom * zoomFactor, 10);
    } else {
      nextZoom = Math.max(zoom / zoomFactor, 0.1);
    }

    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const canvasMouseX = (mouseX - pan.x) / zoom;
    const canvasMouseY = (mouseY - pan.y) / zoom;

    setZoom(nextZoom);
    setPan({
      x: mouseX - canvasMouseX * nextZoom,
      y: mouseY - canvasMouseY * nextZoom
    });
  }, [zoom, pan]);

  // Setup listener for zooming wheel events (passive listener issue bypass)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.addEventListener('wheel', handleWheel, { passive: false });
    }
    return () => {
      if (canvas) {
        canvas.removeEventListener('wheel', handleWheel);
      }
    };
  }, [handleWheel]);

  // Text Editors Save and Cancel logic
  const handleTextareaChange = (e) => {
    setEditingText(prev => ({ ...prev, value: e.target.value }));
  };

  const handleTextKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      finishTextEditing();
    }
    if (e.key === 'Escape') {
      cancelTextEditing();
    }
  };

  const finishTextEditing = () => {
    if (!editingText) return;
    const { id, x, y, value } = editingText;
    
    if (value.trim() === '') {
      // Delete existing text element if text emptied out
      if (elements[id]) {
        sharedElements.delete(id);
      }
    } else {
      const bounds = getTextBounds(value);
      sharedElements.set(id, {
        id,
        type: 'text',
        x,
        y,
        width: bounds.width,
        height: bounds.height,
        color: selectedColor,
        strokeWidth: 2,
        borderStyle: 'solid',
        filled: false,
        text: value,
        createdBy: username,
        updatedAt: Date.now()
      });
      setSelectedElementIds([id]);
    }
    setEditingText(null);
    setActiveTool('select');
  };

  const cancelTextEditing = () => {
    setEditingText(null);
    setActiveTool('select');
  };

  // Rough estimation of text bounds on canvas
  const getTextBounds = (text) => {
    const canvas = canvasRef.current;
    if (!canvas) return { width: 100, height: 30 };
    const ctx = canvas.getContext('2d');
    ctx.font = '24px "Patrick Hand", cursive';
    const lines = text.split('\n');
    let maxWidth = 0;
    lines.forEach(line => {
      const metrics = ctx.measureText(line);
      if (metrics.width > maxWidth) {
        maxWidth = metrics.width;
      }
    });
    return {
      width: maxWidth || 50,
      height: lines.length * 30
    };
  };

  // Focus Text Area automatically
  useEffect(() => {
    if (editingText && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [editingText]);

  // Clear Canvas action
  const handleClearCanvas = () => {
    if (window.confirm('Are you sure you want to clear the canvas for everyone?')) {
      sharedElements.clear();
      setSelectedElementIds([]);
    }
  };

  // Copy Room Link to clipboard
  const handleCopyLink = () => {
    const link = window.location.href;
    navigator.clipboard.writeText(link).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  // Set properties on already selected shape
  const updateSelectedProperty = (key, value) => {
    selectedElementIds.forEach(id => {
      const el = elements[id];
      if (el) {
        sharedElements.set(id, {
          ...el,
          [key]: value,
          updatedAt: Date.now()
        });
      }
    });
    
    // Also update UI picker default so next drawings inherit this value
    if (key === 'color') setSelectedColor(value);
    if (key === 'strokeWidth') setStrokeWidth(value);
    if (key === 'borderStyle') setBorderStyle(value);
    if (key === 'filled') setFilled(value);
  };

  // Undo / Redo helpers
  const triggerUndo = () => undoManager.undo();
  const triggerRedo = () => undoManager.redo();

  // Get active configurations of currently selected element if any
  const firstSelectedElement = selectedElementIds.length > 0 ? elements[selectedElementIds[0]] : null;
  const currentShapeColor = firstSelectedElement ? firstSelectedElement.color : selectedColor;
  const currentStrokeWidth = firstSelectedElement ? firstSelectedElement.strokeWidth : strokeWidth;
  const currentBorderStyle = firstSelectedElement ? firstSelectedElement.borderStyle : borderStyle;
  const currentFilledState = firstSelectedElement ? firstSelectedElement.filled : filled;

  if (!hasJoined) {
    return (
      <div className="lobby-container">
        <div className="lobby-card">
          <h1 className="lobby-logo">CollabCanvas 🎨</h1>
          <p className="lobby-subtitle">Real-time collaborative drawing whiteboard</p>
          
          <div className="lobby-form">
            <div className="lobby-input-group">
              <label className="lobby-label">Your Nickname</label>
              <input 
                type="text" 
                className="lobby-input" 
                value={lobbyName} 
                onChange={(e) => setLobbyName(e.target.value)}
                placeholder="Enter nickname..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoinLobby();
                }}
              />
            </div>
            
            <div className="lobby-input-group">
              <label className="lobby-label">Room ID / Board Name</label>
              <input 
                type="text" 
                className="lobby-input" 
                value={lobbyRoom} 
                onChange={(e) => setLobbyRoom(e.target.value.trim().replace(/\s+/g, '-'))}
                placeholder="Enter room name..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJoinLobby();
                }}
              />
            </div>
            
            <button className="lobby-btn" onClick={handleJoinLobby}>
              Enter Whiteboard
            </button>
          </div>

          <div className="lobby-divider" />
          
          <div className="lobby-details">
            <h3>Project Specifications & Architecture:</h3>
            <ul>
              <li><strong>CRDT Synchronization:</strong> Powered by <strong>Yjs</strong> for local and peer-to-peer state convergence.</li>
              <li><strong>Real-time Presence:</strong> WebSocket replication sharing client coordinates and live user cursors.</li>
              <li><strong>Offline Persistence:</strong> Integrates IndexedDB so edits are stored locally and synced automatically when back online.</li>
              <li><strong>Canvas Engine:</strong> HTML5 Double-buffered vector engine with panning, zooming, and text editing.</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container" ref={containerRef}>
      
      {/* 1. Real-time Canvas Rendering Engine */}
      <div 
        className="canvas-container"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        style={{ cursor: spacePressed ? 'grabbing' : activeTool === 'laser' ? 'none' : (hoverHit && activeTool !== 'eraser' && activeTool !== 'pencil') ? 'move' : activeTool === 'select' ? 'default' : 'crosshair' }}
      >
        <canvas ref={canvasRef} />
      </div>

      {/* 2. Collaborative User Cursor Presence Tags */}
      {connectedUsers.map(user => {
        // Skip users with no active cursor positioning
        if (!user.cursor) return null;
        
        // Calculate screen placement
        const pos = getScreenCoords(user.cursor.x, user.cursor.y);
        
        // Check if cursor is on screen
        if (pos.x < 0 || pos.y < 0 || pos.x > window.innerWidth || pos.y > window.innerHeight) {
          return null;
        }

        return (
          <div 
            key={user.clientID} 
            className="remote-cursor"
            style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
          >
            {/* Elegant SVG marker pointer */}
            <svg 
              className="cursor-pointer-icon" 
              viewBox="0 0 24 24" 
              fill={user.color} 
              stroke="#ffffff" 
              strokeWidth="1.5"
            >
              <path d="M5.653 19.382l3.411-4.887 5.176 1.708L5.653 5.07l.001 14.312z" />
            </svg>
            <div 
              className="cursor-label"
              style={{ backgroundColor: user.color }}
            >
              {user.name}
            </div>
          </div>
        );
      })}

      {/* 3. Inline Double-Click Text Area Node */}
      {editingText && (
        <>
          {/* Transparent overlay to catch outside clicks and commit text */}
          <div
            className="text-editor-overlay"
            onMouseDown={(e) => {
              e.stopPropagation();
              finishTextEditing();
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
          />
          <textarea
            ref={textareaRef}
            className="text-editor"
            value={editingText.value}
            onChange={handleTextareaChange}
            onKeyDown={(e) => {
              e.stopPropagation(); // prevent global hotkeys while typing
              handleTextKeyDown(e);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            onMouseUp={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{
              left: `${editingText.screenX}px`,
              top: `${editingText.screenY}px`,
              color: currentShapeColor,
              fontFamily: '"Patrick Hand", cursive'
            }}
            placeholder="Start typing..."
            autoFocus
          />
        </>
      )}

      {/* 4. Top Centered Toolbar */}
      <div 
        className="floating-panel top-toolbar" 
        onMouseDown={(e) => e.stopPropagation()} 
        onMouseUp={(e) => e.stopPropagation()}
      >
        <button 
          className={`tool-btn ${activeTool === 'select' ? 'active' : ''}`}
          onClick={() => setActiveTool('select')}
          title="Selection (V or 1)"
        >
          <MousePointer />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'rectangle' ? 'active' : ''}`}
          onClick={() => setActiveTool('rectangle')}
          title="Rectangle (R or 2)"
        >
          <Square />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'ellipse' ? 'active' : ''}`}
          onClick={() => setActiveTool('ellipse')}
          title="Ellipse (O or 3)"
        >
          <Circle />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'line' ? 'active' : ''}`}
          onClick={() => setActiveTool('line')}
          title="Line (L or 4)"
        >
          <Minus />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'arrow' ? 'active' : ''}`}
          onClick={() => setActiveTool('arrow')}
          title="Arrow (A or 5)"
        >
          <ArrowRight />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'pencil' ? 'active' : ''}`}
          onClick={() => setActiveTool('pencil')}
          title="Pencil (P or 6)"
        >
          <Pencil />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'text' ? 'active' : ''}`}
          onClick={() => setActiveTool('text')}
          title="Text (T or 7)"
        >
          <Type />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'eraser' ? 'active' : ''}`}
          onClick={() => setActiveTool('eraser')}
          title="Eraser (E or 8)"
        >
          <Eraser />
        </button>

        <div className="panel-divider" />

        {/* Extended Shape Set */}
        <button 
          className={`tool-btn ${activeTool === 'triangle' ? 'active' : ''}`}
          onClick={() => setActiveTool('triangle')}
          title="Triangle"
        >
          <Triangle />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'diamond' ? 'active' : ''}`}
          onClick={() => setActiveTool('diamond')}
          title="Diamond"
        >
          <Diamond />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'star' ? 'active' : ''}`}
          onClick={() => setActiveTool('star')}
          title="Star"
        >
          <Star />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'hexagon' ? 'active' : ''}`}
          onClick={() => setActiveTool('hexagon')}
          title="Hexagon"
        >
          <Hexagon />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'pentagon' ? 'active' : ''}`}
          onClick={() => setActiveTool('pentagon')}
          title="Pentagon"
        >
          <Pentagon />
        </button>
        <button 
          className={`tool-btn ${activeTool === 'roundedRect' ? 'active' : ''}`}
          onClick={() => setActiveTool('roundedRect')}
          title="Rounded Rectangle"
        >
          <RectangleHorizontal />
        </button>

        <div className="panel-divider" />

        {/* Laser Pointer */}
        <button 
          className={`tool-btn laser-btn ${activeTool === 'laser' ? 'active' : ''}`}
          onClick={() => setActiveTool('laser')}
          title="Laser Pointer (K)"
        >
          <Zap />
        </button>

        <div className="panel-divider" />
        <button 
          className="tool-btn" 
          onClick={handleClearCanvas} 
          title="Clear Board"
          style={{ color: 'var(--danger-color)' }}
        >
          <Trash2 />
        </button>
      </div>

      {/* 5. Left Properties Panel */}
      <div 
        className="floating-panel properties-panel" 
        onMouseDown={(e) => e.stopPropagation()} 
        onMouseUp={(e) => e.stopPropagation()}
      >
        
        {/* Stroke / Shape Color Palette */}
        <div className="property-group">
          <div className="panel-title">Stroke Color</div>
          <div className="color-palette">
            {PASTEL_PALETTE.map(c => (
              <div 
                key={c.hex} 
                className={`color-option ${currentShapeColor === c.hex ? 'active' : ''}`}
                style={{ backgroundColor: c.hex }}
                onClick={() => updateSelectedProperty('color', c.hex)}
                title={c.label}
              />
            ))}
          </div>
        </div>

        <div className="panel-divider horizontal" />

        {/* Thickness */}
        <div className="property-group">
          <div className="panel-title">Stroke Width</div>
          <div className="property-row">
            <button 
              className={`tool-btn ${currentStrokeWidth === 2 ? 'active' : ''}`}
              onClick={() => updateSelectedProperty('strokeWidth', 2)}
              title="Thin"
            >
              <span style={{ fontSize: '11px', fontWeight: 'bold' }}>2px</span>
            </button>
            <button 
              className={`tool-btn ${currentStrokeWidth === 4 ? 'active' : ''}`}
              onClick={() => updateSelectedProperty('strokeWidth', 4)}
              title="Medium"
            >
              <span style={{ fontSize: '13px', fontWeight: 'bold' }}>4px</span>
            </button>
            <button 
              className={`tool-btn ${currentStrokeWidth === 6 ? 'active' : ''}`}
              onClick={() => updateSelectedProperty('strokeWidth', 6)}
              title="Thick"
            >
              <span style={{ fontSize: '15px', fontWeight: 'bold' }}>6px</span>
            </button>
          </div>
        </div>

        <div className="panel-divider horizontal" />

        {/* Border Style (Solid / Dashed) */}
        <div className="property-group">
          <div className="panel-title">Border Style</div>
          <div className="property-row">
            <button 
              className={`tool-btn ${currentBorderStyle === 'solid' ? 'active' : ''}`}
              onClick={() => updateSelectedProperty('borderStyle', 'solid')}
              title="Solid border"
            >
              <span style={{ fontSize: '12px', fontWeight: '600' }}>Solid</span>
            </button>
            <button 
              className={`tool-btn ${currentBorderStyle === 'dashed' ? 'active' : ''}`}
              onClick={() => updateSelectedProperty('borderStyle', 'dashed')}
              title="Dashed border"
            >
              <span style={{ fontSize: '12px', fontWeight: '600' }}>Dashed</span>
            </button>
          </div>
        </div>

        {/* Fill Toggle (Only for closed shapes) */}
        {activeTool !== 'pencil' && activeTool !== 'line' && activeTool !== 'arrow' && activeTool !== 'text' && (
          <>
            <div className="panel-divider horizontal" />
            <div className="property-group">
              <div className="fill-toggle-container">
                <span className="fill-toggle-label">Fill Pastel Color</span>
                <input 
                  type="checkbox" 
                  id="fill-checkbox"
                  checked={currentFilledState} 
                  onChange={(e) => updateSelectedProperty('filled', e.target.checked)}
                  style={{ 
                    cursor: 'pointer',
                    accentColor: 'var(--accent-color)',
                    width: '18px',
                    height: '18px'
                  }}
                />
              </div>
            </div>
          </>
        )}

      </div>

      {/* 6. Top Right Status and Control Bar */}
      <div 
        className="floating-panel status-panel" 
        onMouseDown={(e) => e.stopPropagation()} 
        onMouseUp={(e) => e.stopPropagation()}
      >
        
        {/* Room Indicator & Changer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginRight: '4px' }}>
          <span style={{ fontSize: '11px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Room:</span>
          <span 
            style={{ 
              fontSize: '13px', 
              fontWeight: '700', 
              cursor: 'pointer', 
              padding: '3px 8px', 
              borderRadius: '6px',
              backgroundColor: 'var(--active-bg)',
              color: 'var(--accent-color)',
              border: '1px dashed var(--accent-color)',
              maxWidth: '120px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap'
            }}
            onClick={() => {
              const nextRoom = prompt('Enter a room name to join or create:', roomName);
              if (nextRoom && nextRoom.trim() !== '') {
                window.location.hash = nextRoom.trim();
              }
            }}
            title="Click to switch or create a room"
          >
            {roomName}
          </span>
        </div>

        <div className="panel-divider" />
        
        {/* User Presence indicator */}
        <div 
          className="presence-badge"
          onClick={() => setShowUserList(!showUserList)}
          title="See online contributors"
        >
          <Users size={16} />
          <span>{activeUserCount} connected</span>
        </div>

        {/* Connection status Wifi icon */}
        {connectionStatus === 'connected' ? (
          <Wifi size={18} style={{ color: '#4caf50' }} title="Online. Syncing changes." />
        ) : (
          <WifiOff size={18} style={{ color: 'var(--danger-color)' }} title="Offline. Saving changes locally." />
        )}

        <div className="panel-divider" />

        {/* Share Room Button */}
        <button className="tool-btn" onClick={handleCopyLink} title="Copy room invite link">
          {copiedLink ? <Check style={{ color: '#4caf50' }} /> : <Share2 />}
        </button>

        {/* Dark Mode toggle */}
        <button className="theme-toggle" onClick={toggleTheme} title="Switch light/dark theme">
          {darkTheme ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <button className="theme-toggle help-btn" onClick={() => setShowHelp(true)} title="View drawing controls">
          <HelpCircle size={20} />
        </button>

        {/* Connected users dropdown list */}
        {showUserList && (
          <div className="user-list-popover">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Room Active Users</div>
              <X size={14} style={{ cursor: 'pointer' }} onClick={() => setShowUserList(false)} />
            </div>
            <div className="user-item">
              <span className="user-avatar-dot" style={{ backgroundColor: userColor }} />
              <span style={{ fontWeight: 'bold' }}>{username} (You)</span>
            </div>
            {connectedUsers.map((user, idx) => (
              <div key={user.clientID || idx} className="user-item">
                <span className="user-avatar-dot" style={{ backgroundColor: user.color }} />
                <span>{user.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 7. Bottom Left History Panel (Undo / Redo) */}
      <div 
        className="floating-panel history-panel" 
        onMouseDown={(e) => e.stopPropagation()} 
        onMouseUp={(e) => e.stopPropagation()}
      >
        <button className="tool-btn" onClick={triggerUndo} title="Undo (Cmd+Z)">
          <Undo2 />
        </button>
        <button className="tool-btn" onClick={triggerRedo} title="Redo (Cmd+Shift+Z)">
          <Redo2 />
        </button>
      </div>

      {/* 8. Bottom Right Zoom and View Panel */}
      <div 
        className="floating-panel view-panel" 
        onMouseDown={(e) => e.stopPropagation()} 
        onMouseUp={(e) => e.stopPropagation()}
      >
        <button className="tool-btn" onClick={handleZoomOut} title="Zoom Out">
          <ZoomOut />
        </button>
        <button 
          className="tool-btn" 
          onClick={handleZoomReset} 
          title="Reset Zoom & Center Screen"
          style={{ width: 'auto', padding: '0 8px' }}
        >
          <span className="zoom-indicator">{Math.round(zoom * 100)}%</span>
        </button>
        <button className="tool-btn" onClick={handleZoomIn} title="Zoom In">
          <ZoomIn />
        </button>
      </div>

      {/* Help Modal Alert dialog */}
      {showHelp && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          backgroundColor: 'rgba(0,0,0,0.4)',
          zIndex: 1000,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          backdropFilter: 'blur(3px)'
        }}>
          <div style={{
            backgroundColor: 'var(--panel-bg)',
            border: '2px solid var(--border-color)',
            borderRadius: '16px',
            padding: '24px',
            width: '380px',
            boxShadow: 'var(--panel-shadow)',
            color: 'var(--text-color)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '18px', fontWeight: 'bold' }}>CollabCanvas Guide</h3>
              <X size={18} style={{ cursor: 'pointer' }} onClick={() => setShowHelp(false)} />
            </div>
            <div style={{ fontSize: '14px', lineHeight: '1.6', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div><strong>Pan Canvas:</strong> Hold Spacebar + Drag, or click Middle-Mouse Button + Drag.</div>
              <div><strong>Zoom:</strong> Pinch/Scroll with mouse wheel.</div>
              <div><strong>Edit Text:</strong> Select Text tool (7) and click anywhere. Double click an existing text element to edit it.</div>
              <div><strong>Multi-user Room:</strong> Copy the URL link from share button and send it to friends to draw together!</div>
              <div style={{ marginTop: '12px', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>Shortcuts:</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px', fontSize: '12px', color: 'var(--text-muted)' }}>
                  <div>Select: V / 1</div>
                  <div>Pencil: P / 6</div>
                  <div>Rectangle: R / 2</div>
                  <div>Text: T / 7</div>
                  <div>Circle: O / 3</div>
                  <div>Eraser: E / 8</div>
                  <div>Line: L / 4</div>
                  <div>Arrow: A / 5</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast alert for invite links */}
      {copiedLink && (
        <div className="toast-msg">
          <Check size={16} style={{ color: '#4caf50' }} />
          <span>Invite link copied to clipboard!</span>
        </div>
      )}

      {/* Toast alert for offline status notifications */}
      {connectionStatus === 'disconnected' && (
        <div className="toast-msg" style={{ bottom: '20px', borderLeft: '4px solid var(--danger-color)' }}>
          <WifiOff size={16} style={{ color: 'var(--danger-color)' }} />
          <span>Offline. Work is being saved locally.</span>
        </div>
      )}

    </div>
  );
}

export default App;
