import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { Injectable } from '@nestjs/common';
import type { CandidateProfile, TailoredVersion } from '@rolecraft/shared';

interface StoreData {
  profile: CandidateProfile | null;
  versions: TailoredVersion[];
}

const DEFAULT_STORE: StoreData = {
  profile: null,
  versions: [],
};

@Injectable()
export class StorageService {
  private readonly storePath: string;

  constructor() {
    this.storePath = resolve(__dirname, '..', '..', 'data', 'store.json');
    this.ensureStore();
  }

  private ensureStore(): void {
    const dir = dirname(this.storePath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    if (!existsSync(this.storePath)) {
      writeFileSync(this.storePath, JSON.stringify(DEFAULT_STORE, null, 2), 'utf8');
    }
  }

  private readStore(): StoreData {
    this.ensureStore();
    try {
      const raw = readFileSync(this.storePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreData>;
      return {
        profile: parsed.profile ?? null,
        versions: Array.isArray(parsed.versions) ? parsed.versions : [],
      };
    } catch {
      return { ...DEFAULT_STORE };
    }
  }

  private writeStore(data: StoreData): void {
    this.ensureStore();
    writeFileSync(this.storePath, JSON.stringify(data, null, 2), 'utf8');
  }

  getProfile(): CandidateProfile | null {
    return this.readStore().profile;
  }

  saveProfile(profile: CandidateProfile): CandidateProfile {
    const store = this.readStore();
    store.profile = profile;
    this.writeStore(store);
    return profile;
  }

  getVersions(): TailoredVersion[] {
    return this.readStore().versions;
  }

  addVersion(version: TailoredVersion): TailoredVersion {
    const store = this.readStore();
    store.versions = [version, ...store.versions].slice(0, 50);
    this.writeStore(store);
    return version;
  }

  deleteVersion(id: string): boolean {
    const store = this.readStore();
    const initialLength = store.versions.length;
    store.versions = store.versions.filter((item) => item.id !== id);
    if (store.versions.length === initialLength) {
      return false;
    }
    this.writeStore(store);
    return true;
  }
}
