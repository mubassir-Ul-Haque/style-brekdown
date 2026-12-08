import express from 'express';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import type { BreakdownProject } from './src/types/breakdown';
import { SEED_PROJECT } from './src/data/seedProject';
import {
  analyzeScriptWithGemini,
  analyzeSingleImageWithGemini,
  extractDesignKnowledgeWithGemini,
} from './server/geminiService';
import { renderPublishedSemanticHtml } from './server/semanticHtml';

dotenv.config();

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

function ensureStorage(): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  if (!fs.existsSync(PROJECTS_FILE)) {
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify([SEED_PROJECT], null, 2), 'utf-8');
  }
}

function readProjects(): BreakdownProject[] {
  ensureStorage();
  try {
    const raw = fs.readFileSync(PROJECTS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [SEED_PROJECT];
  } catch {
    return [SEED_PROJECT];
  }
}

function writeProjects(projects: BreakdownProject[]): void {
  ensureStorage();
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf-8');
}

async function startServer() {
  ensureStorage();

  const app = express();
  app.use(express.json({ limit: '50mb' }));

  // Serve persisted user uploads and extracted crops
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Serve generated visual boards and curated inspiration assets for SPA & published HTML
  const generatedBoardsDir = fs.existsSync(path.resolve(process.cwd(), 'src/assets/images'))
    ? path.resolve(process.cwd(), 'src/assets/images')
    : path.resolve(process.cwd(), 'dist/src/assets/images');
  app.use('/assets/boards', express.static(generatedBoardsDir));

  // List projects
  app.get('/api/projects', (_req, res) => {
    const projects = readProjects();
    res.json({ projects });
  });

  // Get single project by id
  app.get('/api/projects/:id', (req, res) => {
    const projects = readProjects();
    const found = projects.find((p) => p.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: found });
  });

  // Save / create project
  app.post('/api/projects', (req, res) => {
    const incoming = req.body?.project as BreakdownProject | undefined;
    if (!incoming || !incoming.id) {
      res.status(400).json({ error: 'Valid project payload is required.' });
      return;
    }
    const projects = readProjects();
    const idx = projects.findIndex((p) => p.id === incoming.id);
    const updatedProject: BreakdownProject = {
      ...incoming,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      projects[idx] = updatedProject;
    } else {
      projects.unshift(updatedProject);
    }
    writeProjects(projects);
    res.json({ project: updatedProject });
  });

  // Update project
  app.put('/api/projects/:id', (req, res) => {
    const incoming = req.body?.project as BreakdownProject | undefined;
    if (!incoming) {
      res.status(400).json({ error: 'Project payload is required.' });
      return;
    }
    const projects = readProjects();
    const idx = projects.findIndex((p) => p.id === req.params.id);
    const updatedProject: BreakdownProject = {
      ...incoming,
      id: req.params.id,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      projects[idx] = updatedProject;
    } else {
      projects.unshift(updatedProject);
    }
    writeProjects(projects);
    res.json({ project: updatedProject });
  });

  // Delete project
  app.delete('/api/projects/:id', (req, res) => {
    const projects = readProjects().filter((p) => p.id !== req.params.id);
    writeProjects(projects);
    res.json({ ok: true });
  });

  // Upload image or extracted crop (persisted on disk under /data/uploads)
  app.post('/api/uploads', (req, res) => {
    try {
      const { dataUrl, filename, mimeType } = req.body as {
        dataUrl?: string;
        filename?: string;
        mimeType?: string;
      };
      if (!dataUrl || !dataUrl.startsWith('data:')) {
        res.status(400).json({ error: 'A valid base64 dataUrl is required.' });
        return;
      }

      const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: 'Malformed base64 image data.' });
        return;
      }

      const detectedMime = match[1] || mimeType || 'image/png';
      const ext =
        detectedMime.includes('jpeg') || detectedMime.includes('jpg')
          ? 'jpg'
          : detectedMime.includes('webp')
            ? 'webp'
            : 'png';

      const safeBase = (filename || 'reference')
        .replace(/\.[^.]+$/, '')
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/g, '-')
        .slice(0, 48);

      const finalName = `${safeBase || 'image'}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}.${ext}`;
      const filePath = path.join(UPLOADS_DIR, finalName);
      fs.writeFileSync(filePath, Buffer.from(match[2], 'base64'));

      res.json({
        url: `/uploads/${finalName}`,
        filename: filename || finalName,
        mimeType: detectedMime,
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to save uploaded image.' });
    }
  });

  // Temporary HTTP download ticket endpoint so large ZIP/PNG exports download reliably inside iframes
  const downloadTickets = new Map<
    string,
    { filename: string; contentType: string; buffer: Buffer; expiresAt: number }
  >();

  app.post(
    '/api/download-ticket',
    express.raw({ type: '*/*', limit: '80mb' }),
    (req, res) => {
      try {
        const now = Date.now();
        for (const [key, val] of downloadTickets.entries()) {
          if (val.expiresAt < now) downloadTickets.delete(key);
        }

        const rawBuf = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
        if (rawBuf.length === 0) {
          res.status(400).json({ error: 'Empty download payload.' });
          return;
        }

        const requestedName =
          typeof req.query.filename === 'string' && req.query.filename.trim()
            ? req.query.filename.trim()
            : 'claude-skill.zip';
        const safeName = requestedName.replace(/[^a-zA-Z0-9._-]+/g, '-');
        const contentType =
          typeof req.headers['content-type'] === 'string' && req.headers['content-type']
            ? req.headers['content-type']
            : 'application/zip';

        const ticketId = `dl-${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        downloadTickets.set(ticketId, {
          filename: safeName,
          contentType,
          buffer: rawBuf,
          expiresAt: now + 10 * 60 * 1000,
        });

        res.json({
          ticketId,
          url: `/api/download-ticket/${ticketId}`,
          filename: safeName,
          bytes: rawBuf.length,
        });
      } catch (err: any) {
        res.status(500).json({ error: err?.message || 'Failed to stage download.' });
      }
    }
  );

  app.get('/api/download-ticket/:ticketId', (req, res) => {
    const entry = downloadTickets.get(req.params.ticketId);
    if (!entry || entry.expiresAt < Date.now()) {
      res.status(404).send('Download link expired. Please generate the package again.');
      return;
    }
    res.setHeader('Content-Type', entry.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
    res.setHeader('Content-Length', String(entry.buffer.length));
    res.setHeader('Cache-Control', 'no-store');
    res.send(entry.buffer);
  });

  // Public JSON API for published share link
  app.get('/api/published/:shareId', (req, res) => {
    const projects = readProjects();
    const project = projects.find((p) => p.shareId === req.params.shareId && p.isPublished);
    if (!project) {
      res.status(404).json({ error: 'Published breakdown not found or unpublished.' });
      return;
    }
    res.json({ project });
  });

  // Semantic HTML public read-only page for humans and external AI tools
  app.get('/p/:shareId', (req, res) => {
    const projects = readProjects();
    const project = projects.find((p) => p.shareId === req.params.shareId && p.isPublished);
    if (!project) {
      res
        .status(404)
        .type('html')
        .send(
          `<!doctype html><html lang="en"><body style="font-family:system-ui;padding:3rem;background:#FBF9F5;color:#1C1917;"><h1>Breakdown Not Published</h1><p>This project link is either unpublished or does not exist.</p><a href="/">Return to Visual Breakdown Studio</a></body></html>`
        );
      return;
    }
    res.type('html').send(renderPublishedSemanticHtml(project));
  });

  // Server-side Gemini: Step 2 Script Analysis
  app.post('/api/ai/analyze-script', async (req, res) => {
    try {
      const { scriptText } = req.body as { scriptText?: string };
      if (!scriptText || scriptText.trim().length < 20) {
        res.status(400).json({ error: 'Please provide a complete script or transcript to analyze.' });
        return;
      }
      const result = await analyzeScriptWithGemini(scriptText);
      res.json(result);
    } catch (err: any) {
      const msg = err?.message || 'Script analysis failed.';
      res.status(err?.status || 500).json({ error: msg });
    }
  });

  // Server-side Gemini: Step 3 & 4 Individual Image Analysis + Script Matching + SVG Annotations
  app.post('/api/ai/analyze-images', async (req, res) => {
    try {
      const { images, steps } = req.body as {
        images: any[];
        steps: Array<{
          index: number;
          topicTitle: string;
          mainExplanation: string;
          relevantScriptExcerpt: string;
        }>;
      };
      if (!Array.isArray(images) || images.length === 0) {
        res.status(400).json({ error: 'At least one image is required for analysis.' });
        return;
      }

      const outcomes = [];
      for (const image of images) {
        const outcome = await analyzeSingleImageWithGemini(image, steps || []);
        outcomes.push(outcome);
      }

      res.json({ outcomes });
    } catch (err: any) {
      const msg = err?.message || 'Image vision analysis failed.';
      res.status(err?.status || 500).json({ error: msg });
    }
  });

  // Server-side Gemini: Extract Design Rule Library & Claude Skill Config
  app.post('/api/ai/extract-rules', async (req, res) => {
    try {
      const { title, scriptOverview, steps, images, categories } = req.body;
      const result = await extractDesignKnowledgeWithGemini({
        title: title || 'Visual Breakdown',
        scriptOverview,
        steps: steps || [],
        images: images || [],
        categories: categories || [],
      });
      res.json(result);
    } catch (err: any) {
      const msg = err?.message || 'Design knowledge extraction failed.';
      res.status(err?.status || 500).json({ error: msg });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Visual Breakdown Studio listening on http://localhost:${port}`);
  });
}

startServer();
