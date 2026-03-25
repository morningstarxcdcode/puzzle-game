import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { dbApi } from "../features/sync/clientGateway";
import type { ActivityRecord } from "../features/sync/types";
import { getTodayDateKey } from "../lib/date";
import { fetchChallenge } from "../store/challengeSlice";
import { useAppDispatch, useAppSelector } from "../store/hooks";

export const ChallengePage = (): JSX.Element => {
  const { code = "" } = useParams();
  const dispatch = useAppDispatch();
  const challengeState = useAppSelector((state) => state.challenge);
  const [todayActivity, setTodayActivity] = useState<ActivityRecord>();
  const today = getTodayDateKey();

  useEffect(() => {
    if (!code) {
      return;
    }

    void dispatch(fetchChallenge(code));
  }, [code, dispatch]);

  useEffect(() => {
    if (challengeState.challenge?.date !== today) {
      setTodayActivity(undefined);
      return;
    }

    const loadTodayActivity = async (): Promise<void> => {
      setTodayActivity(await dbApi.getDailyActivityByDate(today));
    };

    void loadTodayActivity();
  }, [challengeState.challenge?.date, today]);

  const verdict = useMemo(() => {
    const challenge = challengeState.challenge;
    if (!challenge) {
      return "Challenge unavailable.";
    }

    if (challenge.date !== today) {
      return "This challenge is archived. Open the home page on the target date to answer it live.";
    }

    if (!todayActivity?.solved) {
      return "Solve today’s daily puzzle to answer this challenge.";
    }

    return todayActivity.score >= challenge.targetScore && todayActivity.timeTaken <= challenge.targetTimeTaken
      ? "Challenge beaten."
      : "Score higher or solve faster to beat this challenge.";
  }, [challengeState.challenge, today, todayActivity]);

  return (
    <section className="page-panel glass reveal" aria-label="Challenge page">
      <div className="page-split-hero">
        <div>
          <p className="kicker font-open-semi-condensed">Challenge</p>
          <h1>Friend showdown</h1>
          <p className="page-copy">Open the home page to solve the current daily puzzle, then come back to compare your result.</p>
        </div>
        {challengeState.challenge ? (
          <div className="page-metric-strip">
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Target Score</span>
              <strong className="page-stat-value">{challengeState.challenge.targetScore}</strong>
            </article>
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Target Time</span>
              <strong className="page-stat-value">{challengeState.challenge.targetTimeTaken}s</strong>
            </article>
            <article className="page-stat-card">
              <span className="page-stat-label font-open-semi-condensed">Difficulty</span>
              <strong className="page-stat-value">D{challengeState.challenge.difficulty}</strong>
            </article>
          </div>
        ) : null}
      </div>

      {challengeState.status === "loading" ? <p>Loading challenge…</p> : null}
      {challengeState.status === "error" ? <p>{challengeState.error}</p> : null}

      {challengeState.challenge ? (
        <article className="challenge-detail-card">
          <div className="feedback-head">
            <h2 className="section-title">
              <i className="fa-solid fa-user-group" aria-hidden="true" />
              {challengeState.challenge.challenger}
            </h2>
            <span className={`result-badge ${verdict === "Challenge beaten." ? "success" : "neutral"}`}>
              {challengeState.challenge.date === today ? "Live" : "Archive"}
            </span>
          </div>
          <ul className="metric-list">
            <li>Date: {challengeState.challenge.date}</li>
            <li>Target score: {challengeState.challenge.targetScore}</li>
            <li>Target time: {challengeState.challenge.targetTimeTaken}s</li>
            <li>Difficulty: D{challengeState.challenge.difficulty}</li>
            <li>Expires: {new Date(challengeState.challenge.expiresAt).toLocaleString()}</li>
          </ul>
          <p className="share-note">{verdict}</p>
          <Link to="/" className="primary-btn">
            <i className="fa-solid fa-puzzle-piece" aria-hidden="true" />
            Play Today’s Puzzle
          </Link>
        </article>
      ) : null}
    </section>
  );
};
