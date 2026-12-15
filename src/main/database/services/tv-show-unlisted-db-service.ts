import { eq } from "drizzle-orm";
import { getDatabase } from "..";
import { MovieUnlisted, NewMovieUnlisted } from "../schema/movies-unlisted";
import { SQL } from "drizzle-orm";
import { NewTvShowUnlisted, TvShowUnlisted } from "../schema/tv-show-unlisted";

function db() {
    return getDatabase();
}

export function getTvShowUnlisted(where?: SQL): TvShowUnlisted | undefined {
    return db().select().from(TvShowUnlisted).where(where).get();
}

export function saveTvShowUnlisted(input: NewTvShowUnlisted): TvShowUnlisted {
    const result = db()
        .insert(TvShowUnlisted)
        .values(input)
        .returning()
        .get();

    return result;
}

export function deleteTvShowUnlisted(id: number): void {
    const result = db()
        .delete(TvShowUnlisted)
        .where(eq(TvShowUnlisted.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No unlisted TV show found with ID ${id} to delete.`);
}