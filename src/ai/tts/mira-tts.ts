import { spawn, ChildProcessWithoutNullStreams } from 'child_process';
import fs from 'fs';
import path from 'path';
import { TONE_OPTIONS, ToneId } from '@/lib/tts/tones';

type MiraRequest = {
  text: string;
  referencePath: string;
};

type PendingRequest = {
  resolve: (audioBase64: string) => void;
  reject: (error: Error) => void;
  timeout: NodeJS.Timeout;
};

const toneOptionsById = new Map(TONE_OPTIONS.map((option) => [option.id, option]));
const defaultTimeoutMs = 120000;

class MiraTtsWorker {
  private process: ChildProcessWithoutNullStreams | null = null;
  private buffer = '';
  private nextId = 1;
  private pending = new Map<number, PendingRequest>();

  async synthesize({ text, referencePath }: MiraRequest): Promise<string> {
    if (!text.trim()) {
      throw new Error('Mira-TTS requires non-empty text.');
    }

    this.ensureProcess();

    const id = this.nextId++;
    const timeoutMs = Number(process.env.MIRA_TTS_TIMEOUT_MS ?? defaultTimeoutMs);

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Mira-TTS timed out while generating audio.'));
      }, timeoutMs);

      this.pending.set(id, { resolve, reject, timeout });
      const payload = JSON.stringify({ id, text, reference_path: referencePath });
      this.process?.stdin.write(`${payload}\n`, 'utf8', (error) => {
        if (error) {
          clearTimeout(timeout);
          this.pending.delete(id);
          reject(error);
        }
      });
    });
  }

  private ensureProcess() {
    if (this.process && !this.process.killed) {
      return;
    }

    const workerScript = resolveWorkerScriptPath();
    const pythonExecutable = process.env.MIRA_TTS_PYTHON ?? 'python';

    this.process = spawn(pythonExecutable, [workerScript], {
      stdio: ['pipe', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
    });

    this.process.stdout.on('data', (data) => this.handleStdout(data));
    this.process.stderr.on('data', (data) => {
      console.error(`Mira-TTS worker stderr: ${data.toString()}`);
    });
    this.process.on('exit', (code) => {
      this.handleExit(new Error(`Mira-TTS worker exited with code ${code}.`));
    });
    this.process.on('error', (error) => {
      this.handleExit(error);
    });
  }

  private handleStdout(data: Buffer) {
    this.buffer += data.toString('utf8');
    let newlineIndex = this.buffer.indexOf('\n');
    while (newlineIndex >= 0) {
      const line = this.buffer.slice(0, newlineIndex).trim();
      this.buffer = this.buffer.slice(newlineIndex + 1);
      if (line) {
        this.handleResponseLine(line);
      }
      newlineIndex = this.buffer.indexOf('\n');
    }
  }

  private handleResponseLine(line: string) {
    const start = line.indexOf('{');
    const end = line.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
      return;
    }
    const jsonText = line.slice(start, end + 1);
    try {
      const message = JSON.parse(jsonText) as {
        id?: number;
        audio_base64?: string;
        error?: string;
      };
      if (!message.id) {
        return;
      }
      const pending = this.pending.get(message.id);
      if (!pending) {
        return;
      }
      clearTimeout(pending.timeout);
      this.pending.delete(message.id);
      if (message.error) {
        pending.reject(new Error(message.error));
        return;
      }
      if (!message.audio_base64) {
        pending.reject(new Error('Mira-TTS returned no audio payload.'));
        return;
      }
      pending.resolve(message.audio_base64);
    } catch (error) {
      console.error('Failed to parse Mira-TTS worker response.', error);
    }
  }

  private handleExit(error: Error) {
    const pendingRequests = Array.from(this.pending.values());
    this.pending.clear();
    pendingRequests.forEach((pending) => {
      clearTimeout(pending.timeout);
      pending.reject(error);
    });
    this.process = null;
  }
}

declare global {
  // eslint-disable-next-line no-var
  var miraTtsWorker: MiraTtsWorker | undefined;
}

const worker = globalThis.miraTtsWorker ?? new MiraTtsWorker();
if (!globalThis.miraTtsWorker) {
  globalThis.miraTtsWorker = worker;
}

export async function synthesizeWithMira({
  text,
  toneId,
}: {
  text: string;
  toneId: ToneId;
}): Promise<string> {
  const samplePath = resolveToneSamplePath(toneId);
  const cleanedText = sanitizeTtsText(text);
  return worker.synthesize({ text: cleanedText, referencePath: samplePath });
}

function resolveWorkerScriptPath(): string {
  const workerPath =
    process.env.MIRA_TTS_WORKER_PATH ??
    path.resolve(process.cwd(), 'scripts', 'mira_tts_worker.py');
  if (!fs.existsSync(workerPath)) {
    throw new Error(`Mira-TTS worker script not found at ${workerPath}.`);
  }
  return workerPath;
}

function resolveToneSamplePath(toneId: ToneId): string {
  const option = toneOptionsById.get(toneId);
  if (!option) {
    throw new Error(`Unknown tone sample "${toneId}".`);
  }
  const sampleDir =
    process.env.MIRA_TTS_SAMPLE_DIR ?? path.resolve(process.cwd(), 'assets', 'tts_samples');
  const samplePath = path.resolve(sampleDir, option.sampleFile);
  if (!fs.existsSync(samplePath)) {
    throw new Error(
      `Missing tone sample file at ${samplePath}. Add ${option.sampleFile} to ${sampleDir}.`
    );
  }
  return samplePath;
}

function sanitizeTtsText(text: string) {
  return text
    .replace(/\{(\d+)\}/g, '$1 mana')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
