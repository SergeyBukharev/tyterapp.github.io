import SiteLayout from "./SiteLayout.jsx";
import { useLanguage } from "./i18n.js";
import SiteSkeleton from "./SiteSkeleton.jsx";
import "./case-page.css";

export default function CaseLoading() {
  const english = useLanguage() === "en";
  return (
    <SiteLayout
      page="case"
      title={english ? "From a line to a frame" : "От строки к кадру"}
      description={
        english
          ? "The making of Tyter. A product case study."
          : "Как создавался Tyter. Продуктовый кейс."
      }
    >
      <SiteSkeleton />
    </SiteLayout>
  );
}
