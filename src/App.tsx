import { Routes, Route, Link, useParams } from "react-router-dom";
import { scenarios } from "./scenarios";
import "./styles.css";

function Home() {
  return (
    <div className="app">
      <header className="app-header">
        <h1>Hover Detector</h1>
        <p>
          {scenarios.length} hover challenges. Pick one to try.
        </p>
      </header>
      <div className="card-grid">
        {scenarios.map((s) => (
          <Link key={s.id} to={`/example/${s.id}`} className="scenario-link">
            <div className="hover-card preview">
              <div className="card-header">
                <span className="card-number">#{s.number}</span>
                <h2>{s.title}</h2>
              </div>
              <p className="card-description">{s.description}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

function ScenarioPage() {
  const { id } = useParams();
  const scenario = scenarios.find((s) => s.id === id);

  if (!scenario) {
    return (
      <div className="app">
        <h1>Scenario not found</h1>
        <Link to="/" className="back-link">
          Back to all scenarios
        </Link>
      </div>
    );
  }

  const Component = scenario.component;

  return (
    <div className="app scenario-page">
      <nav className="scenario-nav">
        <Link to="/" className="back-link">
          ← All scenarios
        </Link>
      </nav>
      <Component />
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/example/:id" element={<ScenarioPage />} />
    </Routes>
  );
}
