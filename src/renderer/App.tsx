import { DarkGradientBg } from "#components/ui/background";
import { Toaster } from "#components/ui/toast";
import { Routes, Route, Navigate } from "react-router";
import { Dialog } from "#components/ui/dialog";
import { useAppContext } from "#hooks/common/usePageContext";
import { lazy, Suspense } from "react";
import WindowTitlebar from "#components/layout/window-titlebar";
import HistoryModal from "#components/modals/history";
import { LoaderCircle } from "lucide-react";

const MovieListPage = lazy(() => import("./pages/movie-list"));
const MovieDetailsPage = lazy(() => import("./pages/movie-details"));
const AnimeListPage = lazy(() => import("./pages/anime-list"));
const AnimeDetailsPage = lazy(() => import("./pages/anime-details"));
const SettingsModal = lazy(() => import("#components/modals/settings"));

const App = () => {

    const { showSettingsModal, setShowSettingsModal, showHistoryModal, setShowHistoryModal } = useAppContext();

    return (
        <>
            <DarkGradientBg>
                <div className="flex h-screen flex-col overflow-hidden">
                    <WindowTitlebar />
                    <div className="min-h-0 flex-1">
                        <Suspense
                            fallback={
                                <div className="flex h-full w-full flex-col items-center justify-center gap-3 text-white/55">
                                    <LoaderCircle size={26} className="animate-spin text-cyan-100/70" />
                                    <span className="text-xs tracking-wide">Loading…</span>
                                </div>
                            }
                        >
                            <Routes>
                                <Route path="/" element={<Navigate to="/movies" replace />} />
                                <Route path="/movies" element={<MovieListPage />} />
                                <Route path="/movies/:movieId" element={<MovieDetailsPage />} />
                                <Route path="/anime" element={<AnimeListPage />} />
                                <Route path="/anime/:animeId" element={<AnimeDetailsPage />} />
                            </Routes>
                        </Suspense>
                    </div>
                </div>
                <Toaster />

                <Suspense fallback={null}>
                    {showHistoryModal && (
                        <HistoryModal
                            open={showHistoryModal}
                            onOpenChange={setShowHistoryModal}
                        />
                    )}
                </Suspense>
                <Suspense fallback={null}>
                    {showSettingsModal && (
                        <SettingsModal
                            open={showSettingsModal}
                            onOpenChange={setShowSettingsModal}
                            onClose={() => setShowSettingsModal(false)}
                        />
                    )}
                </Suspense>
            </DarkGradientBg>
        </>
    )
}

export default App;
