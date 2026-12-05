const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const questionRoutes = require('./routes/questions');
const practiceRoutes = require('./routes/practice');
const testRoutes = require('./routes/tests');
const revisionRoutes = require('./routes/revision');
const syllabusRoutes = require('./routes/syllabus');
const studyLogRoutes = require('./routes/studyLog');
const notesRoutes = require('./routes/notes');
const dashboardRoutes = require('./routes/dashboard');
const friendsRoutes = require('./routes/friends');

const app = express();

const allowedOrigins = new Set(
  [
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : []),
    process.env.RENDER_EXTERNAL_URL,
    'http://localhost:5173',
    'http://localhost:4000',
  ].filter(Boolean)
);

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '4mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

// Serve cropped question diagrams
const diagramsDir = path.join(__dirname, '../../data/diagrams');
if (fs.existsSync(diagramsDir)) {
  app.use('/api/diagrams', express.static(diagramsDir));
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'gate-cs-2027-backend', timezone: 'Asia/Kolkata' });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/questions', questionRoutes);
app.use('/api/practice', practiceRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/revision', revisionRoutes);
app.use('/api/syllabus', syllabusRoutes);
app.use('/api/study-logs', studyLogRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/friends', friendsRoutes);

// Serve built frontend in production if present
const distDir = path.join(__dirname, '../../frontend/dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distDir, 'index.html'));
    }
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
  });
});

const PORT = Number(process.env.PORT || 4000);
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`GATE CS 2027 Backend listening on http://localhost:${PORT}`);
  });
}

module.exports = app;
