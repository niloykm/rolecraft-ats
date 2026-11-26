import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import type { CandidateProfile, TailoredVersion } from '@rolecraft/shared';

interface StoreData {
  profile: CandidateProfile | null;
  versions: TailoredVersion[];
}

const STORE_PATH = '/tmp/rolecraft-ats-store.json';

let memoryStore: StoreData = {
  profile: null,
  versions: [],
};

function readStore(): StoreData {
  try {
    if (!existsSync(STORE_PATH)) {
      return memoryStore;
    }
    const raw = readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    memoryStore = {
      profile: parsed.profile ?? null,
      versions: Array.isArray(parsed.versions) ? parsed.versions : [],
    };
    return memoryStore;
  } catch {
    return memoryStore;
  }
}

function writeStore(next: StoreData): void {
  memoryStore = next;
  try {
    const dir = dirname(STORE_PATH);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(STORE_PATH, JSON.stringify(next, null, 2), 'utf8');
  } catch {
    // keep in-memory store if filesystem write is unavailable
  }
}

export function getStoredProfile(): CandidateProfile | null {
  return readStore().profile;
}

export function saveStoredProfile(profile: CandidateProfile): CandidateProfile {
  const store = readStore();
  writeStore({ ...store, profile });
  return profile;
}

export function getStoredVersions(): TailoredVersion[] {
  return readStore().versions;
}

export function addStoredVersion(version: TailoredVersion): TailoredVersion {
  const store = readStore();
  const versions = [version, ...store.versions.filter((v) => v.id !== version.id)].slice(
    0,
    50
  );
  writeStore({ ...store, versions });
  return version;
}

export function deleteStoredVersion(id: string): boolean {
  const store = readStore();
  const next = store.versions.filter((item) => item.id !== id);
  if (next.length === store.versions.length) {
    return false;
  }
  writeStore({ ...store, versions: next });
  return true;
}
