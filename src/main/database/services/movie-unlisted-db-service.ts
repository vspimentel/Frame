import { and, eq } from "drizzle-orm";
import { getDatabase } from "..";
import { MovieUnlisted, NewMovieUnlisted } from "../schema/movies-unlisted";
import { SQL } from "drizzle-orm";

function db() {
    return getDatabase();
}

export function getMovieUnlisted(where?: SQL): MovieUnlisted | undefined {
    return db().select().from(MovieUnlisted).where(where).get();
}

/**
 * Saves a new unlisted movie to the database.
 * @param {NewMovieUnlisted} input - The data for the new unlisted movie.
 * @returns {MovieUnlisted} The saved unlisted movie.
 */
export function saveMovieUnlisted(input: NewMovieUnlisted): MovieUnlisted {
    const result = db()
        .insert(MovieUnlisted)
        .values(input)
        .returning()
        .get();

    return result;
}

export function deleteMovieUnlisted(id: number): void {
    const result = db()
        .delete(MovieUnlisted)
        .where(eq(MovieUnlisted.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No unlisted movie found with ID ${id} to delete.`);
}