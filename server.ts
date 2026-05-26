import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { GoogleGenAI, Type } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;
  const httpServer = createServer(app);

  const io = new Server(httpServer, {
    cors: {
      origin: '*',
    },
  });

  // Basic API for health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // World State
  let currentConfig = {
    color1: '#00f2fe',
    color2: '#4facfe',
    speed: 1.0,
    turbulence: 1.0,
    pointSize: 1.0,
    eventName: 'Cosmic Drift',
  };

  const users = new Map();

  // Initialize Gemini
  const ai = process.env.GEMINI_API_KEY
    ? new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      })
    : null;

  io.on('connection', (socket) => {
    const roomId = 'universe'; // Everyone in the same universe for now, or handle dynamic from handshake
    socket.join(roomId);

    users.set(socket.id, {
      id: socket.id,
      x: 0,
      y: 0,
      z: 0,
      color: `hsl(${Math.random() * 360}, 100%, 70%)`,
    });

    // Send current state to newly connected client
    socket.emit('init', {
      config: currentConfig,
      users: Array.from(users.values()),
      id: socket.id,
    });

    // Broadcast new user
    socket.to(roomId).emit('user_joined', users.get(socket.id));

    socket.on('cursor_move', (pos) => {
      const user = users.get(socket.id);
      if (user) {
        user.x = pos.x;
        user.y = pos.y;
        user.z = pos.z;
        socket.to(roomId).emit('cursor_moved', user);
      }
    });

    socket.on('reset_universe', () => {
      currentConfig = {
        color1: '#00f2fe',
        color2: '#4facfe',
        speed: 1.0,
        turbulence: 1.0,
        pointSize: 1.0,
        eventName: 'Cosmic Drift',
      };
      io.to(roomId).emit('universe_mutated', currentConfig);
    });

    socket.on('update_config', (partialConfig) => {
      currentConfig = { ...currentConfig, ...partialConfig };
      io.to(roomId).emit('universe_mutated', currentConfig);
    });

    socket.on('submit_prompt', async (prompt) => {
      // Broadcast typing indicator or something
      io.to(roomId).emit('universe_loading', { prompt, user: socket.id });

      try {
        if (!ai) {
          throw new Error('Gemini API key is not configured.');
        }

        let response;
        let retries = 3;
        while (retries > 0) {
          try {
            response = await ai.models.generateContent({
              model: 'gemini-3.5-flash',
              contents: `You are the architect of a digital particle universe.
The user wants to change the universe to: "${prompt}"
Respond with a JSON object containing the universe parameters that best match this prompt.
Return only valid JSON matching the schema.`,
              config: {
                responseMimeType: 'application/json',
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    color1: { type: Type.STRING, description: 'Hex color start, e.g., #ff0000' },
                    color2: { type: Type.STRING, description: 'Hex color end, e.g., #0000ff' },
                    speed: { type: Type.NUMBER, description: 'Float roughly 0.1 to 5.0 (1.0 default)' },
                    turbulence: { type: Type.NUMBER, description: 'Float roughly 0.0 to 10.0 (1.0 default)' },
                    pointSize: { type: Type.NUMBER, description: 'Float roughly 0.5 to 5.0 (1.0 default)' },
                    eventName: { type: Type.STRING, description: 'A cinematic 1-4 word name for this new event/theme' },
                  },
                  required: ['color1', 'color2', 'speed', 'turbulence', 'pointSize', 'eventName'],
                },
                systemInstruction: 'You are an AI generating cinematic particle effects.',
                temperature: 0.7,
              },
            });
            break; // Success
          } catch (error: any) {
            retries--;
            if (retries === 0) throw error;
            console.warn(`Retrying AI call due to error. Retries left: ${retries}`);
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }

        const newConfig = JSON.parse(response?.text || '{}');
        currentConfig = { ...currentConfig, ...newConfig };
        
        io.to(roomId).emit('universe_mutated', currentConfig);
      } catch (error) {
        console.error('Error generating event:', error);
        // Fallback random mutation behavior if API fails
        const fallbackConfig = {
          color1: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
          color2: '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0'),
          speed: Math.random() * 3 + 0.5,
          turbulence: Math.random() * 5 + 0.5,
          pointSize: Math.random() * 3 + 0.5,
          eventName: "Cosmic Anomaly (Fallback)",
        };
        currentConfig = { ...currentConfig, ...fallbackConfig };
        io.to(roomId).emit('universe_mutated', currentConfig);
        socket.emit('universe_error', 'AI unavailable. Triggered random anomaly instead.');
      }
    });

    socket.on('disconnect', () => {
      users.delete(socket.id);
      socket.to(roomId).emit('user_left', socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
