import { and, eq } from "drizzle-orm";
import { getDatabase } from "..";
import { MovieUnlisted, NewMovieUnlisted } from "../schema/movies-unlisted";
import { SQL } from "drizzle-orm";
import { AnimeUnlisted, NewAnimeUnlisted } from "../schema/anime-unlisted";

function db() {
    return getDatabase();
}

export function getAnimeUnlisted(where?: SQL): AnimeUnlisted | undefined {
    return db().select().from(AnimeUnlisted).where(where).get();
}

export function saveAnimeUnlisted(input: NewAnimeUnlisted): AnimeUnlisted {
    const result = db()
        .insert(AnimeUnlisted)
        .values(input)
        .returning()
        .get();

    return result;
}

export function deleteAnimeUnlisted(id: number): void {
    const result = db()
        .delete(AnimeUnlisted)
        .where(eq(AnimeUnlisted.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No unlisted anime found with ID ${id} to delete.`);
}