import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    const stored = localStorage.getItem("lookupdb-theme") === "light";
    setLight(stored);
    document.documentElement.classList.toggle("light", stored);
    document.documentElement.classList.toggle("dark", !stored);
  }, []);
  function toggle() {
    const next = !light;
    setLight(next);
    localStorage.setItem("lookupdb-theme", next ? "light" : "dark");
    document.documentElement.classList.toggle("light", next);
    document.documentElement.classList.toggle("dark", !next);
  }
  return <Button variant="ghost" size="icon" aria-label={light ? "Activer le mode sombre" : "Activer le mode clair"} title={light ? "Mode sombre" : "Mode clair"} onClick={toggle}>{light ? <Moon className="size-4" /> : <Sun className="size-4" />}</Button>;
}