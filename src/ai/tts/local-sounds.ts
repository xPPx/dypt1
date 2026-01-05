'use server';

import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export type LocalSoundMetadata = {
  cardId: string;
  cardName?: string;
  phrase: string;
  toneId: string;
  sliders: Record<string, number>;
};

export type LocalSoundIndexEntry = {
  localPath: string;
  metadata: LocalSoundMetadata;
  createdAt: string;
};

const LOCAL_SOUNDS_ROOT =
  process.env.LOCAL_SOUNDS_DIR ?? path.resolve(process.cwd(), 'local_sounds');
const LOCAL_SOUNDS_INDEX =
  process.env.LOCAL_SOUNDS_INDEX ?? path.resolve(LOCAL_SOUNDS_ROOT, 'index.json');

const sliderOrder = [
  'saltLevel',
  'goblinicity',
  'triggerPanic',
  'edgelord',
  'fourthWallBreak',
  'sarcasm',
  'mythicRarityEgo',
  'ancientLore',
  'dadJoke',
  'drunkenDwarf',
];

const sliderAbbreviations: Record<string, string> = {
  saltLevel: 'salt',
  goblinicity: 'gob',
  triggerPanic: 'panic',
  edgelord: 'edge',
  fourthWallBreak: 'wall',
  sarcasm: 'sar',
  mythicRarityEgo: 'ego',
  ancientLore: 'lore',
  dadJoke: 'dad',
  drunkenDwarf: 'dwarf',
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\x00-\x7F]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function formatSliderSegment(sliders: Record<string, number>) {
  return sliderOrder
    .map((key) => {
      const rawValue = sliders[key] ?? 0;
      const value = Math.max(0, Math.min(5, Number(rawValue) || 0));
      const label = sliderAbbreviations[key] ?? key;
      return `${label}${value}`;
    })
    .join('_');
}

function buildRelativePath(metadata: LocalSoundMetadata, instanceId: string) {
  const toneSegment = `tone_${slugify(metadata.toneId) || 'unknown'}`;
  const cardSegment = `${slugify(metadata.cardName ?? metadata.cardId) || 'card'}_${metadata.cardId.slice(0, 8)}`;
  const sliderSegment = formatSliderSegment(metadata.sliders);
  const phraseHash = crypto
    .createHash('sha1')
    .update(metadata.phrase)
    .digest('hex')
    .slice(0, 8);
  const fileName = `${sliderSegment}_${phraseHash}_${instanceId}.wav`;
  return path.posix.join(toneSegment, cardSegment, fileName);
}

function toAbsolutePath(relativePath: string) {
  const cleaned = relativePath.replace(/\\/g, '/');
  const absolute = path.resolve(LOCAL_SOUNDS_ROOT, ...cleaned.split('/'));
  const root = path.resolve(LOCAL_SOUNDS_ROOT);
  if (!absolute.startsWith(root + path.sep) && absolute !== root) {
    throw new Error('Invalid local sound path.');
  }
  return absolute;
}

function toLocalUrl(relativePath: string) {
  return `/api/local-sounds/${relativePath
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
}

async function writeLocalFile(buffer: Buffer, metadata: LocalSoundMetadata) {
  const instanceId = crypto.randomBytes(4).toString('hex');
  const relativePath = buildRelativePath(metadata, instanceId);
  const absolutePath = toAbsolutePath(relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, buffer);
  await upsertIndexEntry({
    localPath: relativePath,
    metadata,
    createdAt: new Date().toISOString(),
  });
  return {
    localPath: relativePath,
    localUrl: toLocalUrl(relativePath),
  };
}

export async function saveLocalSoundFromBase64({
  base64,
  metadata,
}: {
  base64: string;
  metadata: LocalSoundMetadata;
}) {
  const buffer = Buffer.from(base64, 'base64');
  return writeLocalFile(buffer, metadata);
}

export async function saveLocalSoundFromUrl({
  url,
  metadata,
}: {
  url: string;
  metadata: LocalSoundMetadata;
}) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch audio (${response.status}).`);
  }
  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  return writeLocalFile(buffer, metadata);
}

export async function deleteLocalSound(relativePath: string) {
  if (!relativePath) {
    return { deleted: false, error: 'missing_path' };
  }
  await removeIndexEntry(relativePath);
  try {
    const absolutePath = toAbsolutePath(relativePath);
    await fs.unlink(absolutePath);
    return { deleted: true };
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      return { deleted: false, error: 'not_found' };
    }
    return { deleted: false, error: 'delete_failed' };
  }
}

export async function resolveLocalSoundPath(relativePath: string) {
  return toAbsolutePath(relativePath);
}

export async function listLocalSoundsForCard(cardId: string) {
  if (!cardId) {
    return [];
  }
  const index = await readIndex();
  const matches = index.filter((entry) => entry.metadata.cardId === cardId);
  const results: Array<LocalSoundIndexEntry & { localUrl: string }> = [];
  const missing: string[] = [];

  for (const entry of matches) {
    try {
      await fs.stat(toAbsolutePath(entry.localPath));
      results.push({ ...entry, localUrl: toLocalUrl(entry.localPath) });
    } catch {
      missing.push(entry.localPath);
    }
  }

  if (missing.length > 0) {
    await removeIndexEntries(missing);
  }

  results.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return results;
}

async function readIndex(): Promise<LocalSoundIndexEntry[]> {
  try {
    const raw = await fs.readFile(LOCAL_SOUNDS_INDEX, 'utf8');
    const parsed = JSON.parse(raw) as { sounds?: LocalSoundIndexEntry[] };
    return Array.isArray(parsed?.sounds) ? parsed.sounds : [];
  } catch (error: any) {
    if (error?.code === 'ENOENT') {
      return [];
    }
    console.warn('Failed to read local sounds index.', error);
    return [];
  }
}

async function writeIndex(entries: LocalSoundIndexEntry[]) {
  await fs.mkdir(path.dirname(LOCAL_SOUNDS_INDEX), { recursive: true });
  const payload = JSON.stringify({ sounds: entries }, null, 2);
  await fs.writeFile(LOCAL_SOUNDS_INDEX, payload, 'utf8');
}

async function upsertIndexEntry(entry: LocalSoundIndexEntry) {
  const index = await readIndex();
  const filtered = index.filter((sound) => sound.localPath !== entry.localPath);
  filtered.unshift(entry);
  await writeIndex(filtered);
}

async function removeIndexEntry(relativePath: string) {
  if (!relativePath) return;
  const index = await readIndex();
  const filtered = index.filter((sound) => sound.localPath !== relativePath);
  if (filtered.length === index.length) return;
  await writeIndex(filtered);
}

async function removeIndexEntries(paths: string[]) {
  if (paths.length === 0) return;
  const toRemove = new Set(paths);
  const index = await readIndex();
  const filtered = index.filter((sound) => !toRemove.has(sound.localPath));
  if (filtered.length === index.length) return;
  await writeIndex(filtered);
}
