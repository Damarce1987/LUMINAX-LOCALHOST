import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = express();
  app.use(express.json());

  // Initialize Gemini AI client
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY || '',
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  // Simulated Redis Volatile Ephemeral Store
  const redisStore = new Map<string, { value: any; ttl: number; createdAt: number }>();

  // Helper to cleanup expired keys
  setInterval(() => {
    const now = Date.now();
    for (const [key, item] of redisStore.entries()) {
      if (item.createdAt + item.ttl * 1000 < now) {
        redisStore.delete(key);
      }
    }
  }, 5000);

  // Seed initial mock Redis items if empty
  if (redisStore.size === 0) {
    redisStore.set('session:diag_active', { value: { mode: 'resilient_mirror', status: 'nominal' }, ttl: 3600, createdAt: Date.now() });
    redisStore.set('dns:cache:localhost', { value: { ip: '127.0.0.1', resolved: true, latencyMs: 0.4 }, ttl: 600, createdAt: Date.now() });
    redisStore.set('gateway:route:default', { value: { upstream: 'http://localhost:3000', proxy: 'nginx' }, ttl: 1800, createdAt: Date.now() });
  }

  // API Routes
  app.get('/api/status', (req, res) => {
    res.json({
      status: 'nominal',
      system: 'Luminax Localhost Diagnostic Engine',
      version: '2.4.0-resilient',
      services: [
        { name: 'Vite Client', port: 3000, status: 'active', latency: '0.4ms' },
        { name: 'Fastify/Node Gateway', port: 8080, status: 'active', latency: '1.2ms' },
        { name: 'Redis Ephemeral Store', port: 1947, status: 'active', keysCount: redisStore.size },
        { name: 'Nginx Reverse Proxy', port: 80, status: 'active', routing: 'enabled' }
      ]
    });
  });

  // 1. Normalization & Ethical Privacy Mirroring Filter
  app.post('/api/diagnose/headers', (req, res) => {
    try {
      const { headers, applyPrivacyFilter = true } = req.body;
      const rawHeaders = headers || req.headers;
      
      const normalized: Record<string, string> = {};
      const detectedSensitive: string[] = [];

      const sensitiveKeywords = ['authorization', 'cookie', 'token', 'key', 'secret', 'api-key', 'bearer', 'passwd'];

      for (const [key, val] of Object.entries(rawHeaders)) {
        const lowerKey = key.toLowerCase();
        const strVal = String(val || '');
        
        let isSensitive = sensitiveKeywords.some(kw => lowerKey.includes(kw) || strVal.toLowerCase().includes('bearer') || strVal.includes('eyJh'));
        
        if (isSensitive) {
          detectedSensitive.push(key);
          if (applyPrivacyFilter) {
            normalized[key] = '[ETHICAL_MIRROR_MASKED_VALUE]';
          } else {
            normalized[key] = strVal;
          }
        } else {
          normalized[key] = strVal;
        }
      }

      res.json({
        success: true,
        timestamp: new Date().toISOString(),
        normalizedHeaders: normalized,
        privacyFilterApplied: applyPrivacyFilter,
        detectedSensitiveKeys: detectedSensitive,
        dnsIntegrity: {
          localhostResolved: true,
          loopbackIp: '127.0.0.1',
          hostsFileMatch: true,
          warnings: detectedSensitive.length > 0 && applyPrivacyFilter ? [] : ['Unmasked sensitive headers detected in transmission stream.']
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Header analysis failed' });
    }
  });

  // 2. Local DNS & Host Integrity Check
  app.post('/api/diagnose/dns', (req, res) => {
    const { hostname = 'localhost' } = req.body;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '0.0.0.0' || hostname === '::1';
    
    res.json({
      hostname,
      isLoopback: isLocal,
      resolutionStatus: isLocal ? 'RESOLVED_LOCAL_LOOPBACK' : 'EXTERNAL_ROUTE',
      ipv4: '127.0.0.1',
      ipv6: '::1',
      portBindings: [3000, 8080, 1947],
      hostFileIntegrity: 'VERIFIED',
      corsStatus: 'PERMISSIVE_LOCAL',
      latencyMs: +(Math.random() * 0.8 + 0.2).toFixed(2)
    });
  });

  // 3. Volatile Redis Ephemeral Store API
  app.get('/api/redis/keys', (req, res) => {
    const list = Array.from(redisStore.entries()).map(([k, v]) => ({
      key: k,
      ttl: v.ttl,
      value: v.value,
      created: new Date(v.createdAt).toISOString()
    }));
    res.json({ keys: list, total: list.length });
  });

  app.post('/api/redis/set', (req, res) => {
    const { key, value, ttl = 300 } = req.body;
    if (!key) {
      return res.status(400).json({ error: 'Key is required' });
    }
    redisStore.set(key, { value, ttl, createdAt: Date.now() });
    res.json({ success: true, key, ttl });
  });

  app.delete('/api/redis/flush', (req, res) => {
    redisStore.clear();
    res.json({ success: true, message: 'Ephemeral Redis store flushed successfully.' });
  });

  // 4. Server-Side Gemini Diagnostic & Architecture Assistant
  app.post('/api/ai/analyze', async (req, res) => {
    try {
      const { prompt, context = 'localhost stack' } = req.body;
      if (!prompt) {
        return res.status(400).json({ error: 'Prompt is required' });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: 'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
        });
      }

      const systemInstruction = `You are Luminax AI, an elite backend architecture and local development resilience expert. Your role is to analyze local network echoes, HTTP diagnostic traces, DNS anomalies, and Docker/Nginx/Redis micro-service configurations. Provide precise, actionable technical remediation in Spanish or English matching the user prompt, adhering to first principles without fluffy filler.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Context: ${context}\n\nQuery / Log Trace:\n${prompt}`,
        system_instruction: systemInstruction,
        store: false,
      });

      res.json({
        success: true,
        response: interaction.output_text || 'No response generated.',
        model: 'gemini-helium'
      });
    } catch (err: any) {
      console.error('Gemini diagnostic error:', err);
      res.status(500).json({ error: err.message || 'AI diagnostic analysis failed' });
    }
  });

  // 5. Simulated OIDC / OAuth2 Login & Token Inspection
  app.post('/api/auth/oidc/token', (req, res) => {
    const { code, clientId } = req.body;
    const mockToken = 'luminax_oidc_' + Buffer.from(Math.random().toString()).toString('base64').substring(0, 24);
    res.json({
      access_token: mockToken,
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: 'eyJhbGciOiJSUzI1NiIsImtpZCI6Imx1bWluYXgtb2lkYy1zaWduZWQifQ.' + Buffer.from(JSON.stringify({
        sub: 'dev_engineer_01',
        email: 'engineer@luminax.local',
        name: 'Luminax Resilience Operator',
        iss: 'https://auth.luminax.local/oidc',
        aud: clientId || 'luminax_console_client'
      })).toString('base64'),
      scope: 'openid profile email dev:diagnostics'
    });
  });

  // Setup Vite middleware for frontend integration in development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Luminax Diagnostic Engine running on port ${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
