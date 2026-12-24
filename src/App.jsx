import { Suspense, lazy, useEffect } from "react";
import { Route, Routes } from "react-router-dom";
import Confetti from "./components/fx/Confetti";
import CursorSpark from "./components/fx/CursorSpark";
import Footer from "./components/layout/Footer";
import Nav from "./components/layout/Nav";
import ScrollManager from "./components/layout/ScrollManager";
import { visitorNumber } from "./lib/wallApi";
import Home from "./pages/Home";

/*
 * Each page loads on its first visit; the home page ships with the app.
 * After a new deploy, a tab opened earlier still asks for the old page
 * files, which are gone: reload once to pick up the new build instead of
 * failing on a blank screen.
 */
const RELOADED = "page-reloaded";
const page = (load) => lazy(() => load()
  .then((module) => {
    try { sessionStorage.removeItem(RELOADED); } catch { /* storage is off */ }
    return module;
  })
  .catch((error) => {
    let reloaded = true;
    try {
      reloaded = sessionStorage.getItem(RELOADED) === "1";
      if (!reloaded) sessionStorage.setItem(RELOADED, "1");
    } catch { /* storage is off: don't risk a reload loop */ }
    if (reloaded) throw error;
    window.location.reload();
    return new Promise(() => {});
  }));

const About = page(() => import("./pages/About"));
const Works = page(() => import("./pages/Works"));
const Project = page(() => import("./pages/Project"));
const OffTheClock = page(() => import("./pages/OffTheClock"));
const Contact = page(() => import("./pages/Contact"));
const Wall = page(() => import("./pages/Wall"));
const NotFound = page(() => import("./pages/NotFound"));

function App() {
  // Count the visit once, whichever page someone lands on.
  useEffect(() => { visitorNumber(); }, []);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <ScrollManager />
      <CursorSpark />
      <Confetti />
      <Nav />
      <main id="main" className="main" tabIndex={-1}>
        <Suspense fallback={<div className="page-loading" />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/works" element={<Works />} />
            <Route path="/works/:slug" element={<Project />} />
            <Route path="/off-the-clock" element={<OffTheClock />} />
            <Route path="/wall" element={<Wall />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

export default App;
