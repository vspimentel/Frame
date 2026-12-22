import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#components/ui/table";
import { useLetterboxdImport } from "#hooks/services/config/useLetterboxdImport";
import { useLetterboxdSession } from "#hooks/services/config/useLetterboxdSession";
import { getLanguageName, showToast } from "#utils/common";
import { Field, FieldLabel } from "#components/ui/field";
import { Clapperboard, Folder, Gamepad2, Images, KeyRound, Link2, LogIn, Network, Plus, RefreshCw, Settings2, Sparkles, Star, Tv, Video, X } from "lucide-react";
import { ChangeEvent, useRef, useState } from "react";
import { COMMON_LANGUAGES } from "#utils/constants";
import { useGetConfig } from "#hooks/services/config/useGetConfig";
import { AppConfig } from "#types/common";
import { useSetConfig } from "#hooks/services/config/useSetConfig";
import { useAnilistSession } from "#hooks/services/config/useAnilistSession";
import { useAnilistImport } from "#hooks/services/config/useAnilistImport";

function ConsoleAddressField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
    const separator = value.lastIndexOf(":");
    const ip = separator < 0 ? value : value.slice(0, separator);
    const port = separator < 0 ? "" : value.slice(separator + 1);

    return (
        <Field>
            <FieldLabel>{label}</FieldLabel>
            <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                <InputGroupAddon align="inline-start" className="pl-3 pr-1 text-white/35">
                    <Network size={14} />
                </InputGroupAddon>
                <InputGroupInput
                    placeholder="IP address"
                    value={ip}
                    className="min-w-0 flex-1 text-xs text-white/75 placeholder:text-white/35"
                    onChange={(event) => onChange(event.target.value + (port ? `:${port}` : ""))}
                />
                <InputGroupAddon align="inline-end" className="gap-2 pr-2 text-white/35" onClick={(event) => event.stopPropagation()}>
                    <span className="h-4 w-px bg-white/15" />
                    <InputGroupInput
                        placeholder="Port"
                        value={port}
                        className="w-12 flex-none px-0 text-xs text-white/75 placeholder:text-white/35"
                        onChange={(event) => {
                            const nextPort = event.target.value.replace(/\D/g, "").slice(0, 5);
                            onChange(nextPort ? `${ip}:${nextPort}` : ip);
                        }}
                    />
                </InputGroupAddon>
            </InputGroup>
        </Field>
    );
}

