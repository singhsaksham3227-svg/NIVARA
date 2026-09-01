// =============================================================================
// ClaimLens Real AI Server Plugin for Vite
// Secure Server-Side Endpoint Handling for Groq Multi-Modal Inference
// ZERO HARDCODED MODELS: All model lists and selections queried dynamically
// =============================================================================

import type { Plugin } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getAvailableModels,
  executeReceiptOcr,
  executeDamageAnalysis,
  executeClaimCrossExamination,
  callGroqChat,
  ModelInfo,
} from './src/services/ai/groqService';

// In-memory runtime session state
let sessionApiKey = process.env.GROQ_API_KEY || '';
let sessionModel: string | null = process.env.GROQ_MODEL || null;
let sessionVisionModel: string | null = process.env.GROQ_VISION_MODEL || null;
let cachedModels: ModelInfo[] = [];

// Try loading from .env files if not already set
function loadEnvKeys() {
  if (sessionApiKey) return;

  const envPaths = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '.env.local'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(process.cwd(), '../../.env.local'),
  ];

  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        const lines = content.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith('#') || !trimmed.includes('=')) continue;
          const [k, ...v] = trimmed.split('=');
          const val = v.join('=').trim().replace(/^["']|["']$/g, '');
          if (k.trim() === 'GROQ_API_KEY' && val) sessionApiKey = val;
          if (k.trim() === 'GROQ_MODEL' && val) sessionModel = val;
          if (k.trim() === 'GROQ_VISION_MODEL' && val) sessionVisionModel = val;
        }
        if (sessionApiKey) break;
      } catch {
        // ignore read error
      }
    }
  }
}

loadEnvKeys();

function parseBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

function sendJson(res: ServerResponse, status: number, data: any) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

