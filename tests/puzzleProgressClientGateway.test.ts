jest.mock("../src/features/sync/db", () => ({
  __esModule: true,
  savePuzzleProgress: jest.fn(),
  getPuzzleProgress: jest.fn(),
  clearPuzzleProgress: jest.fn()
}));

import * as db from "../src/features/sync/db";
import { dbApi } from "../src/features/sync/clientGateway";
import type { PuzzleProgressSnapshot, PuzzleProgressSnapshotInput } from "../src/features/sync/types";

const mockedDb = db as jest.Mocked<typeof db>;

const snapshotInput: PuzzleProgressSnapshotInput = {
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
    elapsedMs: 35000
  },
  attempts: 1,
  hintUsed: false,
  difficulty: 2
};

const storedSnapshot: PuzzleProgressSnapshot = {
  ...snapshotInput,
  updatedAt: "2026-03-25T12:45:00.000Z"
};

beforeEach(() => {
  mockedDb.savePuzzleProgress.mockReset();
  mockedDb.getPuzzleProgress.mockReset();
  mockedDb.clearPuzzleProgress.mockReset();
});

describe("puzzle progress client gateway", () => {
  test("forwards save/load/clear helpers to the DB module", async () => {
    mockedDb.savePuzzleProgress.mockResolvedValueOnce(storedSnapshot);
    mockedDb.getPuzzleProgress.mockResolvedValueOnce(storedSnapshot);
    mockedDb.clearPuzzleProgress.mockResolvedValueOnce(undefined);

    await expect(dbApi.savePuzzleProgress(snapshotInput)).resolves.toEqual(storedSnapshot);
    await expect(dbApi.getPuzzleProgress(snapshotInput.id)).resolves.toEqual(storedSnapshot);
    await expect(dbApi.clearPuzzleProgress(snapshotInput.id)).resolves.toBeUndefined();

    expect(mockedDb.savePuzzleProgress).toHaveBeenCalledWith(snapshotInput);
    expect(mockedDb.getPuzzleProgress).toHaveBeenCalledWith(snapshotInput.id);
    expect(mockedDb.clearPuzzleProgress).toHaveBeenCalledWith(snapshotInput.id);
  });
});
