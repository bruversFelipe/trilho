import express from 'express';
import cors from 'cors';
import taskRoutes from './routes/taskRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import authRoutes from './routes/authRoutes.js';
import goalRoutes from './routes/goalRoutes.js';
import calendarRoutes from './routes/calendarRoutes.js';
import { requireAuth } from './middleware/auth.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/auth', authRoutes);
app.use('/tasks', requireAuth, taskRoutes);
app.use('/categories', requireAuth, categoryRoutes);
app.use('/goals', requireAuth, goalRoutes);
app.use('/calendar', requireAuth, calendarRoutes);

app.get('/health', (req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

export default app;