const LanguagePreference = ({ title, languages, onChange }: { title: string; languages: string[]; onChange: (languages: string[]) => void }) => {
    const [selectedLanguage, setSelectedLanguage] = useState<string | null>(null);

    const languageItems: SelectItem[] = [
        {
            value: "original",
            label: "Original"
        },
        ...COMMON_LANGUAGES.map((lang) => ({
            value: lang,
            label: getLanguageName(lang)
        })).sort((a, b) => a.label.localeCompare(b.label))
    ]

    const handleAddLanguage = () => {
        if (selectedLanguage && (selectedLanguage === "original" || COMMON_LANGUAGES.includes(selectedLanguage))) {
            onChange([...languages, selectedLanguage]);
            setSelectedLanguage(null);
        }
    }

    const handleRemoveLanguage = (language: string) => {
        onChange(languages.filter((lang) => lang !== language));
    }

    return (
        <Field>
            <FieldLabel>
                {title}
            </FieldLabel>
            <section className="min-w-0 overflow-hidden rounded-xl border border-white/8 bg-white/2.5">
                <div className="px-3.5 pt-3.5">
                    <div className="mb-3 flex items-center gap-1.5">
                        <Select value={selectedLanguage} onValueChange={setSelectedLanguage} items={languageItems}>
                            <SelectTrigger className="min-w-0 flex-1 rounded-lg border-white/10 bg-white/4 px-2.5 text-[11px] text-white/65">
                                <SelectValue placeholder="Choose language" />
                            </SelectTrigger>
                            <SelectContent>
                                {languageItems.map((language) => (
                                    <SelectItem key={language.value} value={language.value}>{language.label}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Button
                            variant="ghost" size="icon-xs"
                            disabled={!selectedLanguage || languages.includes(selectedLanguage)}
                            onClick={() => handleAddLanguage()}
                            className="size-8 h-full aspect-square rounded-lg border border-dashed border-white/10 text-white/45 hover:border-white/20 hover:bg-white/10 hover:text-white"
                        >
                            <Plus size={12} />
                        </Button>
                    </div>
                </div>
                <Table containerClassName={`max-h-35 min-h-35 w-full ${languages.length > 3 ? "soft-scrollbar overflow-y-auto" : "overflow-y-auto"}`}>
                    <TableHeader className="sticky top-0 bg-zinc-950/95">
                        <TableRow className="border-white/8 hover:bg-transparent">
                            <TableHead className="h-8 w-1/10 px-3 text-[10px] uppercase tracking-wider text-white/40">Order</TableHead>
                            <TableHead className="h-8 w-8/10 px-2 text-[10px] uppercase tracking-wider text-white/40">Language</TableHead>
                            <TableHead className="h-8 w-1/10 px-2 text-right text-[10px] uppercase tracking-wider text-white/40"></TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {languages.map((language, index) => (
                            <TableRow key={language} className="w-full border-white/6 hover:bg-transparent">
                                <TableCell className="w-1/10 px-3 py-1.5 text-[10px] tabular-nums text-white/30">{String(index + 1).padStart(2, "0")}</TableCell>
                                <TableCell className="w-8/10 px-2 py-1.5 text-[11px] font-medium text-white/65">{getLanguageName(language)}</TableCell>
                                <TableCell className="w-1/10 px-2 py-1 text-right">
                                    <Button
                                        variant="ghost" size="icon-xs"
                                        onClick={() => handleRemoveLanguage(language)}
                                        className="size-6 rounded-md text-white/30 hover:bg-white/10 hover:text-white"
                                    >
                                        <X size={11} />
                                    </Button>
                                </TableCell>
                            </TableRow>
                        ))}
                        {languages.length < 3 && (
                            Array.from({ length: 3 - languages.length }).map((_, index) => (
                                <TableRow key={`empty-${index}`} className="w-full border-white/6 hover:bg-transparent">
                                    <TableCell className="py-1">
                                        <Button variant="ghost" size="icon-xs" className="size-6 invisible"><X size={11} /></Button>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </section>
        </Field>
    );
}

const SettingsModal = ({ open, tab, onOpenChange, onClose }: { open: boolean; tab: string; onOpenChange: (open: boolean) => void; onClose: () => void }) => {

    const [activeTab, setActiveTab] = useState(tab);

    const settingsTabs = [
        { id: "movies", label: "Movies", icon: Clapperboard },
        { id: "tv", label: "TV shows", icon: Tv },
        { id: "anime", label: "Anime", icon: Sparkles },
        { id: "games", label: "Games", icon: Gamepad2 },
        { id: "galleries", label: "Galleries", icon: Images },
    ];

    const { data: currentConfig } = useGetConfig() as { data: AppConfig };

    const [config, setConfig] = useState<AppConfig>({
        tmdbApiKey: currentConfig?.tmdbApiKey ?? "",
        openSubtitlesApiKey: currentConfig?.openSubtitlesApiKey ?? "",
        anilistKey: currentConfig?.anilistKey ?? "",
        igdbClientId: currentConfig?.igdbClientId ?? "",
        igdbClientSecret: currentConfig?.igdbClientSecret ?? "",
        steamGridKey: currentConfig?.steamGridKey ?? "",
        moviesFolder: currentConfig?.moviesFolder ?? "",
        tvShowsFolder: currentConfig?.tvShowsFolder ?? "",
        animeFolder: currentConfig?.animeFolder ?? "",
        gamesFolder: currentConfig?.gamesFolder ?? "",
        VLCPath: currentConfig?.VLCPath ?? "",
        moviePreferences: {
            reviewWith: currentConfig?.moviePreferences.reviewWith ?? "letterboxd",
            ratingSystem: currentConfig?.moviePreferences.ratingSystem ?? "over5",
            audioLanguage: currentConfig?.moviePreferences.audioLanguage ?? [],
            subtitleLanguage: currentConfig?.moviePreferences.subtitleLanguage ?? [],
        },
        animePreferences: {
            reviewWith: currentConfig?.animePreferences.reviewWith ?? "anilist",
            ratingSystem: currentConfig?.animePreferences.ratingSystem ?? "over5",
            audioLanguage: currentConfig?.animePreferences.audioLanguage ?? [],
            subtitleLanguage: currentConfig?.animePreferences.subtitleLanguage ?? [],
        },
        tvPreferences: {
            reviewWith: "local",
            ratingSystem: currentConfig?.tvPreferences?.ratingSystem ?? "over5",
            audioLanguage: currentConfig?.tvPreferences?.audioLanguage ?? [],
            subtitleLanguage: currentConfig?.tvPreferences?.subtitleLanguage ?? [],
        },
        gamePreferences: {
            reviewWith: "local",
            ratingSystem: currentConfig?.gamePreferences?.ratingSystem ?? "over5",
            ps4Address: currentConfig?.gamePreferences?.ps4Address ?? "",
            ps3Address: currentConfig?.gamePreferences?.ps3Address ?? "",
            ps2EmuPath: currentConfig?.gamePreferences?.ps2EmuPath ?? "",
            ps2IsoFolder: currentConfig?.gamePreferences?.ps2IsoFolder ?? "",
            installedGamesFolder: currentConfig?.gamePreferences?.installedGamesFolder ?? "",
        }
    });

    const browseVLCPathRef = useRef<HTMLInputElement>(null);
    const browsePS2EmuPathRef = useRef<HTMLInputElement>(null);

    const reviewMovieWithItems: SelectItem[] = [
        { value: "letterboxd", label: "Letterboxd" },
        { value: "local", label: "Local" }
    ];

    const reviewAnimeWithItems: SelectItem[] = [
        { value: "anilist", label: "Anilist" },
        { value: "local", label: "Local" }
    ];

    const reviewTvWithItems: SelectItem[] = [
        { value: "local", label: "Local" },
    ];

    const ratingSystemItems: SelectItem[] = [
        { value: "over5", label: "Over 5 (5/5)" },
        { value: "over10", label: "Over 10 (10/10)" },
        { value: "over100", label: "Over 100 (100/100)" },
    ];

    const { username: letterboxdUsername, isLoading: isLetterboxdLoading, login: loginLetterboxd, logout: logoutLetterboxd } = useLetterboxdSession();

    const handleLetterboxdLogin = async () => {
        if (!letterboxdUsername && !isLetterboxdLoading) {
            await loginLetterboxd.mutateAsync();
        } else if (letterboxdUsername) {
            await logoutLetterboxd.mutateAsync();
        }
    }

    const { mutateAsync: importLetterboxd, isPending: isImportingLetterboxd } = useLetterboxdImport();

    const handleImportLetterboxd = async () => {
        try {
            if (!letterboxdUsername || isLetterboxdLoading) return;
            const imported = await importLetterboxd();
            if (imported && (imported.importedActivities > 0 || imported.importedRatings > 0)) {
                showToast({
                    title: "Letterboxd import completed",
                    message: `Imported ${imported.importedRatings} ratings and ${imported.importedActivities} activities from Letterboxd.`,
                    type: "success"
                });
            } else {
                showToast({
                    title: "Letterboxd import completed",
                    message: "No new ratings or activities were imported from Letterboxd.",
                    type: "info"
                });
            }
        } catch (error) {
            showToast({
                title: "Letterboxd import failed",
                message: "An error occurred while importing ratings from Letterboxd.",
                type: "error"
            });
        }
    }

    const { username: anilistUsername, isLoading: isAnilistLoading, login: loginAnilist, logout: logoutAnilist } = useAnilistSession();

    const handleAnilistLogin = async () => {
        if (!anilistUsername && !isAnilistLoading) {
            await loginAnilist.mutateAsync();
        } else if (anilistUsername) {
            await logoutAnilist.mutateAsync();
        }
    }

    const saveConfig = useSetConfig();

    const handleSaveConfig = async () => {
        try {
            const savedConfig = { ...config, tvPreferences: { ...config.tvPreferences, reviewWith: "local" } };
            const result = await saveConfig.mutateAsync({ config: savedConfig });
            if (result.success) {
                showToast({
                    title: "Settings saved",
                    message: "Your settings have been saved successfully.",
                    type: "success"
                });
                onClose();
            } else {
                showToast({
                    title: "Failed to save settings",
                    message: result.message || "An unknown error occurred while saving your settings.",
                    type: "error"
                });
            }
        } catch (error) {
            showToast({
                title: "Failed to save settings",
                message: "An unknown error occurred while saving your settings.",
                type: "error"
            });
        }
    }

    const { mutateAsync: importAnilist, isPending: isImportingAnilist } = useAnilistImport();

    const handleImportAnilist = async () => {
        try {
            if (!anilistUsername || isAnilistLoading) return;
            const imported = await importAnilist();
            if (imported && (imported.importedActivities > 0 || imported.importedEntries > 0)) {
                showToast({
                    title: "Anilist import completed",
                    message: `Imported ${imported.importedEntries} entries and ${imported.importedActivities} activities from Anilist.`,
                    type: "success"
                });
            } else {
                showToast({
                    title: "Anilist import completed",
                    message: "No new entries or activities were imported from Anilist.",
                    type: "info"
                });
            }
        } catch (error) {
            showToast({
                title: "Anilist import failed",
                message: "An error occurred while importing entries from Anilist.",
                type: "error"
            });
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex h-[min(92vh,860px)] max-h-[95vh] w-[min(94vw,680px)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl border border-white/10 bg-zinc-950/98 p-0 text-white shadow-2xl backdrop-blur-xl sm:max-w-none">
                <DialogHeader className="border-b border-white/8 px-6 py-5 pr-14">
                    <DialogTitle className="text-lg font-medium tracking-tight">Settings</DialogTitle>
                    <DialogDescription className="text-xs leading-relaxed text-white/40">Manage preferences for each library and the app.</DialogDescription>
                </DialogHeader>

                <div className="flex w-full shrink-0 gap-1 border-b border-white/8 px-4 py-2">
                    {settingsTabs.map((tab) => (
                        <Button
                            key={tab.id}
                            title={tab.label}
                            onClick={() => setActiveTab(tab.id)}
                            variant="ghost"
                            className={`h-10 min-w-0 flex-1 rounded-lg px-2 transition-colors ${activeTab === tab.id ? "border border-cyan-100/15 bg-cyan-100/8 text-cyan-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]" : "text-white/40 hover:bg-white/6 hover:text-white/80"}`}
                        >
                            <tab.icon size={16} strokeWidth={1.8} />
                            <span className="sr-only">{tab.label}</span>
                        </Button>
                    ))}
                </div>

                <div className="soft-scrollbar min-h-0 flex-1 overflow-y-auto px-6 py-5">
                    {settingsTabs.map((tab) => (
                        <div
                            key={tab.id}
                            hidden={activeTab !== tab.id}
                        >
                            {tab.id === "movies" &&
                                <div className="space-y-6">
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Storage & API keys
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Library locations and service credentials.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field>
                                                <FieldLabel>
                                                    Movies folder
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="Movies folder"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.moviesFolder}
                                                        onChange={(e) => setConfig({ ...config, moviesFolder: e.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                setConfig({ ...config, moviesFolder: folder });
                                                            }}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    VLC executable path
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Video size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="VLC executable path"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.VLCPath}
                                                        onChange={(e) => setConfig({ ...config, VLCPath: e.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <input
                                                            type="file"
                                                            accept=".exe,.app,.sh,.bin"
                                                            ref={browseVLCPathRef}
                                                            className="hidden"
                                                            onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                                                const file = event.target.files?.[0];
                                                                if (file) {
                                                                    setConfig({ ...config, VLCPath: await window.electron.getFilePath(file) });
                                                                }
                                                            }}
                                                        />
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={() => browseVLCPathRef.current?.click()}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    TMDB API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="TMDB API key"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.tmdbApiKey}
                                                        onChange={(e) => setConfig({ ...config, tmdbApiKey: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    OpenSubtitles API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="OpenSubtitles API key"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.openSubtitlesApiKey}
                                                        onChange={(e) => setConfig({ ...config, openSubtitlesApiKey: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                        </div>
                                    </section>

                                    <div className="h-px bg-white/8" />

                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Preferences
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Choose review, audio, and subtitle behavior.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 grid-cols-2 items-end">
                                            <Field>
                                                <FieldLabel>
                                                    Review with
                                                </FieldLabel>
                                                <Select
                                                    value={config.moviePreferences.reviewWith}
                                                    onValueChange={(value) => setConfig({ ...config, moviePreferences: { ...config.moviePreferences, reviewWith: value! } })}
                                                    items={reviewMovieWithItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {reviewMovieWithItems.find((item) => item.value === config.moviePreferences.reviewWith)?.label ?? config.moviePreferences.reviewWith}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {reviewMovieWithItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                                                <Star size={14} className="mr-2 text-white/35 invisible" />
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    Rating system
                                                </FieldLabel>
                                                <Select
                                                    value={config.moviePreferences.ratingSystem}
                                                    onValueChange={(value) => setConfig({ ...config, moviePreferences: { ...config.moviePreferences, ratingSystem: value! } })}
                                                    items={ratingSystemItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {ratingSystemItems.find((item) => item.value === config.moviePreferences.ratingSystem)?.label ?? config.moviePreferences.ratingSystem}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {ratingSystemItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                                                <Star size={14} className="mr-2 text-white/35 invisible" />
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <LanguagePreference
                                                title="Preferred audio"
                                                languages={config.moviePreferences.audioLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, moviePreferences: { ...config.moviePreferences, audioLanguage: newLanguages } })}
                                            />
                                            <LanguagePreference
                                                title="Preferred subtitles"
                                                languages={config.moviePreferences.subtitleLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, moviePreferences: { ...config.moviePreferences, subtitleLanguage: newLanguages } })}
                                            />
                                        </div>
                                    </section>

                                    <div className="h-px bg-white/8" />

                                    <section className="space-y-3">
                                        <div>
                                            <h3 id="settings-integrations-heading" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Integrations</h3>
                                            <p className="mt-1 text-[11px] text-white/40">Connect services and keep your libraries in sync.</p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="flex min-h-32 flex-col rounded-xl border border-white/8 bg-white/2.5 p-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/65">
                                                        <LogIn size={16} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-sm font-medium text-white/80">Letterboxd</h4>
                                                        <p className="mt-1 text-[11px] leading-relaxed text-white/40">
                                                            {letterboxdUsername
                                                                ? <>
                                                                    You're already signed in to Letterboxd as: <span className="font-medium text-white/80">{letterboxdUsername}</span>
                                                                </>
                                                                : "Sign in to save your session cookies in the app's private browser partition"
                                                            }
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button
                                                    onClick={handleLetterboxdLogin}
                                                    variant="ghost"
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    <Link2 className="size-4" /> {letterboxdUsername ? "Log out from Letterboxd" : "Sign in to Letterboxd"}
                                                </Button>
                                            </div>
                                            <div className="flex min-h-32 flex-col rounded-xl border border-white/8 bg-white/2.5 p-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/60"><RefreshCw size={16} /></div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-sm font-medium text-white/80">Library sync</h4>
                                                        <p className="mt-1 text-[11px] leading-relaxed text-white/40">Fetch the ratings and activity from your Letterboxd account.</p>
                                                    </div>
                                                </div>
                                                <Button
                                                    onClick={handleImportLetterboxd}
                                                    variant="ghost"
                                                    disabled={!letterboxdUsername || isLetterboxdLoading || isImportingLetterboxd}
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    {isImportingLetterboxd
                                                        ? (<><RefreshCw className="size-3 animate-spin" /> Syncing data...</>)
                                                        : (<><RefreshCw className="size-3" /> {letterboxdUsername ? "Sync now" : "You need to sign in first"}</>)
                                                    }

                                                </Button>
                                            </div>
                                        </div>
                                    </section>
                                </div>
                            }
                            {tab.id === "tv" &&
                                <div className="space-y-6">
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">TV library</h3>
                                            <p className="mt-1 text-[11px] text-white/40">Choose the folder that contains your TV show folders.</p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field>
                                                <FieldLabel>
                                                    TV shows folder
                                                    <span className="ml-1 text-red-500">*</span>
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="pl-3 pr-1 text-white/35">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="TV shows folder"
                                                        className="min-w-0 text-white/75 placeholder:text-white/35 md:text-xs"
                                                        value={config.tvShowsFolder}
                                                        onChange={(event) => setConfig({ ...config, tvShowsFolder: event.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                if (folder) setConfig({ ...config, tvShowsFolder: folder });
                                                            }}
                                                            className="mr-0.5 h-7 cursor-pointer rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    VLC executable path
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="pl-3 pr-1 text-white/35">
                                                        <Video size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="VLC executable path"
                                                        className="min-w-0 text-white/75 placeholder:text-white/35 md:text-xs"
                                                        value={config.VLCPath}
                                                        onChange={(event) => setConfig({ ...config, VLCPath: event.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <input
                                                            type="file"
                                                            accept=".exe,.app,.sh,.bin"
                                                            ref={browseVLCPathRef}
                                                            className="hidden"
                                                            onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                                                const file = event.target.files?.[0];
                                                                if (file) setConfig({ ...config, VLCPath: await window.electron.getFilePath(file) });
                                                            }}
                                                        />
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={() => browseVLCPathRef.current?.click()}
                                                            className="mr-0.5 h-7 cursor-pointer rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    TMDB API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="pl-3 pr-1 text-white/35">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="TMDB API key"
                                                        className="min-w-0 text-white/75 placeholder:text-white/35 md:text-xs"
                                                        value={config.tmdbApiKey}
                                                        onChange={(event) => setConfig({ ...config, tmdbApiKey: event.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    OpenSubtitles API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="pl-3 pr-1 text-white/35">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="OpenSubtitles API key"
                                                        className="min-w-0 text-white/75 placeholder:text-white/35 md:text-xs"
                                                        value={config.openSubtitlesApiKey}
                                                        onChange={(event) => setConfig({ ...config, openSubtitlesApiKey: event.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                        </div>
                                    </section>
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Preferences</h3>
                                            <p className="mt-1 text-[11px] text-white/40">Set the rating scale and preferred episode languages.</p>
                                        </div>
                                        <div className="grid grid-cols-2 items-end gap-3">
                                            <Field>
                                                <FieldLabel>Review with</FieldLabel>
                                                <Select
                                                    value="local"
                                                    onValueChange={() => setConfig({ ...config, tvPreferences: { ...config.tvPreferences, reviewWith: "local" } })}
                                                    items={reviewTvWithItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {reviewTvWithItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <Field>
                                                <FieldLabel>Rating system</FieldLabel>
                                                <Select
                                                    value={config.tvPreferences.ratingSystem}
                                                    onValueChange={(value) => setConfig({ ...config, tvPreferences: { ...config.tvPreferences, ratingSystem: value! } })}
                                                    items={ratingSystemItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {ratingSystemItems.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <LanguagePreference
                                                title="Preferred audio"
                                                languages={config.tvPreferences.audioLanguage}
                                                onChange={(audioLanguage) => setConfig({ ...config, tvPreferences: { ...config.tvPreferences, audioLanguage } })}
                                            />
                                            <LanguagePreference
                                                title="Preferred subtitles"
                                                languages={config.tvPreferences.subtitleLanguage}
                                                onChange={(subtitleLanguage) => setConfig({ ...config, tvPreferences: { ...config.tvPreferences, subtitleLanguage } })}
                                            />
                                        </div>
                                    </section>
                                </div>
                            }
                            {tab.id === "anime" &&
                                <div className="space-y-6">
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Storage & API keys
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Library locations and service credentials.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field>
                                                <FieldLabel>
                                                    Anime folder
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="Anime folder"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.animeFolder}
                                                        onChange={(e) => setConfig({ ...config, animeFolder: e.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                setConfig({ ...config, animeFolder: folder });
                                                            }}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    VLC executable path
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Video size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="VLC executable path"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.VLCPath}
                                                        onChange={(e) => setConfig({ ...config, VLCPath: e.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <input
                                                            type="file"
                                                            accept=".exe,.app,.sh,.bin"
                                                            ref={browseVLCPathRef}
                                                            className="hidden"
                                                            onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                                                const file = event.target.files?.[0];
                                                                if (file) {
                                                                    setConfig({ ...config, VLCPath: await window.electron.getFilePath(file) });
                                                                }
                                                            }}
                                                        />
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={() => browseVLCPathRef.current?.click()}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    TMDB API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="TMDB API key"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.tmdbApiKey}
                                                        onChange={(e) => setConfig({ ...config, tmdbApiKey: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    Anilist Client ID
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="Anilist Client ID"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.anilistKey}
                                                        onChange={(e) => setConfig({ ...config, anilistKey: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                        </div>
                                    </section>

                                    <div className="h-px bg-white/8" />

                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Preferences
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Choose review, audio, and subtitle behavior.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 grid-cols-2 items-end">
                                            <Field>
                                                <FieldLabel>
                                                    Review with
                                                </FieldLabel>
                                                <Select
                                                    value={config.animePreferences.reviewWith}
                                                    onValueChange={(value) => setConfig({ ...config, animePreferences: { ...config.animePreferences, reviewWith: value! } })}
                                                    items={reviewAnimeWithItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {reviewAnimeWithItems.find((item) => item.value === config.animePreferences.reviewWith)?.label ?? config.animePreferences.reviewWith}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {reviewAnimeWithItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                                                <Star size={14} className="mr-2 text-white/35 invisible" />
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    Rating system
                                                </FieldLabel>
                                                <Select
                                                    value={config.animePreferences.ratingSystem}
                                                    onValueChange={(value) => setConfig({ ...config, animePreferences: { ...config.animePreferences, ratingSystem: value! } })}
                                                    items={ratingSystemItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {ratingSystemItems.find((item) => item.value === config.animePreferences.ratingSystem)?.label ?? config.animePreferences.ratingSystem}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {ratingSystemItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                                                <Star size={14} className="mr-2 text-white/35 invisible" />
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <LanguagePreference
                                                title="Preferred audio"
                                                languages={config.animePreferences.audioLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, animePreferences: { ...config.animePreferences, audioLanguage: newLanguages } })}
                                            />
                                            <LanguagePreference
                                                title="Preferred subtitles"
                                                languages={config.animePreferences.subtitleLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, animePreferences: { ...config.animePreferences, subtitleLanguage: newLanguages } })}
                                            />
                                        </div>
                                    </section>

                                    <div className="h-px bg-white/8" />

                                    <section className="space-y-3">
                                        <div>
                                            <h3 id="settings-integrations-heading" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">Integrations</h3>
                                            <p className="mt-1 text-[11px] text-white/40">Connect services and keep your libraries in sync.</p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <div className="flex min-h-32 flex-col rounded-xl border border-white/8 bg-white/2.5 p-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/65">
                                                        <LogIn size={16} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-sm font-medium text-white/80">Anilist</h4>
                                                        <p className="mt-1 text-[11px] leading-relaxed text-white/40">
                                                            {anilistUsername
                                                                ? <>
                                                                    You're already signed in to Anilist as: <span className="font-medium text-white/80">{anilistUsername}</span>
                                                                </>
                                                                : "Sign in to Anilist to enable sync functions with your account"
                                                            }
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button
                                                    onClick={handleAnilistLogin}
                                                    variant="ghost"
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    <Link2 className="size-4" /> {anilistUsername ? "Log out from Anilist" : "Sign in to Anilist"}
                                                </Button>
                                            </div>
                                            <div className="flex min-h-32 flex-col rounded-xl border border-white/8 bg-white/2.5 p-4">
                                                <div className="flex items-start gap-3">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-100/10 bg-cyan-100/5 text-cyan-100/60"><RefreshCw size={16} /></div>
                                                    <div className="min-w-0">
                                                        <h4 className="text-sm font-medium text-white/80">Library sync</h4>
                                                        <p className="mt-1 text-[11px] leading-relaxed text-white/40">Fetch the ratings and activity from your Anilist account.</p>
                                                    </div>
                                                </div>
                                                <Button
                                                    variant="ghost"
                                                    disabled={!anilistUsername || isAnilistLoading || isImportingAnilist}
                                                    onClick={handleImportAnilist}
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    {isImportingAnilist
                                                        ? (<><RefreshCw className="size-3 animate-spin" /> Syncing data...</>)
                                                        : (<><RefreshCw className="size-3" /> {anilistUsername ? "Sync now" : "You need to sign in first"}</>)
                                                    }

                                                </Button>
                                            </div>
                                        </div>
                                    </section>
                                </div>
                            }
                            {tab.id === "games" &&
                                <div className="space-y-6">
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Storage & API keys
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Library locations service credentials.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 sm:grid-cols-2">
                                            <Field>
                                                <FieldLabel>
                                                    Game folder
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="Game folder"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.gamesFolder}
                                                        onChange={(e) => setConfig({ ...config, gamesFolder: e.target.value })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                setConfig({ ...config, gamesFolder: folder });
                                                            }}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    Steam Grid API key
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="Steam Grid API key"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.steamGridKey}
                                                        onChange={(e) => setConfig({ ...config, steamGridKey: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    IGDB Client ID
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="IGDB Client ID"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.igdbClientId}
                                                        onChange={(e) => setConfig({ ...config, igdbClientId: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    IGDB Client Secret
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <KeyRound size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        type="password"
                                                        placeholder="IGDB Client Secret"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.igdbClientSecret}
                                                        onChange={(e) => setConfig({ ...config, igdbClientSecret: e.target.value })}
                                                    />
                                                </InputGroup>
                                            </Field>
                                        </div>
                                    </section>
                                    <div className="h-px bg-white/8" />
                                    <section className="space-y-3">
                                        <div>
                                            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Folders and addresses
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Choose game folders, emulator paths and console addresses
                                            </p>
                                        </div>
                                        <div className="grid gap-3 grid-cols-2 items-end">
                                            <ConsoleAddressField
                                                label="PS4 address" value={config.gamePreferences.ps4Address}
                                                onChange={(ps4Address) => setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps4Address } })}
                                            />
                                            <ConsoleAddressField
                                                label="PS3 address" value={config.gamePreferences.ps3Address}
                                                onChange={(ps3Address) => setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps3Address } })}
                                            />
                                            <Field>
                                                <FieldLabel>
                                                    PSCSX2 emulator path
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Gamepad2 size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="PSCSX2 emulator path"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.gamePreferences.ps2EmuPath}
                                                        onChange={(e) => setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps2EmuPath: e.target.value } })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <input
                                                            type="file"
                                                            accept=".exe,.app,.sh,.bin"
                                                            ref={browsePS2EmuPathRef}
                                                            className="hidden"
                                                            onChange={async (event: ChangeEvent<HTMLInputElement>) => {
                                                                const file = event.target.files?.[0];
                                                                if (file) setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps2EmuPath: await window.electron.getFilePath(file) } });
                                                            }}
                                                        />
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={() => browsePS2EmuPathRef.current?.click()}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    PS2 ISO folder
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="PS2 ISO folder"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.gamePreferences.ps2IsoFolder}
                                                        onChange={(e) => setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps2IsoFolder: e.target.value } })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                setConfig({ ...config, gamePreferences: { ...config.gamePreferences, ps2IsoFolder: folder } });
                                                            }}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>
                                            <Field>
                                                <FieldLabel>
                                                    Installed games folder
                                                </FieldLabel>
                                                <InputGroup className="h-9 rounded-xl border-white/10 bg-white/4 shadow-none focus-within:border-cyan-100/25 focus-within:ring-0">
                                                    <InputGroupAddon align="inline-start" className="text-white/35 pl-3 pr-1">
                                                        <Folder size={14} />
                                                    </InputGroupAddon>
                                                    <InputGroupInput
                                                        placeholder="Installed games folder"
                                                        className="min-w-0 md:text-xs text-white/75 placeholder:text-white/35"
                                                        value={config.gamePreferences.installedGamesFolder}
                                                        onChange={(e) => setConfig({ ...config, gamePreferences: { ...config.gamePreferences, installedGamesFolder: e.target.value } })}
                                                    />
                                                    <InputGroupAddon align="inline-end">
                                                        <InputGroupButton
                                                            variant="ghost" size="xs"
                                                            onClick={async () => {
                                                                const folder = await window.electron.selectDirectory();
                                                                setConfig({ ...config, gamePreferences: { ...config.gamePreferences, installedGamesFolder: folder } });
                                                            }}
                                                            className="cursor-pointer mr-0.5 h-7 rounded-lg px-2 text-[11px] text-white/50 hover:bg-white/10 hover:text-white"
                                                        >
                                                            Browse
                                                        </InputGroupButton>
                                                    </InputGroupAddon>
                                                </InputGroup>
                                            </Field>

                                        </div>
                                    </section>
                                </div>
                            }
                        </div>
                    ))}
                </div>
                <DialogFooter className="flex items-center justify-between gap-3 border-t border-white/10 px-6 py-3 text-[11px] text-white/40">
                    <span>
                        {activeTab === "general" ? "General options" : `Options for ${settingsTabs.find((tab) => tab.id === activeTab)?.label}`}
                    </span>
                    <Button
                        size="xs" variant="ghost"
                        onClick={handleSaveConfig}
                        className="rounded-lg border border-white/10 text-white/50 hover:border-white/20 hover:bg-white/10 hover:text-white"
                    >
                        Save
                    </Button>
                </DialogFooter>
            </DialogContent >
        </Dialog>
    );
}

export default SettingsModal;
