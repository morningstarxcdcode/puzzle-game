import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { calculateAdaptiveDifficulty } from "../features/puzzle/adaptiveDifficulty";
import { buildDailyChallengeLink, parseDailyChallengeLink, type DailyChallengePayload } from "../features/puzzle/challengeLinks";
import { puzzleApi } from "../features/puzzle/puzzleGateway";
import type {
  DeductionBoardState,
  GeneratedPuzzle,
  PuzzleMode
} from "../features/puzzle/types";
import { dbApi, syncApi } from "../features/sync/clientGateway";
import type {
  AchievementEvent,
  AchievementState,
  ActivityRecord,
  PuzzleProgressSnapshot,
  PuzzleProgressSnapshotInput,
  ServerDailySeedEnvelope
} from "../features/sync/types";
import { calculateBestStreak, calculateCurrentStreak, getAchievementCandidates } from "../features/streak/streakUtils";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { ApiError, apiRequest } from "../lib/api";
import { addDays, getTodayDateKey, getYearFromDateKey } from "../lib/date";
import { getOrCreateDeviceId } from "../lib/deviceId";
import { createChallenge } from "../store/challengeSlice";
import { useAppDispatch, useAppSelector } from "../store/hooks";

const Heatmap = lazy(async () => {
  const module = await import("../features/heatmap/Heatmap");
  return { default: module.Heatmap };
});

const StreakPanel = lazy(async () => {
  const module = await import("../features/streak/StreakPanel");
  return { default: module.StreakPanel };
});

const PuzzleCard = lazy(async () => {
  const module = await import("../features/puzzle/PuzzleCard");
  return { default: module.PuzzleCard };
});

const SPRINT_DURATION_SECONDS = 90;

type HintQuota = {
  limit: number;
  used: number;
  remaining: number;
};

type FeedbackTone = "neutral" | "success" | "error";

type PresentationStepState = "complete" | "active" | "pending";

type StoredPuzzleState = {
  selectedOption?: number | null;
  blockedOptions?: number[];
  deductionBoard?: DeductionBoardState;
  timerRunning?: boolean;
};

const isDeductionMark = (value: unknown): value is DeductionBoardState[number][number] => {
  return value === "unknown" || value === "no" || value === "yes";
};

const toDeductionBoard = (value: unknown): DeductionBoardState | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const rows = value
    .map((row) => {
      if (!Array.isArray(row) || !row.every(isDeductionMark)) {
        return null;
      }
      return [...row];
    })
    .filter((row): row is DeductionBoardState[number] => row !== null);

  return rows.length === value.length ? rows : undefined;
};

const toStoredPuzzleState = (state: PuzzleProgressSnapshot["state"]): StoredPuzzleState => {
  const selectedOption = typeof state.selectedOption === "number" ? state.selectedOption : null;
  const blockedOptions = Array.isArray(state.blockedOptions)
    ? state.blockedOptions.filter((item): item is number => typeof item === "number")
    : [];
  const timerRunning = state.timerRunning === true;
  const deductionBoard = toDeductionBoard(state.deductionBoard);

  return {
    selectedOption,
    blockedOptions,
    deductionBoard,
    timerRunning
  };
};

const progressApi = dbApi;

const toAchievementEvents = (types: AchievementEvent["type"][], sourceDate: string): AchievementEvent[] => {
  const now = new Date().toISOString();
  return types.map((type) => ({ type, unlockedAt: now, sourceDate }));
};

const toSeedLookup = (envelopes: ServerDailySeedEnvelope[]): Record<string, ServerDailySeedEnvelope> => {
  return envelopes.reduce<Record<string, ServerDailySeedEnvelope>>((accumulator, envelope) => {
    accumulator[envelope.date] = envelope;
    return accumulator;
  }, {});
};

const formatSprintClock = (seconds: number): string => {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const remainder = clamped % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
};

const getSprintReward = (score: number): { title: string; tone: FeedbackTone } => {
  if (score >= 260) {
    return { title: "Gold sprint badge earned.", tone: "success" };
  }
  if (score >= 180) {
    return { title: "Silver sprint badge earned.", tone: "success" };
  }
  if (score >= 100) {
    return { title: "Bronze sprint badge earned.", tone: "success" };
  }
  return { title: "Keep pushing for a sprint badge.", tone: "neutral" };
};

const getProgressKey = (mode: PuzzleMode, date: string, puzzleId: string): string => `${mode}:${date}:${puzzleId}`;

