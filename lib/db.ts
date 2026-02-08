import Dexie, { Table } from "dexie";

export type EntityType = "npc" | "location" | "faction" | "asset";

export type Campaign = {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
};

export type Entity = {
  id: string;
  campaignId: string;
  type: EntityType;
  name: string;
  tags: string[];
  notes: string;
  data: Record<string, any>; // modules will add fields later
  createdAt: number;
  updatedAt: number;
};

export type Session = {
  id: string;
  campaignId: string;
  number: number;      // session number
  date: string;        // YYYY-MM-DD (simple)
  title: string;
  notes: string;       // session notes
  createdAt: number;
  updatedAt: number;
};

export type SessionLink = {
  id: string;
  campaignId: string;
  sessionId: string;
  entityId: string;
  note: string;        // optional: "met at the bar", "fought in docking bay"
  createdAt: number;
};

export type ModuleManifest = {
  id: string;               // stable id, e.g. "traveller-core-fields"
  name: string;             // display name
  version: string;          // "1.0.0"
  description?: string;
  author?: string;

  // Schema-only: fields added to entity types
  schema: {
    npc?: ModuleField[];
    location?: ModuleField[];
    faction?: ModuleField[];
    asset?: ModuleField[];
  };

  // Optional: create counters when enabling (still schema/data only)
  counters?: Array<{ name: string; value?: number; max?: number; notes?: string }>;
};

export type ModuleField =
  | { key: string; label: string; type: "text"; placeholder?: string; default?: string }
  | { key: string; label: string; type: "number"; min?: number; max?: number; default?: number }
  | { key: string; label: string; type: "textarea"; placeholder?: string; default?: string }
  | { key: string; label: string; type: "select"; options: string[]; default?: string };

export type InstalledModule = {
  id: string;              // internal uuid
  manifestId: string;      // manifest.id
  name: string;
  version: string;
  manifest: ModuleManifest;
  createdAt: number;
  updatedAt: number;
};

export type CampaignModule = {
  id: string;              // internal uuid
  campaignId: string;
  manifestId: string;      // manifest.id
  enabled: boolean;
  enabledAt?: number;
};

export const makeInstalledModule = (manifest: ModuleManifest): InstalledModule => {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    manifestId: manifest.id,
    name: manifest.name,
    version: manifest.version,
    manifest,
    createdAt: now,
    updatedAt: now,
  };
};

export const makeCampaignModule = (campaignId: string, manifestId: string): CampaignModule => {
  return {
    id: crypto.randomUUID(),
    campaignId,
    manifestId,
    enabled: false,
  };
};


function uid() {
  return crypto.randomUUID();
}

export const makeCampaign = (name: string): Campaign => {
  const now = Date.now();
  return { id: uid(), name, createdAt: now, updatedAt: now };
};

export const makeEntity = (campaignId: string, type: EntityType, name: string): Entity => {
  const now = Date.now();
  return {
    id: uid(),
    campaignId,
    type,
    name,
    tags: [],
    notes: "",
    data: {},
    createdAt: now,
    updatedAt: now,
  };
};

export const makeSession = (campaignId: string, number: number): Session => {
  const now = Date.now();
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");

  return {
    id: uid(),
    campaignId,
    number,
    date: `${yyyy}-${mm}-${dd}`,
    title: `Session ${number}`,
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
};

export const makeSessionLink = (campaignId: string, sessionId: string, entityId: string): SessionLink => {
  return {
    id: uid(),
    campaignId,
    sessionId,
    entityId,
    note: "",
    createdAt: Date.now(),
  };
};

export type Counter = {
  id: string;
  campaignId: string;
  name: string;
  value: number;
  max?: number;        // optional, for clocks
  notes: string;
  createdAt: number;
  updatedAt: number;
};

export const makeCounter = (campaignId: string, name: string): Counter => {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    campaignId,
    name,
    value: 0,
    notes: "",
    createdAt: now,
    updatedAt: now,
  };
};


class CampaignConsoleDB extends Dexie {
  campaigns!: Table<Campaign, string>;
  entities!: Table<Entity, string>;
  sessions!: Table<Session, string>;
  sessionLinks!: Table<SessionLink, string>;
  counters!: Table<Counter, string>;
  modules!: Table<InstalledModule, string>;
  campaignModules!: Table<CampaignModule, string>;


  constructor() {
    super("campaign-console-db");

    // v1 (old)
    this.version(1).stores({
      campaigns: "id, name, createdAt, updatedAt",
      entities: "id, campaignId, type, name, createdAt, updatedAt, *tags",
    });

    // v2 (new)
    this.version(2).stores({
      campaigns: "id, name, createdAt, updatedAt",
      entities: "id, campaignId, type, name, createdAt, updatedAt, *tags",
      sessions: "id, campaignId, number, date, updatedAt",
      sessionLinks: "id, campaignId, sessionId, entityId, createdAt",
    });

    // v3 — counters
    this.version(3).stores({
      campaigns: "id, name, createdAt, updatedAt",
      entities: "id, campaignId, type, name, createdAt, updatedAt, *tags",
      sessions: "id, campaignId, number, date, updatedAt",
      sessionLinks: "id, campaignId, sessionId, entityId, createdAt",
      counters: "id, campaignId, name, updatedAt",
    });

    // v4 — modules
    this.version(4).stores({
     campaigns: "id, name, createdAt, updatedAt",
     entities: "id, campaignId, type, name, createdAt, updatedAt, *tags",
     sessions: "id, campaignId, number, date, updatedAt",
     sessionLinks: "id, campaignId, sessionId, entityId, createdAt",
     counters: "id, campaignId, name, updatedAt",
     modules: "id, manifestId, name, version, updatedAt",
     campaignModules: "id, campaignId, manifestId, enabled",
});


  }
}

export const db = new CampaignConsoleDB();
