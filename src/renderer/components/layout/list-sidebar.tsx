import { Button } from "#components/ui/button"
import { useAppContext } from "#hooks/common/usePageContext";
import { Clapperboard, Film, Gamepad2, History, Images, Settings, Sparkles, Tv } from "lucide-react"
import { Link, useLocation } from "react-router";

const ListSidebar = () => {

    const { setShowHistoryModal, setShowSettingsModal, counts } = useAppContext();

    const handleOpenHistory = () => {
        setShowHistoryModal(true);
    }

    const handleOpenSettings = () => {
        setShowSettingsModal(true);
    }

    const currentPath = useLocation().pathname;

    return (
        <aside className="hidden w-60 shrink-0 flex-col rounded-2xl border border-white/8 bg-black/25 p-4 shadow-2xl backdrop-blur-xl lg:flex">
            <div className="mb-9 flex items-center gap-3 px-2 pt-1">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-200/15 bg-cyan-300/10 text-cyan-100">
                    <Film size={18} />
                </div>
                <div>
                    <div className="text-sm font-medium tracking-wide">FRAME</div>
                    <div className="text-[10px] uppercase tracking-[0.2em] text-white/35">Media manager</div>
                </div>
            </div>
            <div className="mb-2 px-2 text-[10px] font-medium uppercase tracking-[0.2em] text-white/35">Your library</div>
            <div className="flex justify-between flex-col h-full">
                <nav className="flex flex-col gap-1">
                    <Link to="/movies" >
                        <Button type="button" variant="ghost" className={`h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${currentPath === "/movies" ? "border border-white/10 bg-white/8 text-white/90 hover:bg-white/10 hover:text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}>
                            <Clapperboard size={16} className="text-cyan-100/80" /> Movies <span className="ml-auto text-xs text-white/40">{counts?.movies && counts.movies > 0 ? counts.movies : "—"}</span>
                        </Button>
                    </Link>
                    <Link to="/tv">
                        <Button type="button" variant="ghost" className={`h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${currentPath === "/tv" ? "border border-white/10 bg-white/8 text-white/90 hover:bg-white/10 hover:text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}>
                            <Tv size={16} className="text-white/40" /> TV shows <span className="ml-auto text-xs text-white/40">{counts?.tvShows && counts.tvShows > 0 ? counts.tvShows : "—"}</span>
                        </Button>
                    </Link>
                    <Link to="/anime" >
                        <Button type="button" variant="ghost" className={`h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${currentPath === "/anime" ? "border border-white/10 bg-white/8 text-white/90 hover:bg-white/10 hover:text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}>
                            <Sparkles size={16} className="text-white/40" />Anime <span className="ml-auto text-xs text-white/40">{counts?.anime && counts.anime > 0 ? counts.anime : "—"}</span>
                        </Button>
                    </Link>
                    <Link to="/games" >
                        <Button type="button" variant="ghost" className={`h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${currentPath === "/games" ? "border border-white/10 bg-white/8 text-white/90 hover:bg-white/10 hover:text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}>
                            <Gamepad2 size={16} className="text-white/40" />Games <span className="ml-auto text-xs text-white/40">{counts?.games && counts.games > 0 ? counts.games : "—"}</span>
                        </Button>
                    </Link>
                    <Button type="button" variant="ghost" className={`h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${currentPath === "/galleries" ? "border border-white/10 bg-white/8 text-white/90 hover:bg-white/10 hover:text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}>
                        <Images size={16} className="text-white/40" />Galleries <span className="ml-auto text-xs text-white/40">{counts?.galleries && counts.galleries > 0 ? counts.galleries : "—"}</span>
                    </Button>
                </nav>
                <nav className="flex flex-col gap-1">
                    <Button type="button" variant="ghost" onClick={handleOpenHistory} className="mt-3 h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/55 hover:bg-white/10 hover:text-white">
                        <History size={16} className="text-white/45" />History
                    </Button>
                    <Button type="button" variant="ghost" onClick={handleOpenSettings} className="mt-1 h-auto w-full justify-start cursor-pointer gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/55 hover:bg-white/10 hover:text-white">
                        <Settings size={16} className="text-white/45" />Settings
                    </Button>
                </nav>
            </div>
        </aside>
    )
}

export default ListSidebar
