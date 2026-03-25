import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Outlet, Route, Routes } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "./store/hooks";
import { fetchSession, mergeLocalHistory } from "./store/sessionSlice";
import "./styles/global.css";
import "./styles/app.css";

const Header = lazy(async () => {
  const module = await import("./components/Header");
  return { default: module.Header };
});

const Footer = lazy(async () => {
  const module = await import("./components/Footer");
  return { default: module.Footer };
});

const HomePage = lazy(async () => {
  const module = await import("./pages/HomePage");
  return { default: module.default };
});

const AccountPage = lazy(async () => {
  const module = await import("./pages/AccountPage");
  return { default: module.AccountPage };
});

const LeaderboardPage = lazy(async () => {
  const module = await import("./pages/LeaderboardPage");
  return { default: module.LeaderboardPage };
});

const ChallengePage = lazy(async () => {
  const module = await import("./pages/ChallengePage");
  return { default: module.ChallengePage };
});

const AppLayout = (): JSX.Element => {
  const dispatch = useAppDispatch();
  const session = useAppSelector((state) => state.session);

  useEffect(() => {
    if (session.status === "idle") {
      void dispatch(fetchSession());
    }
  }, [dispatch, session.status]);

  useEffect(() => {
    if (!session.authenticated || !session.user?.id || session.mergeStatus !== "idle") {
      return;
    }

    void dispatch(mergeLocalHistory(session.user.id))
      .unwrap()
      .catch(() => undefined)
      .finally(() => {
        void dispatch(fetchSession());
      });
  }, [dispatch, session.authenticated, session.mergeStatus, session.user?.id]);

  return (
    <div className="app-shell">
      <Suspense fallback={<header className="header glass">Loading...</header>}>
        <Header />
      </Suspense>
      <main className="shell-main" aria-live="polite">
        <Suspense fallback={<section className="glass loading-card">Loading…</section>}>
          <Outlet />
        </Suspense>
      </main>
      <Suspense fallback={null}>
        <Footer />
      </Suspense>
    </div>
  );
};

function App(): JSX.Element {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppLayout />}>
          <Route index element={<HomePage />} />
          <Route path="account" element={<AccountPage />} />
          <Route path="leaderboard" element={<LeaderboardPage />} />
          <Route path="challenge/:code" element={<ChallengePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
