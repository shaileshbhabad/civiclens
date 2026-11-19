import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import readline from 'readline';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_PATH = path.resolve(__dirname, '../../models/civiclens_model.pt');
const WORKER_SCRIPT = path.resolve(__dirname, '../../scripts/visionWorker.py');

/**
 * CivicLens Local Vision Service (Phase 1 Stabilized)
 * Manages a persistent background Python worker process.
 * Eliminates the 37.7s cold-spawn timeout trap by keeping PyTorch warm in memory.
 */
class LocalVisionService {
  constructor() {
    this.workerProcess = null;
    this.isReady = false;
    this.isStarting = false;
    this.autoRestartEnabled = true;
    this.restartTimer = null;
    this.pendingRequests = new Map(); // reqId -> { resolve, reject, timer }
    this.modelAvailable = fs.existsSync(MODEL_PATH);
    this.requestCounter = 0;

    if (this.modelAvailable) {
      this.initWorker();
    } else {
      console.warn(`[LocalVisionService] Model weights not found at: ${MODEL_PATH}`);
    }

    // Graceful process cleanup
    process.on('exit', () => this.terminateWorker());
    process.on('SIGINT', () => { this.terminateWorker(); process.exit(); });
    process.on('SIGTERM', () => { this.terminateWorker(); process.exit(); });
  }

  /**
   * Initialize or restart the persistent Python vision worker
   */
  initWorker() {
    if (!this.modelAvailable || this.isStarting || this.workerProcess) return;

    this.isStarting = true;
    this.isReady = false;

    try {
      console.log('[LocalVisionService] Initializing persistent PyTorch vision worker in background...');
      const py = spawn('python', ['-u', WORKER_SCRIPT], {
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true
      });

      this.workerProcess = py;

      py.stdin.on('error', (err) => {
        // Swallow EPIPE / EOF errors if worker process terminates during write
        console.warn('[LocalVisionService] Worker stdin stream error:', err.message);
      });

      const rl = readline.createInterface({ input: py.stdout });

      rl.on('line', (line) => {
        try {
          const msg = JSON.parse(line.trim());
          if (msg.status === 'READY') {
            this.isReady = true;
            this.isStarting = false;
            console.log(`[LocalVisionService] Persistent PyTorch vision worker is warm and READY (${msg.architecture}).`);
            return;
          }

          if (msg.id && this.pendingRequests.has(msg.id)) {
            const { resolve, timer } = this.pendingRequests.get(msg.id);
            clearTimeout(timer);
            this.pendingRequests.delete(msg.id);
            if (msg.error) {
              resolve(null);
            } else {
              resolve(msg);
            }
          }
        } catch (e) {
          console.warn('[LocalVisionService] Worker stdout parse error:', e.message);
        }
      });

      py.stderr.on('data', (d) => {
        const text = d.toString().trim();
        if (text.startsWith('[VisionWorker]')) {
          console.log(text);
        }
      });

      py.on('close', (code) => {
        console.warn(`[LocalVisionService] Worker process exited with code ${code}.`);
        this.cleanupState();
        // Auto-restart after 5 second delay if enabled and model file exists
        if (this.autoRestartEnabled && fs.existsSync(MODEL_PATH)) {
          this.restartTimer = setTimeout(() => {
            this.initWorker();
          }, 5000);
        }
      });

      py.on('error', (err) => {
        console.warn('[LocalVisionService] Worker spawn error:', err.message);
        this.cleanupState();
      });

    } catch (err) {
      console.warn('[LocalVisionService] Failed to start worker:', err.message);
      this.cleanupState();
    }
  }

  cleanupState() {
    this.isReady = false;
    this.isStarting = false;
    this.workerProcess = null;
    // Reject all pending requests
    for (const [id, { resolve, timer }] of this.pendingRequests.entries()) {
      clearTimeout(timer);
      resolve(null);
    }
    this.pendingRequests.clear();
  }

  terminateWorker() {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.workerProcess) {
      try {
        this.workerProcess.kill();
      } catch (e) {
        // ignore
      }
      this.workerProcess = null;
    }
    this.cleanupState();
  }

  /**
   * Controlled worker restart helper (for recovery and automated testing)
   * @param {number} waitTimeoutMs
   * @returns {Promise<boolean>}
   */
  async restartWorker(waitTimeoutMs = 25000) {
    this.terminateWorker();
    this.initWorker();
    const startTime = Date.now();
    while (!this.isReady && Date.now() - startTime < waitTimeoutMs) {
      await new Promise(r => setTimeout(r, 200));
    }
    return this.isReady;
  }

  /**
   * Await worker readiness if still starting up
   * @param {number} timeoutMs
   * @returns {Promise<boolean>}
   */
  async waitUntilReady(timeoutMs = 15000) {
    const start = Date.now();
    while (!this.isReady && (Date.now() - start < timeoutMs)) {
      await new Promise(r => setTimeout(r, 100));
    }
    return this.isReady;
  }

  /**
   * Run local inference on an image payload (Data URL, buffer, or file path)
   * Non-blocking: if worker is still warming up, fails fast (<5ms) rather than stalling.
   * @param {string|Buffer} imagePayload
   * @returns {Promise<Object|null>}
   */
  async predict(imagePayload) {
    if (!this.modelAvailable) return null;

    // Fast-fail if worker is not yet warm to prevent blocking complaint submission
    if (!this.isReady || !this.workerProcess) {
      if (!this.isStarting) {
        this.initWorker();
      }
      console.log('[LocalVisionService] Worker warming up in background. Passing request gracefully to cloud/heuristic.');
      return null;
    }

    const reqId = `req_${Date.now()}_${++this.requestCounter}`;

    let reqBody = { id: reqId };
    if (typeof imagePayload === 'string') {
      if (imagePayload.startsWith('data:image/')) {
        reqBody.image_base64 = imagePayload;
      } else if (fs.existsSync(imagePayload)) {
        reqBody.image_path = imagePayload;
      }
    } else if (Buffer.isBuffer(imagePayload)) {
      reqBody.image_base64 = imagePayload.toString('base64');
    }

    if (!reqBody.image_base64 && !reqBody.image_path) {
      return null;
    }

    return new Promise((resolve) => {
      // 3.5 second timeout guard for warm inference (typical warm run is ~50-150ms)
      const timer = setTimeout(() => {
        if (this.pendingRequests.has(reqId)) {
          this.pendingRequests.delete(reqId);
          console.warn(`[LocalVisionService] Inference request ${reqId} timed out.`);
          resolve(null);
        }
      }, 3500);

      this.pendingRequests.set(reqId, { resolve, timer });

      try {
        this.workerProcess.stdin.write(JSON.stringify(reqBody) + '\n');
      } catch (err) {
        clearTimeout(timer);
        this.pendingRequests.delete(reqId);
        console.warn('[LocalVisionService] Failed to write to worker stdin:', err.message);
        resolve(null);
      }
    });
  }

  /**
   * Health and capability status
   */
  getStatus() {
    return {
      available: this.modelAvailable,
      ready: this.isReady,
      starting: this.isStarting,
      modelPath: MODEL_PATH,
      supportedClasses: ['pothole', 'garbage'],
      modelValidationAccuracy: '91.66%'
    };
  }
}

export const localVisionService = new LocalVisionService();
export default localVisionService;
