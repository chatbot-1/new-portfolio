import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import About from "./components/About";
import Experience from "./components/Experience";
import Projects from "./components/Projects";
import Skills from "./components/Skills";
import OutsideWork from "./components/OutsideWork";
import SignalStrip from "./components/SignalStrip";
import Contact from "./components/Contact";
import Footer from "./components/Footer";

function App() {
  return (
    <div className="grain relative min-h-screen bg-paper text-ink">
      <Navbar />
      <main>
        <Hero />
        <About />
        <SignalStrip />
        <Projects />
        <Experience />
        <Skills />
        <OutsideWork />
        <Contact />
      </main>
      <Footer />
    </div>
  );
}

export default App;
