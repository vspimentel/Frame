import { DarkGradientBg } from "#components/ui/background";
import { Toaster } from "#components/ui/toast";
import { Routes, Route, Navigate, useLocation } from "react-router";
import { useAppContext } from "#hooks/common/usePageContext";
import { Suspense } from "react";
import WindowTitlebar from "#components/layout/window-titlebar";
import HistoryModal from "#components/modals/history";
import { LoaderCircle } from "lucide-react";
import SettingsModal from "#components/modals/settings";
import MovieListPage from "#pages/movie-list";
import MovieDetailsPage from "#pages/movie-details";
import AnimeListPage from "#pages/anime-list";
import AnimeDetailsPage from "#pages/anime-details";
import TvListPage from "#pages/tv-list";
import TvDetailsPage from "#pages/tv-details";
import GameListPage from "#pages/game-list";
import GameDetailsPage from "#pages/game-details";
import { ExtractionCenter } from "#components/layout/extraction-center";
import TrackingCenter from "#components/layout/tracking-center";


const App = () => {

    const { showSettingsModal, setShowSettingsModal, showHistoryModal, setShowHistoryModal } = useAppContext();

    const location = useLocation();
    const route = location.pathname.split("/")[1];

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
                                <Route path="/tv" element={<TvListPage />} />
                                <Route path="/tv/:tvShowId" element={<TvDetailsPage />} />
                                <Route path="/anime" element={<AnimeListPage />} />
                                <Route path="/anime/:animeId" element={<AnimeDetailsPage />} />
                                <Route path="/games" element={<GameListPage />} />
                                <Route path="/games/:gameId" element={<GameDetailsPage />} />
                            </Routes>
                        </Suspense>
                    </div>
                </div>
                <ExtractionCenter />
                <TrackingCenter />
                <Toaster />
                {showHistoryModal && (
                    <HistoryModal
                        open={showHistoryModal}
                        onOpenChange={setShowHistoryModal}
                    />
                )}
                {showSettingsModal && (
                    <SettingsModal
                        tab={route === "anime" || route === "tv" || route === "games" ? route : "movies"}
                        open={showSettingsModal}
                        onOpenChange={setShowSettingsModal}
                        onClose={() => setShowSettingsModal(false)}
                    />
                )}
            </DarkGradientBg>
        </>
    )
}

export default App;