function HomePage(): JSX.Element {
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.session);
  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const today = getTodayDateKey();
  const isOnline = useOnlineStatus();
  const shouldReduceMotion = useReducedMotion();

  const [mode, setMode] = useState<PuzzleMode>("daily");
  const [practiceIndex, setPracticeIndex] = useState(0);
  const [sprintIndex, setSprintIndex] = useState(0);
  const [sprintRunId, setSprintRunId] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [blockedOptions, setBlockedOptions] = useState<number[]>([]);
  const [attempts, setAttempts] = useState(0);
  const [hintUsed, setHintUsed] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [deductionBoard, setDeductionBoard] = useState<DeductionBoardState | null>(null);

  const [dailyPuzzle, setDailyPuzzle] = useState<GeneratedPuzzle | null>(null);
  const [practicePuzzle, setPracticePuzzle] = useState<GeneratedPuzzle | null>(null);
  const [sprintPuzzle, setSprintPuzzle] = useState<GeneratedPuzzle | null>(null);
  const [seedLookup, setSeedLookup] = useState<Record<string, ServerDailySeedEnvelope>>({});

  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [todayDailyActivity, setTodayDailyActivity] = useState<ActivityRecord>();
  const [unlockedAchievements, setUnlockedAchievements] = useState<AchievementState[]>([]);
  const [years, setYears] = useState<number[]>([getYearFromDateKey(today)]);
  const [selectedYear, setSelectedYear] = useState<number>(getYearFromDateKey(today));

  const [feedbackText, setFeedbackText] = useState("Resolve today’s board to protect the streak.");
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>("neutral");
  const [shareFeedback, setShareFeedback] = useState("");
  const [challengePayload, setChallengePayload] = useState<DailyChallengePayload | null>(null);
  const [syncLabel, setSyncLabel] = useState("Waiting");
  const [practiceChain, setPracticeChain] = useState(0);
  const [hintQuota, setHintQuota] = useState<HintQuota>({ limit: 3, used: 0, remaining: 3 });
  const [sprintSecondsLeft, setSprintSecondsLeft] = useState(SPRINT_DURATION_SECONDS);
  const [sprintScore, setSprintScore] = useState(0);
  const [sprintSolved, setSprintSolved] = useState(0);
  const [bestSprintScore, setBestSprintScore] = useState(0);
  const [sprintFinalized, setSprintFinalized] = useState(false);

  const deviceAlias = useMemo(() => `Player-${deviceId.slice(-4).toUpperCase()}`, [deviceId]);
  const activePuzzle = mode === "daily" ? dailyPuzzle : mode === "practice" ? practicePuzzle : sprintPuzzle;
  const activeProgressKey = activePuzzle ? getProgressKey(mode, today, activePuzzle.id) : null;
  const dailySolved = Boolean(todayDailyActivity?.solved);
  const currentStreak = useMemo(() => calculateCurrentStreak(activities, today), [activities, today]);
  const bestStreak = useMemo(() => calculateBestStreak(activities), [activities]);
  const adaptiveDifficulty = useMemo(() => calculateAdaptiveDifficulty(activities), [activities]);
  const totalSolved = useMemo(() => activities.filter((item) => item.solved).length, [activities]);
  const authenticated = session.authenticated;
  const playerDisplayName = session.user?.name ?? deviceAlias;
  const todaySeedEnvelope = seedLookup[today];

  const boardComplete =
    activePuzzle?.kind === "deduction-grid"
      ? activePuzzle.solutionColumnByRow.every((columnIndex, rowIndex) => deductionBoard?.[rowIndex]?.[columnIndex] === "yes")
      : true;
  const resolvedRows =
    activePuzzle?.kind === "deduction-grid"
      ? activePuzzle.solutionColumnByRow.filter((columnIndex, rowIndex) => deductionBoard?.[rowIndex]?.[columnIndex] === "yes").length
      : 0;
  const interactionDisabled = (mode === "daily" && dailySolved) || (mode === "sprint" && sprintSecondsLeft <= 0);

  const refreshData = useCallback(async (): Promise<void> => {
    const [all, daily, achievementState, availableYears, nextHintQuota, nextBestSprintScore] = await Promise.all([
      dbApi.getAllActivities(),
      dbApi.getDailyActivityByDate(today),
      dbApi.getUnlockedAchievements(),
      dbApi.getAvailableYears(),
      dbApi.getDailyHintQuota(today),
      dbApi.getBestSprintScore()
    ]);

    setActivities(all);
    setTodayDailyActivity(daily);
    setUnlockedAchievements(achievementState);
    setHintQuota(nextHintQuota);
    setBestSprintScore(nextBestSprintScore);

    const computedYears = availableYears.length ? availableYears : [getYearFromDateKey(today)];
    setYears(computedYears);
    if (!computedYears.includes(selectedYear)) {
      setSelectedYear(computedYears[computedYears.length - 1]);
    }
  }, [selectedYear, today]);

  useEffect(() => {
    const loadPuzzles = async (): Promise<void> => {
      const [daily, practice, sprint] = await Promise.all([
        puzzleApi.generatePuzzle({ dateKey: today, mode: "daily", seedOverride: todaySeedEnvelope?.seed }),
        puzzleApi.generatePuzzle({ dateKey: today, mode: "practice", practiceIndex, targetDifficulty: adaptiveDifficulty }),
        puzzleApi.generatePuzzle({
          dateKey: today,
          mode: "sprint",
          practiceIndex: sprintRunId * 10 + sprintIndex,
          targetDifficulty: adaptiveDifficulty
        })
      ]);

      setDailyPuzzle(daily);
      setPracticePuzzle(practice);
      setSprintPuzzle(sprint);

      const seedMap = Object.fromEntries(Object.values(seedLookup).map((envelope) => [envelope.date, envelope.seed] as const));
      void puzzleApi.prefetchDailyWindow(today, 8, seedMap);
    };

    void loadPuzzles();
  }, [adaptiveDifficulty, practiceIndex, seedLookup, sprintIndex, sprintRunId, today, todaySeedEnvelope?.seed]);

  useEffect(() => {
    void refreshData();
  }, [refreshData]);

  useEffect(() => {
    const readChallengeLink = async (): Promise<void> => {
      const parsed = await parseDailyChallengeLink(window.location.search);
      setChallengePayload(parsed);
    };

    void readChallengeLink();
  }, []);

  useEffect(() => {
    const loadSeedWindow = async (): Promise<void> => {
      const dates = Array.from({ length: 8 }, (_, index) => addDays(today, index));
      const cachedEnvelopes = (await Promise.all(dates.map((date) => dbApi.getSeedEnvelope(date)))).filter(
        (entry): entry is ServerDailySeedEnvelope => Boolean(entry)
      );

      if (cachedEnvelopes.length > 0) {
        setSeedLookup((previous) => ({
          ...previous,
          ...toSeedLookup(cachedEnvelopes)
        }));
      }

      if (!isOnline) {
        return;
      }

      try {
        const response = await apiRequest<{ entries: ServerDailySeedEnvelope[] }>(
          `/api/v1/puzzle-seeds?start=${encodeURIComponent(today)}&days=8`
        );
        await dbApi.putSeedEnvelopes(response.entries);
        setSeedLookup((previous) => ({
          ...previous,
          ...toSeedLookup(response.entries)
        }));
      } catch {
        // Offline or backend-unavailable play still works.
      }
    };

    void loadSeedWindow();
  }, [isOnline, today]);

  useEffect(() => {
    if (!authenticated) {
      setSyncLabel(session.authAvailable ? "Guest local only" : "Local only");
      return;
    }

    if (!isOnline) {
      setSyncLabel("Queued offline");
      return;
    }

    const syncWhenOnline = async (): Promise<void> => {
      try {
        setSyncLabel("Syncing...");
        const result = await syncApi.flushUnsyncedActivities(true);
        if (result.synced > 0) {
          setSyncLabel(`Synced ${result.synced}`);
        } else if (result.rejected > 0) {
          setSyncLabel(`Rejected ${result.rejected}`);
        } else {
          setSyncLabel("Synced");
        }
        await refreshData();
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setSyncLabel("Sign in to sync");
          return;
        }
        setSyncLabel("Backend down, queued");
      }
    };

    void syncWhenOnline();
  }, [authenticated, isOnline, refreshData, session.authAvailable]);

  useEffect(() => {
    if (!timerRunning || interactionDisabled) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedMs((previous) => previous + 1000);
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [interactionDisabled, timerRunning]);

  useEffect(() => {
    if (mode !== "sprint" || sprintSecondsLeft <= 0 || sprintFinalized) {
      return;
    }

    const timer = window.setInterval(() => {
      setSprintSecondsLeft((previous) => Math.max(0, previous - 1));
    }, 1000);

    return () => {
      window.clearInterval(timer);
    };
  }, [mode, sprintFinalized, sprintSecondsLeft]);

  useEffect(() => {
    if (mode !== "sprint" || sprintSecondsLeft > 0 || sprintFinalized) {
      return;
    }

    const finalizeSprint = async (): Promise<void> => {
      setSprintFinalized(true);
      setTimerRunning(false);
      const reward = getSprintReward(sprintScore);
      const nextBest = await dbApi.updateBestSprintScore(sprintScore);
      setBestSprintScore(nextBest);
      setFeedbackText(`Sprint over. ${sprintScore} points across ${sprintSolved} solved boards. ${reward.title}`);
      setFeedbackTone(reward.tone);
    };

    void finalizeSprint();
  }, [mode, sprintFinalized, sprintScore, sprintSecondsLeft, sprintSolved]);

  useEffect(() => {
    if (!activePuzzle) {
      return;
    }

    let cancelled = false;

    const restoreProgress = async (): Promise<void> => {
      const snapshot = activeProgressKey ? await progressApi.getPuzzleProgress(activeProgressKey) : undefined;

      if (cancelled) {
        return;
      }

      if (snapshot && snapshot.puzzleId === activePuzzle.id) {
        const storedState = toStoredPuzzleState(snapshot.state);
        setSelectedOption(storedState.selectedOption ?? null);
        setBlockedOptions(storedState.blockedOptions ?? []);
        setAttempts(snapshot.attempts);
        setHintUsed(snapshot.hintUsed);
        setElapsedMs(snapshot.timer.elapsedMs ?? 0);
        setTimerRunning(storedState.timerRunning ?? false);
        if (mode === "sprint") {
          const remainingMs = snapshot.timer.remainingMs;
          if (typeof remainingMs === "number") {
            setSprintSecondsLeft(Math.max(0, Math.ceil(remainingMs / 1000)));
          }
        }
        setDeductionBoard(
          activePuzzle.kind === "deduction-grid"
            ? storedState.deductionBoard ?? (await puzzleApi.createEmptyDeductionBoard(activePuzzle))
            : null
        );
        return;
      }

      setSelectedOption(null);
      setBlockedOptions([]);
      setAttempts(0);
      setHintUsed(false);
      setElapsedMs(0);
      setTimerRunning(false);
      if (mode === "sprint") {
        setSprintSecondsLeft(SPRINT_DURATION_SECONDS);
      }
      setDeductionBoard(activePuzzle.kind === "deduction-grid" ? await puzzleApi.createEmptyDeductionBoard(activePuzzle) : null);
    };

    void restoreProgress();

    return () => {
      cancelled = true;
    };
  }, [activeProgressKey, activePuzzle, mode]);

  useEffect(() => {
    if (!activePuzzle || !activeProgressKey || (mode === "daily" && dailySolved)) {
      return;
    }

    const snapshot: PuzzleProgressSnapshotInput = {
      id: activeProgressKey,
      date: today,
      mode,
      puzzleId: activePuzzle.id,
      state: {
        selectedOption,
        blockedOptions,
        timerRunning,
        deductionBoard: activePuzzle.kind === "deduction-grid" ? deductionBoard ?? null : null
      },
      timer: {
        elapsedMs,
        remainingMs: mode === "sprint" ? sprintSecondsLeft * 1000 : undefined
      },
      attempts,
      hintUsed,
      difficulty: activePuzzle.difficulty,
      seed: activePuzzle.seed,
      seedSignature: mode === "daily" ? todaySeedEnvelope?.signature : undefined
    };

    void progressApi.savePuzzleProgress(snapshot);
  }, [
    activeProgressKey,
    activePuzzle,
    attempts,
    blockedOptions,
    deductionBoard,
    dailySolved,
    elapsedMs,
    hintUsed,
    mode,
    selectedOption,
    sprintSecondsLeft,
    timerRunning,
    today,
    todaySeedEnvelope?.signature
  ]);

  const resetRound = useCallback(
    async (nextMode: PuzzleMode, nextPractice = practiceIndex): Promise<void> => {
      setMode(nextMode);
      setSelectedOption(null);
      setBlockedOptions([]);
      setAttempts(0);
      setHintUsed(false);
      setElapsedMs(0);
      setTimerRunning(false);
      setShareFeedback("");
      setFeedbackTone("neutral");

      if (nextMode === "practice") {
        setPracticeIndex(nextPractice);
        setFeedbackText("Practice board ready.");
      }

      if (nextMode === "daily") {
        setFeedbackText("Resolve today’s board to protect the streak.");
      }

      if (nextMode === "sprint") {
        setSprintRunId((previous) => previous + 1);
        setSprintIndex(0);
        setSprintSecondsLeft(SPRINT_DURATION_SECONDS);
        setSprintScore(0);
        setSprintSolved(0);
        setSprintFinalized(false);
        setFeedbackText("90-second sprint started. Chase clean reads.");
      }
    },
    [practiceIndex]
  );

  const beginInteraction = useCallback(() => {
    setTimerRunning(true);
  }, []);

  const handleOptionSelect = useCallback(
    (index: number) => {
      beginInteraction();
      setSelectedOption(index);
    },
    [beginInteraction]
  );

  const handleDeductionToggle = useCallback(
    async (rowIndex: number, columnIndex: number): Promise<void> => {
      if (!activePuzzle || activePuzzle.kind !== "deduction-grid" || !deductionBoard || interactionDisabled) {
        return;
      }

      beginInteraction();
      const result = await puzzleApi.applyDeductionMove(activePuzzle, deductionBoard, rowIndex, columnIndex);
      if (!result.changed) {
        setFeedbackText(result.error ?? "That move is blocked.");
        setFeedbackTone("error");
        return;
      }

      setDeductionBoard(result.board);
      setFeedbackText(
        result.applied?.value === "yes"
          ? `${activePuzzle.visual.rows[rowIndex]} locked to ${activePuzzle.visual.columns[columnIndex]}.`
          : result.applied?.value === "no"
            ? `${activePuzzle.visual.rows[rowIndex]} marked away from ${activePuzzle.visual.columns[columnIndex]}.`
            : `${activePuzzle.visual.rows[rowIndex]} reopened for ${activePuzzle.visual.columns[columnIndex]}.`
      );
      setFeedbackTone("neutral");
    },
    [activePuzzle, beginInteraction, deductionBoard, interactionDisabled]
  );

  const onUseHint = useCallback(async () => {
    if (!activePuzzle || interactionDisabled) {
      return;
    }

    if (hintQuota.remaining <= 0) {
      setFeedbackText("Daily hint quota used up. Wait for tomorrow’s reset or keep solving clean.");
      setFeedbackTone("error");
      return;
    }

    const action = await puzzleApi.getHintAction(activePuzzle, deductionBoard, selectedOption, blockedOptions);
    if (!action) {
      setFeedbackText("No useful hint remains on this board.");
      setFeedbackTone("neutral");
      return;
    }

    beginInteraction();
    const nextQuota = await dbApi.consumeDailyHint(today);
    setHintQuota(nextQuota);
    setHintUsed(true);

    if (action.type === "deduction-no" && activePuzzle.kind === "deduction-grid" && deductionBoard) {
      const result = await puzzleApi.applyDeductionMove(activePuzzle, deductionBoard, action.rowIndex, action.columnIndex);
      if (result.changed) {
        setDeductionBoard(result.board);
        setFeedbackText(
          `Hint used. ${activePuzzle.visual.rows[action.rowIndex]} is not on ${activePuzzle.visual.columns[action.columnIndex]}. ${nextQuota.remaining} hints left today.`
        );
        setFeedbackTone("neutral");
      }
      return;
    }

    if (action.type === "signal-block") {
      setBlockedOptions((previous) => [...previous, action.optionIndex]);
      setFeedbackText(`Hint used. One wrong answer removed. ${nextQuota.remaining} hints left today.`);
      setFeedbackTone("neutral");
    }
  }, [
    activePuzzle,
    beginInteraction,
    blockedOptions,
    deductionBoard,
    hintQuota.remaining,
    interactionDisabled,
    selectedOption,
    today
  ]);

  const submitAnswer = useCallback(async (): Promise<void> => {
    if (!activePuzzle || selectedOption === null || (mode === "sprint" && sprintSecondsLeft <= 0)) {
      return;
    }

    if (activePuzzle.kind === "deduction-grid" && !boardComplete) {
      setFeedbackText("Finish the deduction board before you submit the final owner.");
      setFeedbackTone("error");
      return;
    }

    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setTimerRunning(false);

    const solved = selectedOption === activePuzzle.answerIndex && boardComplete;
    const elapsedSeconds = Math.max(1, Math.floor(elapsedMs / 1000));
    const result = await puzzleApi.calculateScore(mode, activePuzzle.difficulty, solved, elapsedSeconds, nextAttempts, hintUsed);

    const modeIndex = mode === "practice" ? practiceIndex : sprintRunId * 10 + sprintIndex;
    const baseEntry: ActivityRecord = {
      id: mode === "daily" ? `daily:${today}` : `${mode}:${today}:${modeIndex}:${Date.now()}`,
      date: today,
      mode,
      puzzleId: activePuzzle.id,
      solved: result.solved,
      score: result.score,
      timeTaken: result.timeTaken,
      attempts: result.attempts,
      hintUsed: result.hintUsed,
      difficulty: activePuzzle.difficulty,
      synced: false,
      completedAt: new Date().toISOString(),
      isPerfect: result.isPerfect,
      achievementEvents: [],
      seedSignature: mode === "daily" ? todaySeedEnvelope?.signature : undefined,
      verificationSource: mode === "daily" && todaySeedEnvelope ? "server" : "local",
      verified: false
    };

    if (mode === "daily") {
      await dbApi.upsertDailyActivity(baseEntry);
    } else {
      await dbApi.addPracticeActivity(baseEntry);
    }

    if (result.solved && activeProgressKey) {
      await progressApi.clearPuzzleProgress(activeProgressKey);
    }

    const nextSprintScore = mode === "sprint" ? sprintScore + result.score : sprintScore;
    const nextSprintSolved = mode === "sprint" && result.solved ? sprintSolved + 1 : sprintSolved;

    setFeedbackText(`${result.solved ? "Correct" : "Incorrect"}. ${activePuzzle.explanation}`);
    setFeedbackTone(result.solved ? "success" : "error");

    if (mode === "practice") {
      setPracticeChain((previous) => (result.solved ? previous + 1 : 0));
    }

    if (mode === "sprint") {
      setSprintScore(nextSprintScore);
      setSprintSolved(nextSprintSolved);
    }

    await refreshData();

    if (mode === "daily" && result.solved) {
      const updatedAll = await dbApi.getAllActivities();
      const updatedStreak = calculateCurrentStreak(updatedAll, today);
      const practiceSolvedCount = await dbApi.getPracticeSolvedCountByDate(today);
      const candidates = getAchievementCandidates(updatedStreak, result.isPerfect, practiceSolvedCount);
      const existing = new Set(unlockedAchievements.map((item) => item.type));
      const fresh = candidates.filter((candidate) => !existing.has(candidate));

      if (fresh.length > 0) {
        const events = toAchievementEvents(fresh, today);
        await dbApi.unlockAchievements(events);
        await dbApi.upsertDailyActivity({
          ...baseEntry,
          achievementEvents: fresh
        });
        setFeedbackText(`Correct. ${activePuzzle.explanation} New achievement unlocked.`);
        setFeedbackTone("success");
        await refreshData();
      }
    }

    if (mode === "daily" && authenticated && isOnline) {
      try {
        const outcome = await syncApi.flushUnsyncedActivities();
        if (outcome.synced > 0) {
          setSyncLabel(`Synced ${outcome.synced}`);
        }
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          setSyncLabel("Sign in to sync");
        } else {
          setSyncLabel("Backend down, queued");
        }
      }
    }

    if (mode === "sprint" && sprintSecondsLeft > 0) {
      setSelectedOption(null);
      setBlockedOptions([]);
      setAttempts(0);
      setHintUsed(false);
      setElapsedMs(0);
      setTimerRunning(false);
      setDeductionBoard(null);
      setSprintIndex((previous) => previous + 1);
      setFeedbackText(`${result.solved ? "Correct" : "Incorrect"}. ${activePuzzle.explanation} Sprint total ${nextSprintScore}.`);
      setFeedbackTone(result.solved ? "success" : "error");
    }
  }, [
    activeProgressKey,
    activePuzzle,
    attempts,
    authenticated,
    boardComplete,
    elapsedMs,
    hintUsed,
    isOnline,
    mode,
    practiceIndex,
    refreshData,
    selectedOption,
    sprintIndex,
    sprintRunId,
    sprintScore,
    sprintSecondsLeft,
    sprintSolved,
    today,
    todaySeedEnvelope,
    unlockedAchievements
  ]);

  const shareResult = useCallback(async () => {
    if (mode === "sprint") {
      try {
        await navigator.clipboard.writeText(
          `Bluestock Sprint | ${today}\nScore: ${sprintScore}\nSolved: ${sprintSolved}\nBest: ${bestSprintScore}`
        );
        setShareFeedback("Sprint summary copied to clipboard.");
      } catch {
        setShareFeedback("Clipboard access unavailable.");
      }
      return;
    }

    if (!dailyPuzzle) {
      return;
    }

    const card = await puzzleApi.buildShareCard(
      today,
      Boolean(todayDailyActivity?.solved),
      todayDailyActivity?.score ?? 0,
      currentStreak,
      dailyPuzzle.difficulty
    );

    try {
      await navigator.clipboard.writeText(card);
      setShareFeedback("Result copied to clipboard.");
    } catch {
      setShareFeedback("Clipboard access unavailable.");
    }
  }, [bestSprintScore, currentStreak, dailyPuzzle, mode, sprintScore, sprintSolved, today, todayDailyActivity]);

  const shareChallenge = useCallback(async () => {
    if (!todayDailyActivity?.solved || !dailyPuzzle) {
      return;
    }

    try {
      if (authenticated) {
        await syncApi.flushUnsyncedActivities(true);
        const created = await dispatch(createChallenge(today)).unwrap();
        const link = new URL(created.url, window.location.origin).toString();
        await navigator.clipboard.writeText(link);
        setShareFeedback("Cloud challenge link copied to clipboard.");
        return;
      }

      const link = await buildDailyChallengeLink({
        version: 1,
        date: today,
        challenger: playerDisplayName,
        targetScore: todayDailyActivity.score,
        targetTimeTaken: todayDailyActivity.timeTaken,
        difficulty: dailyPuzzle.difficulty
      });
      await navigator.clipboard.writeText(link);
      setShareFeedback("Guest challenge link copied to clipboard.");
    } catch {
      setShareFeedback("Clipboard or backend access unavailable.");
    }
  }, [authenticated, dailyPuzzle, dispatch, playerDisplayName, today, todayDailyActivity]);

  const heroNarrative =
    mode === "daily"
      ? {
          eyebrow: "Flagship Daily",
          title: "Verified Logic Briefing",
          copy: "Resolve a premium deduction board, lock the owner, and bank the streak before midnight resets the brief."
        }
      : mode === "practice"
        ? {
            eyebrow: "Practice Lab",
            title: "Train The Pattern Read",
            copy: "Alternate between deduction boards and signal patterns to sharpen accuracy without spending the daily slot."
          }
        : {
            eyebrow: "Sprint Stack",
            title: "Read Fast. Lock Clean.",
            copy: "Short signal rounds reward speed without dropping your daily precision standards."
          };

  const sessionSignal =
    mode === "sprint"
      ? {
          title: "Sprint Total",
          value: `${sprintScore}`,
          copy: `${sprintSolved} solved with ${formatSprintClock(sprintSecondsLeft)} left.`
        }
      : mode === "practice"
        ? {
            title: "Practice Chain",
            value: `${practiceChain}`,
            copy: practiceChain > 0 ? `${practiceChain} clean solves in a row.` : `Adaptive difficulty running at D${adaptiveDifficulty}.`
          }
        : {
            title: "Board State",
            value: `${resolvedRows}/4`,
            copy: boardComplete ? "Board locked. Final answer ready." : "Resolve each owner before the final claim."
          };

  const statusText = (() => {
    if (!activePuzzle) {
      return "Generating board...";
    }
    if (mode === "daily" && dailySolved) {
      return "Daily complete. Practice or Sprint stays open.";
    }
    if (mode === "sprint" && sprintSecondsLeft <= 0) {
      return `Sprint complete. ${hintQuota.remaining} hints left today.`;
    }
    if (activePuzzle.kind === "deduction-grid" && !boardComplete) {
      return `Resolve all four owners. ${resolvedRows}/4 locked. ${hintQuota.remaining} hints left today.`;
    }
    if (selectedOption === null) {
      return `${hintQuota.remaining} hints left today. Select your final owner when ready.`;
    }
    return `${hintUsed ? "Hint used." : "No hint used yet."} Attempt ${attempts + 1}. Enter to submit.`;
  })();

  const puzzleHeaderMetricLabel = mode === "sprint" ? "Clock" : mode === "practice" ? "Adaptive" : "Board";
  const puzzleHeaderMetricValue =
    mode === "sprint"
      ? formatSprintClock(sprintSecondsLeft)
      : mode === "practice"
        ? `D${adaptiveDifficulty}`
        : `${resolvedRows}/4`;
  const resultBadgeLabel =
    feedbackTone === "success" ? "Correct" : feedbackTone === "error" ? "Try Again" : mode === "sprint" ? "Racing" : "Live Run";
  const streakProgressWidth = Math.min(100, (currentStreak / Math.max(7, bestStreak || 1)) * 100);
  const solvedThisMode =
    mode === "daily"
      ? dailySolved
      : mode === "practice"
        ? feedbackTone === "success"
        : sprintFinalized || sprintSolved > 0;
  const completionMoment =
    feedbackTone === "success"
      ? mode === "daily" && dailySolved
        ? {
            tone: "success" as const,
            icon: "fa-solid fa-crown",
            title: "Daily briefing closed",
            copy: "Streak banked and challenge sharing is unlocked.",
            metric: todayDailyActivity ? `${todayDailyActivity.score} pts • ${todayDailyActivity.timeTaken}s` : `${currentStreak} day streak`
          }
        : mode === "sprint"
          ? {
              tone: "success" as const,
              icon: "fa-solid fa-bolt",
              title: sprintFinalized ? "Sprint run archived" : "Sprint board banked",
              copy: sprintFinalized
                ? "The clock is closed and the final score is locked."
                : "Momentum stays live while the next board loads.",
              metric: `${sprintScore} pts • ${sprintSolved} solved`
            }
          : {
              tone: "success" as const,
              icon: "fa-solid fa-circle-check",
              title: "Practice chain confirmed",
              copy: `Adaptive training stays live at D${adaptiveDifficulty}.`,
              metric: `Chain ${practiceChain}`
            }
      : feedbackTone === "error"
        ? {
            tone: "error" as const,
            icon: "fa-solid fa-triangle-exclamation",
            title: "Board still open",
            copy:
              mode === "sprint"
                ? "Keep the read clean. The next correct board still counts."
                : "Lock the owner before you burn another final attempt.",
            metric: mode === "sprint" ? `${formatSprintClock(sprintSecondsLeft)} left` : `${hintQuota.remaining}/${hintQuota.limit} hints left`
          }
        : mode === "sprint"
          ? {
              tone: "neutral" as const,
              icon: "fa-solid fa-stopwatch",
              title: "Sprint run active",
              copy: "Use this state for the demo before the first board is scored.",
              metric: `${formatSprintClock(sprintSecondsLeft)} left`
            }
          : {
              tone: "neutral" as const,
              icon: "fa-solid fa-compass-drafting",
              title: mode === "practice" ? "Practice board armed" : "Daily board armed",
              copy: "The flow below keeps the demo path readable from entry to sync.",
              metric: activePuzzle?.kind === "deduction-grid" ? `${resolvedRows}/4 locked` : `${hintQuota.remaining}/${hintQuota.limit} hints`
            };
  const demoFlow: Array<{ title: string; copy: string; state: PresentationStepState }> = [
    {
      title: "Entry",
      copy: authenticated ? "Verified account and cloud-ready session." : "Guest-first entry with local persistence.",
      state: "complete"
    },
    {
      title: "Load",
      copy: activePuzzle ? `${activePuzzle.kind === "deduction-grid" ? "Deduction grid" : "Signal pattern"} is staged.` : "Generating the next board.",
      state: activePuzzle ? "complete" : "active"
    },
    {
      title: "Solve",
      copy: solvedThisMode
        ? "Result committed and feedback staged."
        : selectedOption !== null || blockedOptions.length > 0 || resolvedRows > 0
          ? "The player is inside the live decision."
          : "Awaiting the first move.",
      state: solvedThisMode ? "complete" : activePuzzle ? "active" : "pending"
    },
    {
      title: "Streak",
      copy: dailySolved ? `${currentStreak}-day run protected.` : currentStreak > 0 ? `${currentStreak}-day run currently live.` : "First clean solve starts the streak.",
      state: dailySolved ? "complete" : currentStreak > 0 ? "active" : "pending"
    },
    {
      title: "Sync",
      copy: authenticated ? syncLabel : "Guest session stays local until sign-in.",
      state: authenticated ? (syncLabel.startsWith("Synced") ? "complete" : "active") : "pending"
    }
  ];

  return (
    <div className="main-grid">
      <section className="hero glass reveal">
        <motion.div
          className="hero-main-card"
          initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="kicker font-open-semi-condensed">{heroNarrative.eyebrow}</p>
          <h1>{heroNarrative.title}</h1>
          <p className="font-body-medium">{heroNarrative.copy}</p>
          <div className="mode-switch" role="tablist" aria-label="Game mode">
            <button type="button" className={`mode-btn ${mode === "daily" ? "active" : ""}`} onClick={() => void resetRound("daily")}>
              <i className="bi bi-sun-fill" aria-hidden="true" />
              Daily
            </button>
            <button type="button" className={`mode-btn ${mode === "practice" ? "active" : ""}`} onClick={() => void resetRound("practice")}>
              <i className="fa-solid fa-dumbbell" aria-hidden="true" />
              Practice
            </button>
            <button type="button" className={`mode-btn ${mode === "sprint" ? "active" : ""}`} onClick={() => void resetRound("sprint")}>
              <i className="fa-solid fa-stopwatch" aria-hidden="true" />
              Sprint
            </button>
          </div>
          <div className="daily-goals" aria-label="Daily goals">
            <span className={`goal-chip font-open-condensed ${dailySolved ? "complete" : "pending"}`}>Solve Daily</span>
            <span className={`goal-chip font-open-condensed ${resolvedRows === 4 ? "complete" : "pending"}`}>Board Locked</span>
            <span className={`goal-chip font-open-condensed ${todayDailyActivity?.isPerfect ? "complete" : "pending"}`}>Perfect Day</span>
            <span className="goal-chip complete">Adaptive D{adaptiveDifficulty}</span>
            <span className={`goal-chip font-open-condensed ${hintQuota.remaining > 0 ? "complete" : "pending"}`}>
              {hintQuota.remaining}/{hintQuota.limit} Hints
            </span>
            <span className={`goal-chip font-open-condensed ${practiceChain > 0 ? "complete" : "pending"}`}>Practice Chain {practiceChain}</span>
          </div>
          <div className="hero-banner-row">
            <span className={`goal-chip ${authenticated ? "complete" : "pending"}`}>
              <i className={`fa-solid ${authenticated ? "fa-cloud-arrow-up" : "fa-user-secret"}`} aria-hidden="true" />
              {authenticated ? "Cloud Verified" : "Guest Local Mode"}
            </span>
            <span className={`goal-chip ${todaySeedEnvelope ? "complete" : "pending"}`}>
              <i className="fa-solid fa-shield-halved" aria-hidden="true" />
              {todaySeedEnvelope ? "Daily seed signed" : "Daily seed cached locally"}
            </span>
            <span className={`goal-chip ${todayDailyActivity?.solved ? "complete" : "pending"}`}>
              <i className="fa-solid fa-link" aria-hidden="true" />
              {todayDailyActivity?.solved ? "Challenge ready" : "Solve to unlock challenge"}
            </span>
          </div>
          <div className="presentation-rail" aria-label="Demo flow">
            {demoFlow.map((step, index) => (
              <motion.article
                key={step.title}
                className={`presentation-step ${step.state}`}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: shouldReduceMotion ? 0 : index * 0.04, ease: [0.22, 1, 0.36, 1] }}
              >
                <span className="presentation-step-index" aria-hidden="true">
                  {index + 1}
                </span>
                <strong>{step.title}</strong>
                <span className="presentation-step-copy">{step.copy}</span>
              </motion.article>
            ))}
          </div>
          {mode === "sprint" ? (
            <div className={`sprint-banner ${sprintSecondsLeft <= 10 && sprintSecondsLeft > 0 ? "urgent" : ""}`}>
              <span>
                <i className="fa-solid fa-stopwatch" aria-hidden="true" /> {formatSprintClock(sprintSecondsLeft)}
              </span>
              <span>
                <i className="fa-solid fa-bolt" aria-hidden="true" /> {sprintScore} pts
              </span>
              <span>
                <i className="fa-solid fa-flag-checkered" aria-hidden="true" /> {sprintSolved} solved
              </span>
              <span>
                <i className="fa-solid fa-trophy" aria-hidden="true" /> Best {bestSprintScore}
              </span>
            </div>
          ) : null}
          <div className="hero-metrics">
            <article>
              <h3>
                <i className="fa-solid fa-chart-line" aria-hidden="true" />
                Solved
              </h3>
              <p>{totalSolved}</p>
            </article>
            <article>
              <h3>
                <i className="bi bi-calendar-check-fill" aria-hidden="true" />
                Today
              </h3>
              <p>{todayDailyActivity?.solved ? "Done" : "Live"}</p>
            </article>
            <article>
              <h3>
                <i className="fa-solid fa-lightbulb" aria-hidden="true" />
                Hints
              </h3>
              <p>{hintQuota.remaining}/{hintQuota.limit}</p>
            </article>
            <article>
              <h3>
                <i className="fa-solid fa-cloud-arrow-up" aria-hidden="true" />
                Sync
              </h3>
              <p>{authenticated ? syncLabel : "Local"}</p>
            </article>
          </div>
        </motion.div>
        <motion.aside
          className="hero-side-stack"
          aria-label="Streak and session overview"
          initial={shouldReduceMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.34, delay: shouldReduceMotion ? 0 : 0.06, ease: [0.22, 1, 0.36, 1] }}
        >
          <article className="hero-side-card accent">
            <h3>
              <i className="fa-solid fa-fire" aria-hidden="true" />
              Streak Progress
            </h3>
            <div className="hero-side-metric-row">
              <div>
                <strong>{currentStreak}</strong>
                <span>Current Days</span>
              </div>
              <div>
                <strong>{bestStreak}</strong>
                <span>Best</span>
              </div>
            </div>
            <div className="hero-progress-track" role="presentation" aria-hidden="true">
              <motion.div
                initial={shouldReduceMotion ? false : { width: 0 }}
                animate={{ width: `${streakProgressWidth}%` }}
                transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </article>
          <article className="hero-side-card">
            <h3>
              <i className="fa-solid fa-wave-square" aria-hidden="true" />
              {sessionSignal.title}
            </h3>
            <p className="hero-rank-value">{sessionSignal.value}</p>
            <p className="hero-rank-copy">{sessionSignal.copy}</p>
            <div className="hero-side-chip-row">
              <span className="goal-chip complete">Best Sprint {bestSprintScore}</span>
              <span className={`goal-chip ${todayDailyActivity?.solved ? "complete" : "pending"}`}>
                {todayDailyActivity?.solved ? "Challenge ready" : "Daily challenge locked"}
              </span>
            </div>
          </article>
        </motion.aside>
      </section>

      <Suspense fallback={<section className="glass loading-card">Loading puzzle...</section>}>
        {activePuzzle ? (
          <PuzzleCard
            puzzle={activePuzzle}
            mode={mode}
            deductionBoard={activePuzzle.kind === "deduction-grid" ? deductionBoard : null}
            selectedOption={selectedOption}
            blockedOptions={blockedOptions}
            attempts={attempts}
            hintUsed={hintUsed}
            onSelect={handleOptionSelect}
            onSubmit={() => {
              void submitAnswer();
            }}
            onUseHint={() => {
              void onUseHint();
            }}
            onDeductionToggle={(rowIndex, columnIndex) => {
              void handleDeductionToggle(rowIndex, columnIndex);
            }}
            disabled={interactionDisabled}
            statusText={statusText}
            remainingHints={hintQuota.remaining}
            boardComplete={boardComplete}
            headerMetricLabel={puzzleHeaderMetricLabel}
            headerMetricValue={puzzleHeaderMetricValue}
          />
        ) : (
          <section className="glass loading-card">Generating puzzle...</section>
        )}
      </Suspense>

      <section className="support-grid" aria-label="Session insights">
        <div className="support-stack">
          <section className="feedback-card glass reveal">
            <div className="feedback-head">
              <h2 className="section-title">
                <i className="bi bi-megaphone-fill" aria-hidden="true" />
                Session Result
              </h2>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={`${feedbackTone}:${resultBadgeLabel}`}
                  className={`result-badge ${feedbackTone}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  {resultBadgeLabel}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="feedback-copy-stack">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`${mode}:${feedbackTone}:${completionMoment.title}:${completionMoment.metric}`}
                  className={`completion-band ${completionMoment.tone}`}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                >
                  <span className="completion-band-icon" aria-hidden="true">
                    <i className={completionMoment.icon} />
                  </span>
                  <span className="completion-band-copy">
                    <strong>{completionMoment.title}</strong>
                    <span>{completionMoment.copy}</span>
                  </span>
                  <span className="completion-band-metric">{completionMoment.metric}</span>
                </motion.div>
              </AnimatePresence>
              <p>{feedbackText}</p>
            </div>
            <div className="feedback-actions">
              <button type="button" className="secondary-btn" onClick={() => void shareResult()}>
                <i className="bi bi-share-fill" aria-hidden="true" />
                Share Result
              </button>
              {mode === "daily" && todayDailyActivity?.solved ? (
                <button type="button" className="secondary-btn" onClick={() => void shareChallenge()}>
                  <i className="fa-solid fa-link" aria-hidden="true" />
                  {authenticated ? "Share Cloud Challenge" : "Share Guest Challenge"}
                </button>
              ) : null}
              {mode === "practice" ? (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    void resetRound("practice", practiceIndex + 1);
                  }}
                >
                  <i className="fa-solid fa-forward" aria-hidden="true" />
                  Next Practice Board
                </button>
              ) : null}
              {mode === "sprint" && sprintSecondsLeft <= 0 ? (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => {
                    void resetRound("sprint");
                  }}
                >
                  <i className="fa-solid fa-rotate-right" aria-hidden="true" />
                  Restart Sprint
                </button>
              ) : null}
            </div>
            {shareFeedback ? <p className="share-note">{shareFeedback}</p> : null}
          </section>

          {!authenticated ? (
            <section className="callout-card glass reveal" aria-label="Account callout">
              <div className="feedback-head">
                <h2 className="section-title">
                  <i className="fa-solid fa-user-shield" aria-hidden="true" />
                  Guest Mode
                </h2>
                <span className="result-badge neutral">Local First</span>
              </div>
              <p>
                Solve offline as a guest, then move to the Account page when you want verified sync, leaderboard access,
                and server-backed daily challenge links.
              </p>
            </section>
          ) : null}

          {challengePayload ? (
            <section className="challenge-card glass reveal" aria-label="Guest daily challenge">
              <div className="feedback-head">
                <h2 className="section-title">
                  <i className="fa-solid fa-user-group" aria-hidden="true" />
                  Guest Challenge
                </h2>
                <span className="result-badge neutral">{challengePayload.date === today ? "Live" : "Archived"}</span>
              </div>
              <p>
                {challengePayload.challenger} challenged you on {challengePayload.date} with target score {challengePayload.targetScore},
                target time {challengePayload.targetTimeTaken}s, difficulty {challengePayload.difficulty}.
              </p>
              <p>
                {challengePayload.date === today
                  ? todayDailyActivity?.solved
                    ? todayDailyActivity.score >= challengePayload.targetScore &&
                      todayDailyActivity.timeTaken <= challengePayload.targetTimeTaken
                      ? "Challenge beaten."
                      : "Solve faster or score higher to beat this challenge."
                    : "Solve today’s daily puzzle to answer the challenge."
                  : "Guest challenge links are same-day friendly. Open it again on the target date to play it live."}
              </p>
            </section>
          ) : null}
        </div>

        <Suspense fallback={<section className="glass loading-card">Loading streak panel...</section>}>
          <section id="streak">
            <StreakPanel currentStreak={currentStreak} bestStreak={bestStreak} unlockedAchievements={unlockedAchievements} />
          </section>
        </Suspense>
      </section>

      <Suspense fallback={<section className="glass loading-card">Loading heatmap...</section>}>
        <Heatmap year={selectedYear} years={years} activities={activities} onYearChange={setSelectedYear} />
      </Suspense>
    </div>
  );
}

export default HomePage;
