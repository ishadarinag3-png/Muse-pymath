import { Link } from "react-router-dom";
import { useAcademy } from "../lib/progress";
import { PageHeader } from "./PageHeader";

/** `Tx` — the catch-all route: "Page unavailable". */
export function NotFound() {
  const { label } = useAcademy();
  return (
    <>
      <PageHeader
        title={label("Page unavailable", "ਸਫ਼ਾ ਉਪਲਬਧ ਨਹੀਂ")}
        description={label(
          "This page is outside the current curriculum.",
          "ਇਹ ਸਫ਼ਾ ਮੌਜੂਦਾ ਪਾਠਕ੍ਰਮ ਤੋਂ ਬਾਹਰ ਹੈ।",
        )}
      />
      <Link className="button primary" to="/">
        {label("Return to dashboard", "ਡੈਸ਼ਬੋਰਡ ਉੱਤੇ ਮੁੜੋ")}
      </Link>
    </>
  );
}
