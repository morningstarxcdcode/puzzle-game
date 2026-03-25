import { useEffect } from "react";
import { buildApiUrl } from "../lib/api";
import { fetchLeaderboard, setSelectedDate } from "../store/leaderboardSlice";
import { useAppDispatch, useAppSelector } from "../store/hooks";

export const LeaderboardPage = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const leaderboard = useAppSelector((state) => state.leaderboard);
  const session = useAppSelector((state) => state.session);
  const topEntry = leaderboard.entries[0];
  const currentUserEntry = leaderboard.entries.find((entry) => entry.isCurrentUser);
  const showMobileEmptyState = leaderboard.status === "ready" && leaderboard.entries.length === 0;

  useEffect(() => {
    if (!session.authenticated) {
      return;
    }

    void dispatch(fetchLeaderboard(leaderboard.selectedDate));
  }, [dispatch, leaderboard.selectedDate, session.authenticated]);

  if (!session.authenticated) {
    return (
      <section className="page-panel glass reveal" aria-label="Leaderboard sign-in">
        <div className="page-split-hero">
          <div>
            <p className="kicker font-open-semi-condensed">Leaderboard</p>
            <h1>Verified daily rankings</h1>
            <p className="page-copy">
              Leaderboard entries only include signed-in, server-verified daily scores. Guest play still works, but it stays local.
            </p>
          </div>
          <div className="page-metric-strip">
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Access</span>
              <strong className="page-stat-value">Cloud</strong>
            </article>
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Daily Scope</span>
              <strong className="page-stat-value">Top 100</strong>
            </article>
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Guest Mode</span>
              <strong className="page-stat-value">Local</strong>
            </article>
          </div>
        </div>
        <div className="page-cta-row">
          {session.authAvailable ? (
            <a
              href={buildApiUrl(`/api/v1/auth/signin/google?callbackUrl=${encodeURIComponent(`${window.location.origin}/leaderboard`)}`)}
              className="primary-btn"
            >
              <i className="fa-brands fa-google" aria-hidden="true" />
              Sign In To View Leaderboard
            </a>
          ) : (
            <p>Google auth is not configured on the backend yet.</p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="page-panel glass reveal" aria-label="Leaderboard page">
      <div className="page-split-hero">
        <div>
          <p className="kicker font-open-semi-condensed">Leaderboard</p>
          <h1>Daily verified top 100</h1>
          <p className="page-copy">Scores are ranked by higher score first, then lower solve time.</p>
          <div className="leaderboard-toolbar">
            <label htmlFor="leaderboard-date" className="font-open-semi-condensed">
              <i className="fa-solid fa-calendar-day" aria-hidden="true" />
              Date
            </label>
            <input
              id="leaderboard-date"
              type="date"
              value={leaderboard.selectedDate}
              onChange={(event) => {
                dispatch(setSelectedDate(event.target.value));
              }}
            />
          </div>
        </div>
        <div className="page-metric-strip">
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Entries</span>
            <strong className="page-stat-value">{leaderboard.entries.length || 0} rows</strong>
          </article>
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Best Score</span>
            <strong className="page-stat-value">{topEntry ? `${topEntry.score} pts` : "--"}</strong>
          </article>
          <article className="page-stat-card">
            <span className="page-stat-label font-open-semi-condensed">Your Rank</span>
            <strong className="page-stat-value">{currentUserEntry ? `#${currentUserEntry.rank}` : "--"}</strong>
          </article>
        </div>
      </div>

      {leaderboard.status === "loading" ? <p>Loading leaderboard…</p> : null}
      {leaderboard.status === "error" ? <p>{leaderboard.error}</p> : null}

      {(leaderboard.entries.length > 0 || showMobileEmptyState) && (
        <div className="leaderboard-mobile-list" role="region" aria-label="Mobile leaderboard">
          {leaderboard.entries.length > 0 ? (
            leaderboard.entries.map((entry) => (
              <article
                key={`mobile-${entry.userId}-${entry.rank}`}
                className={`leaderboard-mobile-card ${entry.isCurrentUser ? "current-user" : ""}`}
              >
                <div className="leaderboard-mobile-head">
                  <span className="leaderboard-rank-chip">#{entry.rank}</span>
                  {entry.isCurrentUser ? <span className="leaderboard-current-chip">Current Player</span> : null}
                </div>
                <p className="leaderboard-mobile-name">{entry.name}</p>
                <div className="leaderboard-mobile-metrics">
                  <article>
                    <span>Score</span>
                    <strong>{entry.score} pts</strong>
                  </article>
                  <article>
                    <span>Time</span>
                    <strong>{entry.timeTaken}s</strong>
                  </article>
                  <article>
                    <span>Difficulty</span>
                    <strong>D{entry.difficulty}</strong>
                  </article>
                </div>
              </article>
            ))
          ) : (
            <p className="leaderboard-mobile-empty">No verified scores yet for this day.</p>
          )}
        </div>
      )}

      <div className="leaderboard-table-wrap crystal-table-wrap">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Player</th>
              <th>Score</th>
              <th>Time</th>
              <th>Difficulty</th>
            </tr>
          </thead>
          <tbody>
            {leaderboard.entries.length > 0 ? (
              leaderboard.entries.map((entry) => (
                <tr key={`${entry.userId}-${entry.rank}`} className={entry.isCurrentUser ? "current-user" : ""}>
                  <td>{entry.rank}</td>
                  <td>{entry.name}</td>
                  <td>{entry.score}</td>
                  <td>{entry.timeTaken}s</td>
                  <td>D{entry.difficulty}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={5}>No verified scores yet for this day.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};