export function claimLensAiPlugin(): Plugin {
  return {
    name: 'claimlens-ai-backend',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0];

        // 1. GET /api/ai/status
        if (req.method === 'GET' && url === '/api/ai/status') {
          loadEnvKeys();
          const configured = Boolean(sessionApiKey && sessionApiKey.trim().length > 5);
          return sendJson(res, 200, {
            configured,
            provider: 'groq',
            model: sessionModel,
            visionModel: sessionVisionModel,
            status: configured ? 'CONNECTED' : 'NOT_CONFIGURED',
            maskedKey: configured ? `${sessionApiKey.slice(0, 4)}••••••••${sessionApiKey.slice(-4)}` : null,
            availableModelsCount: cachedModels.length,
          });
        }

        // 2. GET /api/ai/models - Return live models using active key
        if (req.method === 'GET' && url === '/api/ai/models') {
          loadEnvKeys();
          if (!sessionApiKey) {
            return sendJson(res, 200, {
              success: false,
              error: 'GROQ_API_KEY_MISSING',
              message: 'No API key configured. Enter a valid key to discover available models.',
              models: [],
            });
          }

          try {
            const models = await getAvailableModels(sessionApiKey);
            cachedModels = models;

            // Automatically pick the first available matching model if not already set
            if (!sessionModel && models.length > 0) {
              const textCandidate = models.find((m) => m.capabilities.supportsText && !m.capabilities.supportsVision) || models[0];
              sessionModel = textCandidate.id;
            }
            if (!sessionVisionModel && models.length > 0) {
              const preferred = models.find((m) => m.isPreferredQwen);
              const visionCandidate = preferred || models.find((m) => m.capabilities.supportsVision);
              sessionVisionModel = visionCandidate ? visionCandidate.id : null;
            }

            return sendJson(res, 200, {
              success: true,
              models,
              selectedModel: sessionModel,
              selectedVisionModel: sessionVisionModel,
              qwenAvailable: Boolean(models.some((m) => m.isPreferredQwen)),
            });
          } catch (err: any) {
            return sendJson(res, 400, {
              success: false,
              error: 'Unable to retrieve available models',
              message: err.message || 'Failed to query models from provider.',
              models: [],
            });
          }
        }

        // 3. POST /api/ai/models/fetch - Test a specific API key & return its live models
        if (req.method === 'POST' && url === '/api/ai/models/fetch') {
          try {
            const body = await parseBody(req);
            const keyToTest = body.apiKey || sessionApiKey;
            if (!keyToTest || !keyToTest.trim()) {
              return sendJson(res, 400, {
                success: false,
                error: 'Unable to retrieve available models',
                message: 'No API key provided.',
              });
            }

            const models = await getAvailableModels(keyToTest.trim());
            cachedModels = models;

            return sendJson(res, 200, {
              success: true,
              models,
            });
          } catch (err: any) {
            return sendJson(res, 400, {
              success: false,
              error: 'Unable to retrieve available models',
              message: err.message,
            });
          }
        }

        // 4. POST /api/ai/configure - Save API key and selected model IDs
        if (req.method === 'POST' && url === '/api/ai/configure') {
          try {
            const body = await parseBody(req);

            if (body.apiKey !== undefined) {
              const trimmed = body.apiKey.trim();
              if (trimmed) {
                // Validate key by fetching models from provider
                const models = await getAvailableModels(trimmed);
                cachedModels = models;
                sessionApiKey = trimmed;
              } else {
                sessionApiKey = '';
                sessionModel = null;
                sessionVisionModel = null;
                cachedModels = [];
                return sendJson(res, 200, {
                  success: true,
                  configured: false,
                  model: null,
                  visionModel: null,
                  maskedKey: null,
                });
              }
            }

            if (body.model) {
              sessionModel = body.model.trim();
            }
            if (body.visionModel !== undefined) {
              sessionVisionModel = body.visionModel ? body.visionModel.trim() : null;
            }

            const configured = Boolean(sessionApiKey && sessionApiKey.length > 5);
            return sendJson(res, 200, {
              success: true,
              configured,
              model: sessionModel,
              visionModel: sessionVisionModel,
              maskedKey: configured ? `${sessionApiKey.slice(0, 4)}••••••••${sessionApiKey.slice(-4)}` : null,
            });
          } catch (err: any) {
            return sendJson(res, 400, {
              success: false,
              error: 'Unable to retrieve available models',
              message: err.message,
            });
          }
        }

        // 5. POST /api/ai/test-connection
        if (req.method === 'POST' && url === '/api/ai/test-connection') {
          try {
            const body = await parseBody(req);
            const keyToTest = body.apiKey || sessionApiKey;
            const modelToTest = body.model || sessionModel;

            if (!keyToTest) {
              return sendJson(res, 400, {
                success: false,
                error: 'Unable to test connection',
                message: 'No API key provided.',
              });
            }
            if (!modelToTest) {
              return sendJson(res, 400, {
                success: false,
                error: 'Unable to test connection',
                message: 'No model selected. Fetch and select an available model first.',
              });
            }

            const testResult = await callGroqChat(
              keyToTest,
              modelToTest,
              [
                { role: 'system', content: 'You are a test ping agent. Return JSON.' },
                { role: 'user', content: 'Confirm connection health: return {"status":"HEALTHY","latencyMs":42}' },
              ],
              0.1,
              10000
            );

            return sendJson(res, 200, { success: true, ping: testResult, modelUsed: modelToTest });
          } catch (err: any) {
            return sendJson(res, 500, {
              success: false,
              error: 'Connection test failed',
              message: err.message,
            });
          }
        }

        // 6. POST /api/ai/analyze-receipt
        if (req.method === 'POST' && url === '/api/ai/analyze-receipt') {
          try {
            loadEnvKeys();
            if (!sessionApiKey) {
              return sendJson(res, 400, {
                success: false,
                error: 'GROQ_API_KEY_MISSING',
                message: 'Groq API key is not configured. Please configure an API key in Settings.',
              });
            }

            const body = await parseBody(req);
            const { fileContent, isImage, model: requestedModel } = body;
            if (!fileContent) {
              return sendJson(res, 400, { success: false, error: 'Missing fileContent in request payload.' });
            }

            const activeVisionModel = requestedModel || sessionVisionModel;
            if (!activeVisionModel) {
              return sendJson(res, 400, {
                success: false,
                error: 'NO_COMPATIBLE_VISION_MODEL',
                message: 'No vision-compatible model is currently selected. Please configure a vision model in AI Settings.',
              });
            }

            const ocr = await executeReceiptOcr(
              sessionApiKey,
              activeVisionModel,
              fileContent,
              isImage !== false
            );

            return sendJson(res, 200, { success: true, ocr, modelUsed: activeVisionModel });
          } catch (err: any) {
            return sendJson(res, 500, {
              success: false,
              error: 'OCR_ANALYSIS_FAILED',
              message: err.message,
            });
          }
        }

        // 7. POST /api/ai/analyze-image
        if (req.method === 'POST' && url === '/api/ai/analyze-image') {
          try {
            loadEnvKeys();
            if (!sessionApiKey) {
              return sendJson(res, 400, {
                success: false,
                error: 'GROQ_API_KEY_MISSING',
                message: 'Groq API key is not configured. Please configure an API key in Settings.',
              });
            }

            const body = await parseBody(req);
            const { imageBase64, model: requestedModel } = body;
            if (!imageBase64) {
              return sendJson(res, 400, { success: false, error: 'Missing imageBase64 in request payload.' });
            }

            const activeVisionModel = requestedModel || sessionVisionModel;
            if (!activeVisionModel) {
              return sendJson(res, 400, {
                success: false,
                error: 'NO_COMPATIBLE_VISION_MODEL',
                message: 'No vision-compatible model is currently selected. Please configure a vision model in AI Settings.',
              });
            }

            const analysis = await executeDamageAnalysis(
              sessionApiKey,
              activeVisionModel,
              imageBase64
            );

            return sendJson(res, 200, { success: true, analysis, modelUsed: activeVisionModel });
          } catch (err: any) {
            return sendJson(res, 500, {
              success: false,
              error: 'DAMAGE_ANALYSIS_FAILED',
              message: err.message,
            });
          }
        }

        // 8. POST /api/ai/analyze-claim
        if (req.method === 'POST' && url === '/api/ai/analyze-claim') {
          try {
            loadEnvKeys();
            if (!sessionApiKey) {
              return sendJson(res, 400, {
                success: false,
                error: 'GROQ_API_KEY_MISSING',
                message: 'Groq API key is not configured. Please configure an API key in Settings.',
              });
            }

            const body = await parseBody(req);
            const activeTextModel = body.model || sessionModel;
            if (!activeTextModel) {
              return sendJson(res, 400, {
                success: false,
                error: 'NO_TEXT_MODEL',
                message: 'No text reasoning model is currently selected. Please configure a model in AI Settings.',
              });
            }

            const synthesis = await executeClaimCrossExamination(
              sessionApiKey,
              activeTextModel,
              body
            );

            return sendJson(res, 200, { success: true, synthesis, modelUsed: activeTextModel });
          } catch (err: any) {
            return sendJson(res, 500, {
              success: false,
              error: 'CLAIM_CROSS_EXAM_FAILED',
              message: err.message,
            });
          }
        }

        next();
      });
    },
  };
}
