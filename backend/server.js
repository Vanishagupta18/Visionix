require('dotenv').config();

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const http = require('http');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const seedAdminUser = require('./config/seedAdmin');
const authRoutes = require('./routes/authRoutes');
const zoneRoutes = require('./routes/zoneRoutes');
const ingestRoutes = require('./routes/ingestRoutes');
const monitoringRoutes = require('./routes/monitoringRoutes');
const alertRoutes = require('./routes/alertRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const authMiddleware = require('./middleware/authMiddleware');

const app = express();
const server = http.createServer(app);

const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

const io = new Server(server, {
  cors: {
    origin: frontendUrl,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Make io available inside controllers via req.app.get('io')
app.set('io', io);

// Configure CORS and cookies
app.use(
  cors({
    origin: frontendUrl,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Visonix Backend' });
});

// Authentication routes (login, logout, me)
app.use('/api/auth', authRoutes);
app.use('/api', authRoutes);

// Ingestion route - pushed by ai-service/live_service.py (uses x-ingest-key)
app.use('/api', ingestRoutes);

// Private operational routes protected by JWT session authentication
app.use('/api', authMiddleware, zoneRoutes);
app.use('/api', authMiddleware, monitoringRoutes);
app.use('/api', authMiddleware, alertRoutes);
app.use('/api', authMiddleware, analyticsRoutes);

io.on('connection', (socket) => {
  console.log('[Visonix] Dashboard connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('[Visonix] Dashboard disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;

connectDB().then(async () => {
  await seedAdminUser();
  server.listen(PORT, () => {
    console.log(`[Visonix] Backend running on port ${PORT}`);
  });
});
