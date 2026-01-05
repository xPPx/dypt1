import fs from 'fs';
import path from 'path';
import { Readable } from 'stream';
import { resolveLocalSoundPath } from '@/ai/tts/local-sounds';

const contentTypes: Record<string, string> = {
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path: pathSegments } = await params;
  const relativePath = pathSegments?.join('/') ?? '';
  if (!relativePath) {
    return new Response('Not found', { status: 404 });
  }

  let absolutePath: string;
  try {
    absolutePath = await resolveLocalSoundPath(relativePath);
  } catch {
    return new Response('Not found', { status: 404 });
  }

  try {
    const stat = await fs.promises.stat(absolutePath);
    const stream = fs.createReadStream(absolutePath);
    const extension = path.extname(absolutePath).toLowerCase();
    const contentType = contentTypes[extension] ?? 'application/octet-stream';

    return new Response(Readable.toWeb(stream), {
      headers: {
        'Content-Type': contentType,
        'Content-Length': stat.size.toString(),
      },
    });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
