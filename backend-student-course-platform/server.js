require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const helmet = require('helmet');
const cors = require('cors');

// Routes
const authRoutes = require('./routes/auth');
const protectedRoutes = require('./routes/protected');
const adminCoursesRoutes = require('./routes/adminCourses');
const uploadRoutes = require('./routes/upload');
const publicRoutes = require('./routes/public');
const progressRoutes = require('./routes/progress');
const paymentRoutes = require('./routes/payment');

// Utils
const connectDB = require('./config/db');
const AppError = require('./utils/appError');
const globalErrorHandler = require('./middleware/error');
const cronService = require('./services/cronService');

// Create express app
const app = express();
app.set('trust proxy', 1);

const port = process.env.PORT || 5001;

// Log all incoming requests (redact sensitive query parameters)
app.use((req, res, next) => {
  const sanitizedUrl = req.originalUrl.replace(/([?&]token=)[^&]*/gi, '$1[REDACTED]');
  console.log(`[${new Date().toISOString()}] ${req.method} ${sanitizedUrl}`);
  next();
});

// Middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      frameAncestors: ["'self'", "http://localhost:5173", "https://*.vercel.app"]
    }
  }
}));

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.trim().replace(/\/$/, '')] : []),
  ...(process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean)
    : [])
]);

app.use(compression({ threshold: 1024 }));

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (no Origin header) or explicitly allowed origins
    if (!origin || allowedOrigins.has(origin.replace(/\/$/, ''))) {
      return callback(null, true);
    }
    return callback(new AppError('Not allowed by CORS', 403));
  },
  credentials: true,
  maxAge: 86400 // Cache CORS preflight OPTIONS requests for 24 hours
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cookieParser());

// Root & health endpoints (work immediately even before DB connection)
app.get('/', (req, res) => {
  res.json({ 
    message: 'Online Course Platform Backend API',
    status: 'running',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      courses: '/api/public/courses',
      admin: '/api/admin'
    }
  });
});

app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    dbState: mongoose.connection.readyState,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development'
  });
});

// Ensure MongoDB is connected before handling /api routes (cached for Vercel serverless)
app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (error) {
    console.error('MongoDB connection error:', error.message);
    next(new AppError('Database connection unavailable. Check MONGO_URI and network access.', 503));
  }
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api', protectedRoutes);
app.use('/api/admin', adminCoursesRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/student', progressRoutes);
app.use('/api/payment', paymentRoutes);

// Handle 404 - Keep this as the last route
app.all('*', (req, res, next) => {
  next(new AppError(`Can't find ${req.originalUrl} on this server!`, 404));
});

// Global error handler
app.use(globalErrorHandler);

// Start standalone HTTP server only outside Vercel serverless
if (!process.env.VERCEL && require.main === module) {
  connectDB()
    .then(() => {
      const server = app.listen(port, () => {
        console.log(`Server running on port ${port} in ${process.env.NODE_ENV || 'development'} mode`);
        cronService.start();
      });

      process.on('unhandledRejection', (err) => {
        console.error('UNHANDLED REJECTION! Shutting down...');
        console.error(err.name, err.message);
        server.close(() => process.exit(1));
      });

      process.on('SIGTERM', () => {
        console.log('SIGTERM RECEIVED. Shutting down gracefully');
        server.close(() => console.log('Process terminated!'));
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err.message);
      process.exit(1);
    });
}

module.exports = app;