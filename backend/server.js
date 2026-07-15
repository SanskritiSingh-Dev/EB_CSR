require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const collegeRoutes = require('./routes/collegeRoutes');
const courseRoutes = require('./routes/courseRoutes');
const examRoutes = require('./routes/examRoutes');
const questionRoutes = require('./routes/questionRoutes');
const configRoutes = require('./routes/configRoutes');

// Student portal routes
const studentAuthRoutes = require('./routes/studentAuthRoutes');
const studentExamRoutes = require('./routes/studentExamRoutes');

const app = express();

// Middleware
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:5173'],
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-url-key'],
  credentials: true
}));
app.use(express.json());

// Routes
// Note: Admin routes require a specific prefix header/query defined in auth middleware
app.use('/api/admin/auth', authRoutes);
app.use('/api/admin/dashboard', dashboardRoutes);
app.use('/api/admin/colleges', collegeRoutes);
app.use('/api/admin/courses', courseRoutes);
app.use('/api/admin/exams', examRoutes);
app.use('/api/admin/questions', questionRoutes);

// Public: admin config (e.g. current ADMIN_URL_KEY from .env)
app.use('/api/admin/config', configRoutes);

// Student portal routes (public auth + protected exam)
app.use('/api/student/auth', studentAuthRoutes);
app.use('/api/student/exam', studentExamRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connected to MongoDB');
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB', err);
  });
