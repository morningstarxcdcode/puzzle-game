import { useEffect, useMemo, useState } from "react";
import { dbApi } from "../features/sync/clientGateway";
import { calculateBestStreak, calculateCurrentStreak } from "../features/streak/streakUtils";
import { buildApiUrl } from "../lib/api";
import { getTodayDateKey } from "../lib/date";
import { fetchSession, logoutSession } from "../store/sessionSlice";
import { useAppDispatch, useAppSelector } from "../store/hooks";

type LocalSummary = {
  solvedCount: number;
  currentStreak: number;
  bestStreak: number;
  bestSprintScore: number;
  unsyncedCount: number;
};

const defaultSummary: LocalSummary = {
  solvedCount: 0,
  currentStreak: 0,
  bestStreak: 0,
  bestSprintScore: 0,
  unsyncedCount: 0
};

export const AccountPage = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.session);
  const [localSummary, setLocalSummary] = useState<LocalSummary>(defaultSummary);

  useEffect(() => {
    const loadLocalSummary = async (): Promise<void> => {
      const [activities, bestSprintScore, dailyActivities] = await Promise.all([
        dbApi.getAllActivities(),
        dbApi.getBestSprintScore(),
        dbApi.getAllDailyActivities()
      ]);

      const today = getTodayDateKey();
      setLocalSummary({
        solvedCount: activities.filter((activity) => activity.solved).length,
        currentStreak: calculateCurrentStreak(activities, today),
        bestStreak: calculateBestStreak(activities),
        bestSprintScore,
        unsyncedCount: dailyActivities.filter((activity) => activity.solved && !activity.synced).length
      });
    };

    void loadLocalSummary();
  }, [session.mergeStatus]);

  const signInUrl = useMemo(() => {
    return buildApiUrl(`/api/v1/auth/signin/google?callbackUrl=${encodeURIComponent(`${window.location.origin}/account`)}`);
  }, []);

  return (
    <section className="page-panel glass reveal" aria-label="Account page">
      <div className="page-split-hero">
        <div>
          <p className="kicker font-open-semi-condensed">Account</p>
          <h1>Guest and cloud identity</h1>
          <p className="page-copy">
            Guest mode keeps everything local and offline. Google sign-in enables verified sync, leaderboard entries, and
            server-backed challenge links.
          </p>
        </div>
        <div className="page-metric-strip">
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Identity</span>
            <strong className="page-stat-value">{session.authenticated ? "Cloud" : "Guest"}</strong>
          </article>
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Solved</span>
            <strong className="page-stat-value">{localSummary.solvedCount}</strong>
          </article>
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Current Streak</span>
            <strong className="page-stat-value">{localSummary.currentStreak}</strong>
          </article>
        </div>
      </div>

      <div className="account-grid">
        <article className="subpanel">
          <h2 className="section-title">
            <i className="fa-solid fa-user-circle" aria-hidden="true" />
            Profile
          </h2>
          <span className={`result-badge ${session.authenticated ? "success" : "neutral"}`}>
            {session.authenticated ? "Signed In" : "Guest"}
          </span>
          {session.authenticated && session.user ? (
            <>
              <p className="profile-name">{session.user.name ?? "Bluestock Player"}</p>
              <p>{session.user.email ?? "Google account connected"}</p>
              {session.user.image ? <img src={session.user.image} alt="" className="profile-avatar" /> : null}
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  void dispatch(logoutSession());
                }}
              >
                <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <p>Playing as a guest. Progress stays on this device until you sign in.</p>
              {session.authAvailable ? (
                <a href={signInUrl} className="primary-btn">
                  <i className="fa-brands fa-google" aria-hidden="true" />
                  Sign In With Google
                </a>
              ) : (
                <p>Google auth is not configured yet. Set backend auth env vars to enable sign-in.</p>
              )}
            </>
          )}
        </article>

        <article className="subpanel">
          <h2 className="section-title">
            <i className="fa-solid fa-cloud" aria-hidden="true" />
            Cloud summary
          </h2>
          {session.authenticated && session.stats ? (
            <ul className="metric-list">
              <li>Total solved: {session.stats.totalSolved}</li>
              <li>Average score: {session.stats.averageScore}</li>
              <li>Average time: {session.stats.averageTimeTaken}s</li>
              <li>Current streak: {session.stats.currentStreak}</li>
              <li>Best streak: {session.stats.bestStreak}</li>
              <li>Best sprint: {session.stats.bestSprintScore}</li>
            </ul>
          ) : (
            <p>Sign in to create a cloud profile and verified leaderboard history.</p>
          )}
          <button
            type="button"
            className="secondary-btn"
            onClick={() => {
              void dispatch(fetchSession());
            }}
          >
            <i className="fa-solid fa-rotate" aria-hidden="true" />
            Refresh Status
          </button>
          {session.mergeMessage ? <p className="share-note">{session.mergeMessage}</p> : null}
        </article>

        <article className="subpanel">
          <h2 className="section-title">
            <i className="fa-solid fa-hard-drive" aria-hidden="true" />
            Local profile
          </h2>
          <ul className="metric-list">
            <li>Total solved: {localSummary.solvedCount}</li>
            <li>Current streak: {localSummary.currentStreak}</li>
            <li>Best streak: {localSummary.bestStreak}</li>
            <li>Best sprint: {localSummary.bestSprintScore}</li>
            <li>Unsynced daily results: {localSummary.unsyncedCount}</li>
          </ul>
        </article>
      </div>
    </section>
  );
};
