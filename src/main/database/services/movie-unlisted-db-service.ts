import { AnyColumn, eq } from "drizzle-orm";
import { getDatabase } from "..";
import { MovieUnlisted, NewMovieUnlisted } from "../schema/movies-unlisted";

function db() {
    return getDatabase();
}

/**
 * Retrieves an unlisted  movie from the database based on the provided field and value.
 * @param {string} field - The field name to search by.
 * @param {string} value - The value to search for in the specified field.
 * @returns {MovieUnlisted | undefined} The movie if found, otherwise undefined.
 */
export function getMovieUnlistedByField(field: string, value: string): MovieUnlisted | undefined {
    const column = (MovieUnlisted as unknown as Record<string, AnyColumn>)[field];
    if (!column) return undefined;
    return db()
        .select()
        .from(MovieUnlisted)
        .where(eq(column, value))
        .get();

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