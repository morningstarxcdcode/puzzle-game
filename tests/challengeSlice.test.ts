import { configureStore } from "@reduxjs/toolkit";
import challengeReducer, { createChallenge, fetchChallenge } from "../src/store/challengeSlice";
import { apiRequest } from "../src/lib/api";

jest.mock("../src/lib/api", () => ({
  apiRequest: jest.fn(),
  buildApiUrl: (path: string) => path
}));

const mockedApiRequest = apiRequest as jest.MockedFunction<typeof apiRequest>;

const createStore = () =>
  configureStore({
    reducer: {
      challenge: challengeReducer
    }
  });

beforeEach(() => {
  mockedApiRequest.mockReset();
});

describe("challenge slice", () => {
  test("stores the created challenge url and record", async () => {
    mockedApiRequest.mockResolvedValueOnce({
      code: "challenge-1",
      url: "/challenge/challenge-1",
      challenge: {
        code: "challenge-1",
        date: "2026-03-08",
        challenger: "Ada",
        targetScore: 140,
        targetTimeTaken: 40,
        difficulty: 3,
        expiresAt: "2026-03-10T00:00:00.000Z"
      }
    });

    const store = createStore();
    await store.dispatch(createChallenge("2026-03-08"));

    expect(mockedApiRequest).toHaveBeenCalledWith("/api/v1/challenges", {
      method: "POST",
      bodyJson: {
        date: "2026-03-08"
      }
    });
    expect(store.getState().challenge).toMatchObject({
      createStatus: "ready",
      createUrl: "/challenge/challenge-1",
      challenge: {
        code: "challenge-1"
      }
    });
  });

  test("stores challenge creation errors", async () => {
    mockedApiRequest.mockRejectedValueOnce(new Error("Create failed"));

    const store = createStore();
    await store.dispatch(createChallenge("2026-03-08"));

    expect(store.getState().challenge).toMatchObject({
      createStatus: "error",
      createError: "Create failed"
    });
  });

  test("falls back to generic error copy for rejected fetch and create actions", () => {
    const fetchErrorState = challengeReducer(undefined, {
      type: fetchChallenge.rejected.type,
      error: {}
    } as never);
    const createErrorState = challengeReducer(undefined, {
      type: createChallenge.rejected.type,
      error: {}
    } as never);

    expect(fetchErrorState).toMatchObject({
      status: "error",
      error: "Unable to load challenge"
    });
    expect(createErrorState).toMatchObject({
      createStatus: "error",
      createError: "Unable to create challenge"
    });
  });
});
