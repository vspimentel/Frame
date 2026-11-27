import { Button } from "#components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "#components/ui/dialog";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "#components/ui/input-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "#components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "#components/ui/table";
import { useLetterboxdImport } from "#hooks/services/config/useLetterboxdImport";
import { useLetterboxdSession } from "#hooks/services/config/useLetterboxdSession";
import { getLanguageName, showToast } from "#utils/common";
import { Field, FieldLabel } from "#components/ui/field";
import { Clapperboard, Folder, Gamepad2, Images, KeyRound, Link2, LogIn, Plus, RefreshCw, Settings2, Sparkles, Star, Tv, Video, X } from "lucide-react";
import { ChangeEvent, useRef, useState } from "react";
import { COMMON_LANGUAGES } from "#utils/constants";
import { useGetConfig } from "#hooks/services/general/useGetConfig";
import { AppConfig } from "#types/common";
import { useSetConfig } from "#hooks/services/general/useSetConfig";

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
        if (selectedLanguage && COMMON_LANGUAGES.includes(selectedLanguage)) {
            onChange([...languages, selectedLanguage]);
            setSelectedLanguage(null);
        }
    }

    const handleRemoveLanguage = (language: string) => {
        onChange(languages.filter((lang) => lang !== language));
    }

    return (
        <Field className="flex flex-col gap-1.5">
            <FieldLabel className="text-xs">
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
                            type="button" variant="ghost" size="icon-xs"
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
                                        type="button" variant="ghost" size="icon-xs"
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
                                        <Button type="button" variant="ghost" size="icon-xs" className="size-6 invisible"><X size={11} /></Button>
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

const SettingsModal = ({ open, onOpenChange, onClose }: { open: boolean; onOpenChange: (open: boolean) => void; onClose: () => void }) => {

    const [activeTab, setActiveTab] = useState("movies");

    const settingsTabs = [
        { id: "movies", label: "Movies", icon: Clapperboard },
        { id: "tv", label: "TV shows", icon: Tv },
        { id: "anime", label: "Anime", icon: Sparkles },
        { id: "games", label: "Games", icon: Gamepad2 },
        { id: "galleries", label: "Galleries", icon: Images },
        { id: "general", label: "General", icon: Settings2 },
    ];

    const { data: currentConfig } = useGetConfig() as { data: AppConfig };

    const [config, setConfig] = useState<AppConfig>({
        tmdbApiKey: currentConfig?.tmdbApiKey ?? "",
        openSubtitlesApiKey: currentConfig?.openSubtitlesApiKey ?? "",
        moviesFolder: currentConfig?.moviesFolder ?? "",
        VLCPath: currentConfig?.VLCPath ?? "",
        preferences: {
            reviewWith: currentConfig?.preferences.reviewWith ?? "letterboxd",
            ratingSystem: currentConfig?.preferences.ratingSystem ?? "over5",
            audioLanguage: currentConfig?.preferences.audioLanguage ?? [],
            subtitleLanguage: currentConfig?.preferences.subtitleLanguage ?? [],
        }
    });

    const browseVLCPathRef = useRef<HTMLInputElement>(null);

    const reviewWithItems: SelectItem[] = [
        { value: "letterboxd", label: "Letterboxd" },
        { value: "local", label: "Local" }
    ];

    const ratingSystemItems: SelectItem[] = [
        { value: "over5", label: "Over 5 (5/5)" },
        { value: "over10", label: "Over 10 (10/10)" },
        { value: "over100", label: "Over 100 (100/100)" },
    ];

    const { username, isLoading, login, logout } = useLetterboxdSession();

    const handleLetterboxdLogin = async () => {
        if (!username && !isLoading) {
            await login.mutateAsync();
        } else if (username) {
            await logout.mutateAsync();
        }
    }

    const { mutateAsync: importRatings, isPending: isImportingData } = useLetterboxdImport();

    const handleImportRatings = async () => {
        try {
            if (!username || isLoading) return;
            const imported = await importRatings();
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

    const saveConfig = useSetConfig();

    const handleSaveConfig = async () => {
        try {
            const result = await saveConfig.mutateAsync({ config });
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
                            type="button"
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
                            role="tabpanel"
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
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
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
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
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
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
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
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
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
                                            <h3 id="settings-preferences-heading" className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                                                Preferences
                                            </h3>
                                            <p className="mt-1 text-[11px] text-white/40">
                                                Choose review, audio, and subtitle behavior.
                                            </p>
                                        </div>
                                        <div className="grid gap-3 grid-cols-2 items-end">
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
                                                    Review with
                                                </FieldLabel>
                                                <Select
                                                    value={config.preferences.reviewWith}
                                                    onValueChange={(value) => setConfig({ ...config, preferences: { ...config.preferences, reviewWith: value! } })}
                                                    items={reviewWithItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {reviewWithItems.find((item) => item.value === config.preferences.reviewWith)?.label ?? config.preferences.reviewWith}
                                                        </SelectValue>
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {reviewWithItems.map((item) => (
                                                            <SelectItem key={item.value} value={item.value} className="text-xs text-white/75">
                                                                <Star size={14} className="mr-2 text-white/35 invisible" />
                                                                {item.label}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </Field>
                                            <Field className="flex flex-col gap-1.5">
                                                <FieldLabel className="text-xs">
                                                    Rating system
                                                </FieldLabel>
                                                <Select
                                                    value={config.preferences.ratingSystem}
                                                    onValueChange={(value) => setConfig({ ...config, preferences: { ...config.preferences, ratingSystem: value! } })}
                                                    items={ratingSystemItems}
                                                >
                                                    <SelectTrigger className="h-9 w-full rounded-xl border-white/10 bg-white/4 px-3 text-xs text-white/75">
                                                        <SelectValue>
                                                            <Star size={14} className="mr-2 text-white/35" />
                                                            {ratingSystemItems.find((item) => item.value === config.preferences.ratingSystem)?.label ?? config.preferences.ratingSystem}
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
                                                languages={config.preferences.audioLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, preferences: { ...config.preferences, audioLanguage: newLanguages } })}
                                            />
                                            <LanguagePreference
                                                title="Preferred subtitles"
                                                languages={config.preferences.subtitleLanguage}
                                                onChange={(newLanguages) => setConfig({ ...config, preferences: { ...config.preferences, subtitleLanguage: newLanguages } })}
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
                                                            {username
                                                                ? <>
                                                                    You're already signed in to Letterboxd as: <span className="font-medium text-white/80">{username}</span>
                                                                </>
                                                                : "Sign in to save your session cookies in the app's private browser partition"
                                                            }
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button
                                                    onClick={handleLetterboxdLogin}
                                                    type="button" variant="ghost"
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    <Link2 className="size-4" /> {username ? "Log out from Letterboxd" : "Sign in to Letterboxd"}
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
                                                    onClick={handleImportRatings}
                                                    type="button" variant="ghost"
                                                    disabled={!username || isImportingData}
                                                    className="mt-2 h-8 w-full rounded-lg border border-white/10 bg-white/4 text-xs text-white/65 hover:bg-white/10 hover:text-white"
                                                >
                                                    {isImportingData
                                                        ? (<><RefreshCw className="size-3 animate-spin" /> Syncing data...</>)
                                                        : (<><RefreshCw className="size-3" /> {username ? "Sync now" : "You need to sign in first"}</>)
                                                    }

                                                </Button>
                                            </div>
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
                        type="button" size="xs" variant="ghost"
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
