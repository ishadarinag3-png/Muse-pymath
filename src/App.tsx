/**
 * App shell: BrowserRouter with basename from Vite's BASE_URL (the same
 * value as the build `base`, default "/Muse-pymath/"), the 13 routes
 * exactly as the v12 bundle has them, the Academy provider, a single
 * app-level error boundary, and <Suspense> around the four lazy routes.
 *
 * Routes (bundle order): / (Dashboard), roadmap, mathematics, python, ml,
 * lessons/:id (lazy LessonRoute), math-lab (lazy MathLab), python-lab
 * (lazy PythonLab), practice, projects (lazy ProjectsWorkshop), progress,
 * settings, * (NotFound).
 */
import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AcademyProvider } from "./lib/progress";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Loading } from "./components/Loading";
import { Layout } from "./components/Layout";
import { Dashboard } from "./components/Dashboard";
import { CoursePage } from "./components/CoursePage";
import { Roadmap } from "./components/Roadmap";
import { PracticePage } from "./components/PracticePage";
import { ProgressPage } from "./components/ProgressPage";
import { SettingsPage } from "./components/SettingsPage";
import { NotFound } from "./components/NotFound";

const LessonRoute = lazy(() =>
  import("./components/LessonPage").then((module) => ({ default: module.LessonRoute })),
);
const MathLab = lazy(() =>
  import("./components/MathLab").then((module) => ({ default: module.default })),
);
const PythonLab = lazy(() =>
  import("./components/PythonLab").then((module) => ({ default: module.default })),
);
const ProjectsWorkshop = lazy(() =>
  import("./components/ProjectsWorkshop").then((module) => ({
    default: module.ProjectsWorkshop,
  })),
);

export default function App() {
  return (
    <ErrorBoundary>
      <AcademyProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="roadmap" element={<Roadmap />} />
              <Route path="mathematics" element={<CoursePage course="math" />} />
              <Route path="python" element={<CoursePage course="python" />} />
              <Route path="ml" element={<CoursePage course="ml" />} />
              <Route
                path="lessons/:id"
                element={
                  <Suspense fallback={<Loading />}>
                    <LessonRoute />
                  </Suspense>
                }
              />
              <Route
                path="math-lab"
                element={
                  <Suspense fallback={<Loading />}>
                    <MathLab />
                  </Suspense>
                }
              />
              <Route
                path="python-lab"
                element={
                  <Suspense fallback={<Loading />}>
                    <PythonLab />
                  </Suspense>
                }
              />
              <Route path="practice" element={<PracticePage />} />
              <Route
                path="projects"
                element={
                  <Suspense fallback={<Loading />}>
                    <ProjectsWorkshop />
                  </Suspense>
                }
              />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AcademyProvider>
    </ErrorBoundary>
  );
}
