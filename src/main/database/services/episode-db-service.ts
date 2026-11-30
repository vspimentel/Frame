import { SQL } from "drizzle-orm";
import { getDatabase } from "..";
import { Episode, NewEpisode } from "../schema/episodes";

function db() {
    return getDatabase();
}

export function getEpisodes(where?: SQL): Episode[] {
    return db().select().from(Episode).where(where).all();
}
export function saveEpisode(input: NewEpisode): Episode {
    const result = db()
        .insert(Episode)
        .values(input)
        .returning()
        .get();
    return result;
}

export function saveEpisodes(episodes: NewEpisode[]): number {
    if (episodes.length === 0) return 0;

    return db().transaction((tx) => {
        tx.insert(Episode).values(episodes).run();
        return episodes.length;
    });
}