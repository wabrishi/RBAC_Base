import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import { PluginManager } from './core/pluginManager';
import dashboardApi from './routes/dashboardApi';
import path from 'path';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static(path.join(__dirname, '../public')));

const PORT = process.env.PORT || 3000;

async function bootstrap() {
  console.log('Initializing application...');

  const pluginManager = new PluginManager(app);
  await pluginManager.initialize();

  // API Routes
  app.use('/api/dashboard', dashboardApi);

  // Basic health check route
  app.get('/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
}

bootstrap().catch(console.error);
