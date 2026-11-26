import { cn } from "cn";

const artwork = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 720"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#25334b"/><stop offset=".52" stop-color="#352d54"/><stop offset="1" stop-color="#11151f"/></linearGradient><radialGradient id="b"><stop stop-color="#b9e8e5" stop-opacity=".42"/><stop offset="1" stop-color="#b9e8e5" stop-opacity="0"/></radialGradient></defs><rect width="480" height="720" fill="url(#a)"/><circle cx="345" cy="180" r="250" fill="url(#b)"/><path d="M0 540Q120 430 240 535T480 500V720H0Z" fill="#090b12" fill-opacity=".72"/><path d="M110 390 230 160l140 230-80 160H170Z" fill="#d8e4ee" fill-opacity=".12"/><circle cx="240" cy="328" r="62" fill="#d8e4ee" fill-opacity=".16"/><path d="M165 500q75-110 150 0v70H165Z" fill="#c8d6e5" fill-opacity=".17"/><text x="240" y="640" fill="#fff" fill-opacity=".58" text-anchor="middle" font-family="sans-serif" font-size="18" letter-spacing="5">ANIME LIBRARY</text></svg>`)}`;

export default function AnimeArtwork({ className }: { className?: string }) {
    return <div role="img" aria-label="Anime artwork placeholder" className={cn("bg-cover bg-center", className)} style={{ backgroundImage: `url("${artwork}")` }} />;
}
