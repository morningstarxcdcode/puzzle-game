import { openDB } from "idb";
import {
  clearPuzzleProgress,
  clearPuzzleProgressByMode,
  getAllPuzzleProgress,
  getDailyActivityByDate,
  getLatestPuzzleProgress,
  getPuzzleProgress,
  savePuzzleProgress,
  upsertDailyActivity
} from "../src/features/sync/db";
import type { ActivityRecord, PuzzleProgressSnapshotInput } from "../src/features/sync/types";

jest.mock("idb", () => ({
  openDB: jest.fn()
}));

type MockStoreState = {
  keyPath: string;
  indexes: Map<string, string>;
  records: Map<string, unknown>;
};

class MockIndex {
  constructor(
    private readonly store: MockStoreState,
    private readonly keyPath: string
  ) {}

  async get(value: unknown): Promise<unknown> {
    return Array.from(this.store.records.values()).find((row) => {
      const record = row as Record<string, unknown>;
      return record[this.keyPath] === value;
    });
  }

  async getAll(value?: unknown): Promise<unknown[]> {
    const rows = Array.from(this.store.records.values());
    if (value === undefined) {
      return rows;
    }

    return rows.filter((row) => {
      const record = row as Record<string, unknown>;
      return record[this.keyPath] === value;
    });
  }
}

class MockStoreHandle {
  constructor(private readonly store: MockStoreState) {}

  createIndex(name: string, keyPath: string): void {
    this.store.indexes.set(name, keyPath);
  }

  async get(key: string): Promise<unknown> {
    return this.store.records.get(key);
  }

  async put(value: unknown): Promise<string> {
    const record = value as Record<string, unknown>;
    const key = String(record[this.store.keyPath]);
    this.store.records.set(key, value);
    return key;
  }

  async getAll(): Promise<unknown[]> {
    return Array.from(this.store.records.values());
  }

  async delete(key: string): Promise<void> {
    this.store.records.delete(key);
  }

  index(name: string): MockIndex {
    const keyPath = this.store.indexes.get(name);
    if (!keyPath) {
      throw new Error(`Missing index ${name}`);
    }

    return new MockIndex(this.store, keyPath);
  }
}

class MockDatabase {
  private readonly stores = new Map<string, MockStoreState>();

  readonly objectStoreNames = {
    contains: (name: string): boolean => this.stores.has(name)
  };

  createObjectStore(name: string, options: { keyPath: string }): MockStoreHandle {
    const store: MockStoreState = {
      keyPath: options.keyPath,
      indexes: new Map<string, string>(),
      records: new Map<string, unknown>()
    };
    this.stores.set(name, store);
    return new MockStoreHandle(store);
  }

  private getStore(name: string): MockStoreHandle {
    const store = this.stores.get(name);
    if (!store) {
      throw new Error(`Missing store ${name}`);
    }

    return new MockStoreHandle(store);
  }

  async get(name: string, key: string): Promise<unknown> {
    return this.getStore(name).get(key);
  }

  async put(name: string, value: unknown): Promise<string> {
    return this.getStore(name).put(value);
  }

  async getAll(name: string): Promise<unknown[]> {
    return this.getStore(name).getAll();
  }

  async delete(name: string, key: string): Promise<void> {
    await this.getStore(name).delete(key);
  }

  transaction(name: string): { store: MockStoreHandle; done: Promise<void> } {
    return {
      store: this.getStore(name),
      done: Promise.resolve()
    };
  }
}

const mockedOpenDb = openDB as jest.MockedFunction<typeof openDB>;

const buildProgress = (overrides: Partial<PuzzleProgressSnapshotInput> = {}): PuzzleProgressSnapshotInput => ({
  id: "daily:2026-03-25",
  mode: "daily",
  puzzleId: "puzzle-daily",
  date: "2026-03-25",
  state: {
    board: {
      row0: ["yes", "no", "maybe"]
    }
  },
  timer: {
    elapsedMs: 42000
  },
  attempts: 2,
  hintUsed: true,
  difficulty: 2,
  seed: "seed-123",
  seedSignature: "sig-123",
  ...overrides
});

const buildActivity = (overrides: Partial<ActivityRecord> = {}): ActivityRecord => ({
  id: "daily-activity-1",
  date: "2026-03-25",
  mode: "daily",
  puzzleId: "puzzle-daily",
  solved: true,
  score: 132,
  timeTaken: 48,
  attempts: 1,
  hintUsed: false,
  difficulty: 2,
  synced: false,
  completedAt: "2026-03-25T08:00:00.000Z",
  isPerfect: true,
  achievementEvents: [],
  ...overrides
});

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date("2026-03-25T12:34:56.000Z"));

  const db = new MockDatabase();
  mockedOpenDb.mockImplementation(async (_name, _version, options) => {
    (options as { upgrade?: (database: MockDatabase) => void } | undefined)?.upgrade?.(db);
    return db as never;
  });
});

afterEach(() => {
  jest.useRealTimers();
  mockedOpenDb.mockReset();
});

describe("puzzle progress db helpers", () => {
  test("saves and restores puzzle progress snapshots with a generated timestamp", async () => {
    const saved = await savePuzzleProgress(buildProgress());
    const restored = await getPuzzleProgress(saved.id);

    expect(saved.updatedAt).toBe("2026-03-25T12:34:56.000Z");
    expect(restored).toEqual(saved);
  });

  test("lists the latest progress snapshots by mode and overall", async () => {
    const olderDaily = buildProgress({
      id: "daily:older",
      updatedAt: "2026-03-25T09:00:00.000Z"
    });
    const latestDaily = buildProgress({
      id: "daily:latest",
      updatedAt: "2026-03-25T11:00:00.000Z"
    });
    const sprint = buildProgress({
      id: "sprint:latest",
      mode: "sprint",
      puzzleId: "puzzle-sprint",
      timer: {
        remainingMs: 18000
      },
      updatedAt: "2026-03-25T12:00:00.000Z"
    });

    await savePuzzleProgress(olderDaily);
    await savePuzzleProgress(latestDaily);
    await savePuzzleProgress(sprint);

    expect((await getLatestPuzzleProgress("daily"))?.id).toBe("daily:latest");
    expect((await getLatestPuzzleProgress())?.id).toBe("sprint:latest");
    expect((await getAllPuzzleProgress()).map((item) => item.id)).toEqual([
      "sprint:latest",
      "daily:latest",
      "daily:older"
    ]);
  });

  test("clears progress snapshots without affecting stored daily activity", async () => {
    await savePuzzleProgress(buildProgress({ id: "daily:keep" }));
    await savePuzzleProgress(
      buildProgress({
        id: "practice:clear",
        mode: "practice",
        puzzleId: "puzzle-practice",
        timer: {
          elapsedMs: 9000
        }
      })
    );
    await savePuzzleProgress(
      buildProgress({
        id: "practice:clear-2",
        mode: "practice",
        puzzleId: "puzzle-practice-2"
      })
    );
    await upsertDailyActivity(buildActivity());

    await clearPuzzleProgress("practice:clear");
    expect(await getPuzzleProgress("practice:clear")).toBeUndefined();

    await clearPuzzleProgressByMode("practice");

    expect((await getAllPuzzleProgress()).map((item) => item.id)).toEqual(["daily:keep"]);
    expect(await getDailyActivityByDate("2026-03-25")).toEqual(buildActivity());
  });
});
