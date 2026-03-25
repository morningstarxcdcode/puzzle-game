import { NavLink } from "react-router-dom";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { buildApiUrl } from "../lib/api";
import { formatFriendlyDate, getTodayDateKey } from "../lib/date";
import { useAppDispatch, useAppSelector } from "../store/hooks";
import { logoutSession } from "../store/sessionSlice";

export const Header = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.session);
  const isOnline = useOnlineStatus();
  const signInUrl = buildApiUrl(`/api/v1/auth/signin/google?callbackUrl=${encodeURIComponent(`${window.location.origin}/account`)}`);
  const avatarFallback = (session.user?.name ?? "Guest")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const liveLabel = isOnline
    ? session.authenticated
      ? "Cloud Live"
      : "Guest Live"
    : session.authenticated
      ? "Cloud Queued"
      : "Offline Cache";

  return (
    <header className="header shell-header glass reveal" aria-label="Site header">
      <div className="header-main-row">
        <div className="header-brand-cluster">
          <NavLink to="/" className="logo-link" aria-label="Daily Puzzle Logic Game home">
            <picture className="brand-logo-wrap">
              <source srcSet="/assets/brand/logo/logo.webp" type="image/webp" />
              <source srcSet="/assets/brand/logo/logo.png" type="image/png" />
              <img src="/assets/brand/logo/logo.jpg" alt="Bluestock logo" className="brand-logo" loading="eager" />
            </picture>
          </NavLink>

          <nav className="top-nav" aria-label="Primary">
            <NavLink to="/">
              <i className="bi bi-puzzle-fill" aria-hidden="true" />
              Puzzle
            </NavLink>
            <NavLink to="/leaderboard">
              <i className="fa-solid fa-ranking-star" aria-hidden="true" />
              Leaderboard
            </NavLink>
            <NavLink to="/account">
              <i className="fa-solid fa-id-card" aria-hidden="true" />
              Account
            </NavLink>
            <a href="/#streak">
              <i className="fa-solid fa-fire-flame-curved" aria-hidden="true" />
              Streaks
            </a>
          </nav>
        </div>

        <div className="header-quick-actions">
          <span className={`header-live-pill ${isOnline ? "online" : "offline"}`}>
            <i className={`fa-solid ${isOnline ? "fa-circle" : "fa-cloud-slash"}`} aria-hidden="true" />
            {liveLabel}
          </span>
          <div className="header-avatar" aria-label={session.authenticated ? session.user?.name ?? "Signed in" : "Guest profile"}>
            {session.user?.image ? <img src={session.user.image} alt="" /> : <span>{avatarFallback || "G"}</span>}
          </div>
        </div>
      </div>

      <div className="status-group">
        <span className={`network-pill ${isOnline ? "online" : "offline"}`}>
          <i className={`bi ${isOnline ? "bi-cloud-check" : "bi-cloud-slash"}`} aria-hidden="true" />
          {isOnline ? "Online" : "Offline"}
        </span>
        <span className="sync-pill">
          <i className={`fa-solid ${session.authenticated ? "fa-badge-check" : "fa-user-secret"}`} aria-hidden="true" />
          {session.authenticated ? "Verified Mode" : "Guest mode"}
        </span>
        <span className="header-account-pill">
          <i className={`fa-solid ${session.authenticated ? "fa-circle-user" : "fa-hard-drive"}`} aria-hidden="true" />
          {session.authenticated ? session.user?.name ?? "Signed in" : "Guest"}
        </span>
        <span className="date-pill">
          <i className="bi bi-calendar3" aria-hidden="true" />
          {formatFriendlyDate(getTodayDateKey())}
        </span>
        {session.authenticated ? (
          <button
            type="button"
            className="header-auth-btn"
            onClick={() => {
              void dispatch(logoutSession());
            }}
          >
            <i className="fa-solid fa-arrow-right-from-bracket" aria-hidden="true" />
            Sign Out
          </button>
        ) : session.authAvailable ? (
          <a href={signInUrl} className="header-auth-btn">
            <i className="fa-brands fa-google" aria-hidden="true" />
            Sign In
          </a>
        ) : (
          <span className="header-auth-btn disabled">
            <i className="fa-solid fa-lock" aria-hidden="true" />
            Auth Off
          </span>
        )}
      </div>
    </header>
  );
};
