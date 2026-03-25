import { useCallback, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BRAND_COLORS } from "../../lib/theme";
import type { AchievementState } from "../sync/types";
import { listUnlockedMilestones } from "./streakUtils";

type StreakPanelProps = {
  currentStreak: number;
  bestStreak: number;
  unlockedAchievements: AchievementState[];
};

const achievementLabel: Record<AchievementState["type"], string> = {
  streak_7: "7-Day Streak",
  streak_30: "30-Day Streak",
  streak_100: "100-Day Streak",
  perfect_day: "Perfect Day",
  consistency_master: "Consistency Master"
};

export const StreakPanel = ({
  currentStreak,
  bestStreak,
  unlockedAchievements
}: StreakPanelProps): JSX.Element => {
  const unlockedMilestones = listUnlockedMilestones(currentStreak);
  const [shareMessage, setShareMessage] = useState("");
  const shouldReduceMotion = useReducedMotion();

  const shareStreakCard = useCallback(async (): Promise<void> => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 340;
      canvas.height = 180;
      const context = canvas.getContext("2d");
      if (!context) {
        setShareMessage("Share unavailable.");
        return;
      }

      context.fillStyle = BRAND_COLORS.white;
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = BRAND_COLORS.deepIndigo;
      context.font = "700 20px Poppins";
      context.fillText("Daily Puzzle Streak", 18, 34);

      context.fillStyle = BRAND_COLORS.slate;
      context.font = "600 14px Open Sans";
      context.fillText(`Current: ${currentStreak} days`, 18, 72);
      context.fillText(`Best: ${bestStreak} days`, 18, 98);

      context.fillStyle = BRAND_COLORS.cobalt;
      context.font = "600 12px Open Sans";
      context.fillText(`Milestones: ${unlockedMilestones.join(", ") || "none"}`, 18, 130);

      const canCopyImage = "ClipboardItem" in window && Boolean(navigator.clipboard?.write);
      if (canCopyImage) {
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, "image/png");
        });
        if (blob) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          setShareMessage("Streak image copied.");
          return;
        }
      }

      await navigator.clipboard.writeText(`Current streak: ${currentStreak} days | Best streak: ${bestStreak} days`);
      setShareMessage("Streak summary copied.");
    } catch {
      setShareMessage("Clipboard access unavailable.");
    }
  }, [bestStreak, currentStreak, unlockedMilestones]);

  return (
    <section className="streak-card glass reveal" aria-label="Streak overview">
      <div className="streak-metrics">
        <article>
          <h3>
            <i className="fa-solid fa-fire" aria-hidden="true" />
            Current Streak
          </h3>
          <p className="streak-value" data-testid="current-streak-value">
            <span className="streak-number">{currentStreak}</span>
            <span className="streak-unit">days</span>
          </p>
        </article>
        <article>
          <h3>
            <i className="fa-solid fa-trophy" aria-hidden="true" />
            Best Streak
          </h3>
          <p className="streak-value" data-testid="best-streak-value">
            <span className="streak-number">{bestStreak}</span>
            <span className="streak-unit">days</span>
          </p>
        </article>
      </div>

      <div>
        <h3>
          <i className="bi bi-flag-fill" aria-hidden="true" />
          Milestones
        </h3>
        <ul className="milestone-list">
          {[7, 30, 100].map((milestone) => {
            const active = unlockedMilestones.includes(milestone);
            return (
              <motion.li
                key={milestone}
                className={active ? "unlocked" : "locked"}
                animate={
                  active && !shouldReduceMotion
                    ? {
                        scale: [1, 1.04, 1]
                      }
                    : undefined
                }
                transition={
                  active && !shouldReduceMotion
                    ? {
                        duration: 1.2,
                        repeat: Number.POSITIVE_INFINITY,
                        ease: "easeInOut"
                      }
                    : undefined
                }
              >
                <i className={`fa-solid ${active ? "fa-fire-flame-curved" : "fa-medal"}`} aria-hidden="true" />
                {milestone}-day
              </motion.li>
            );
          })}
        </ul>
      </div>

      <div className="achievement-block">
        <h3>
          <i className="bi bi-stars" aria-hidden="true" />
          Achievements
        </h3>
        <ul className="achievement-list">
          {unlockedAchievements.length ? (
            unlockedAchievements.map((achievement) => (
              <li key={achievement.type}>
                <i className="fa-solid fa-award" aria-hidden="true" />
                <span>{achievementLabel[achievement.type]}</span>
                <strong>x{achievement.count}</strong>
              </li>
            ))
          ) : (
            <li>
              <i className="fa-regular fa-star" aria-hidden="true" />
              <span>Solve more puzzles to unlock achievements.</span>
            </li>
          )}
        </ul>
      </div>

      <div className="feedback-actions">
        <button type="button" className="secondary-btn" onClick={() => void shareStreakCard()}>
          <i className="fa-solid fa-share-nodes" aria-hidden="true" />
          Share Streak
        </button>
      </div>
      {shareMessage ? <p className="share-note">{shareMessage}</p> : null}
    </section>
  );
};
