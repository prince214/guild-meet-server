import "dotenv/config";
import { createServer } from "http";
import { Server } from "socket.io";

interface PlayerData {
  id: string;
  name: string;
  x: number;
  y: number;
}

const LOCAL_DEV_ORIGIN = "http://localhost:3000";

function corsOrigin(): string | string[] {
  const origins = new Set<string>([LOCAL_DEV_ORIGIN]);
  const raw = process.env.CORS_ORIGIN?.trim();
  if (raw) {
    for (const part of raw.split(",")) {
      const s = part.trim();
      if (s) origins.add(s);
    }
  }
  const list = [...origins];
  return list.length === 1 ? list[0]! : list;
}

const PORT = Number(process.env.PORT) || 3001;
const players = new Map<string, PlayerData>();

const httpServer = createServer((req, res) => {
  if (req.url === "/" || req.url === "/health") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("ok");
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: {
    origin: corsOrigin(),
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  console.log(`Player connected: ${socket.id}`);

  socket.on("join", (data: { name: string; viewWidth: number; viewHeight: number }) => {
    const cx = data.viewWidth / 2;
    const cy = data.viewHeight / 2;
    const player: PlayerData = {
      id: socket.id,
      name: data.name,
      x: cx + Math.random() * 200 - 100,
      y: cy + Math.random() * 100 - 50,
    };

    players.set(socket.id, player);
    socket.emit("joined", player);
    io.emit("players-update", Array.from(players.values()));
    io.emit("player-joined", { name: player.name });
    console.log(`Player joined: ${player.name} (${socket.id})`);
  });

  socket.on("move", (data: { x: number; y: number }) => {
    const player = players.get(socket.id);
    if (player) {
      player.x = data.x;
      player.y = data.y;
      io.emit("players-update", Array.from(players.values()));
    }
  });

  socket.on("disconnect", () => {
    const player = players.get(socket.id);
    if (player) {
      io.emit("player-left", { name: player.name });
    }
    players.delete(socket.id);
    io.emit("players-update", Array.from(players.values()));
    console.log(`Player disconnected: ${player?.name ?? socket.id}`);
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`Socket.io server listening on port ${PORT}`);
});
