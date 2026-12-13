import { eq, SQL } from "drizzle-orm";
import { getDatabase } from "..";
import { Episode, NewEpisode } from "../schema/episodes";

function db() {
    return getDatabase();
}

export function getEpisode(where?: SQL): Episode | undefined {
    return db().select().from(Episode).where(where).get();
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

export function updateEpisode(id: number, input: Partial<NewEpisode>): Episode | undefined {
    return db()
        .update(Episode)
        .set(input)
        .where(eq(Episode.id, id))
        .returning()
        .get();
}

export function saveEpisodes(episodes: NewEpisode[]): number {
    if (episodes.length === 0) return 0;

    return db().transaction((tx) => {
        tx.insert(Episode).values(episodes).run();
        return episodes.length;
    });
}

export function updateEpisodes(episodes: Partial<NewEpisode>[]): number {
    if (episodes.length === 0) return 0;

    return db().transaction((tx) => {
        let updatedCount = 0;

        for (const episode of episodes) {
            if (!episode.id) continue;

            const result = tx
                .update(Episode)
                .set(episode)
                .where(eq(Episode.id, episode.id))
                .run();

            updatedCount += result.changes;
        }

        return updatedCount;
    });
}

export function deleteEpisode(id: number): void {
    const result = db()
        .delete(Episode)
        .where(eq(Episode.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No episode found with ID ${id} to delete.`);
}

export function deleteEpisodes(where?: SQL): number {
    const result = db().delete(Episode).where(where).run();
    return result.changes;
}
