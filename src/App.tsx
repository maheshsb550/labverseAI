import { useCallback, useEffect, useState } from "react";
import { HomePage, type SubjectId } from "./pages/HomePage";
import { DdcoLab } from "./experiments/DdcoLab";
import { ChemistryLab } from "./experiments/ChemistryLab";
import { IoTLab } from "./experiments/IoTLab";
import { PhysicsLab } from "./experiments/PhysicsLab";

type ActiveRoute = "home" | SubjectId;

const VALID_SUBJECTS: readonly SubjectId[] = ["chemistry", "iot", "ddco", "physics"];

function readRouteFromHash(): ActiveRoute {
  if (typeof window === "undefined") return "home";
  const cleaned = window.location.hash.replace(/^#\/?/, "").trim().toLowerCase();
  if ((VALID_SUBJECTS as readonly string[]).includes(cleaned)) {
    return cleaned as SubjectId;
  }
  return "home";
}

export function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => readRouteFromHash());

  useEffect(() => {
    const onHashChange = () => {
      setRoute(readRouteFromHash());
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const navigate = useCallback((next: ActiveRoute) => {
    setRoute(next);
    const targetHash = next === "home" ? "#/" : `#/${next}`;
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, []);

  const handleBackHome = useCallback(() => navigate("home"), [navigate]);

  switch (route) {
    case "ddco":
      return <DdcoLab onBackHome={handleBackHome} />;
    case "chemistry":
      return <ChemistryLab onBackHome={handleBackHome} />;
    case "iot":
      return <IoTLab onBackHome={handleBackHome} />;
    case "physics":
      return <PhysicsLab onBackHome={handleBackHome} />;
    case "home":
    default:
      return <HomePage onSelectSubject={(subject) => navigate(subject)} />;
  }
}

export default App;
