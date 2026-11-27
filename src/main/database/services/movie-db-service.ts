import { getDatabase } from "..";
import { and, eq } from "drizzle-orm";
import { Movie, NewMovie } from "../schema/movie";
import { SQL } from "drizzle-orm";

function db() {
  return getDatabase();
}

export async function getMoviesCount(): Promise<number> {
  return await db().$count(Movie);
}

export function getMovie(where?: SQL): Movie | undefined {
  return db().select().from(Movie).where(where).get();
}

export function getMovies(where?: SQL): Movie[] {
  return db().select().from(Movie).where(where).all();
}

/**
 * Saves a new movie to the database.
 * @param {NewMovie} input - The data for the new movie.
 * @returns {Movie} The saved movie.
 */
export function saveMovie(input: NewMovie): Movie {
  const result = db()
    .insert(Movie)
    .values(input)
    .returning()
    .get();
  return result;
}

/**
 * Updates an existing movie in the database based on the provided ID and input data.
 * @param {number} id - The ID of the movie to update.
 * @param {Partial<NewMovie>} input - The data to update the movie with.
 * @returns {Movie | undefined} The updated movie, or undefined if not found.
 */
export function updateMovie(id: number, input: Partial<NewMovie>): Movie | undefined {
  const result = db()
    .update(Movie)
    .set(input)
    .where(eq(Movie.id, id))
    .returning()
    .get();
  return result;
}
/**
 * Deletes a movie from the database based on the provided ID.
 * @param {number} id - The ID of the movie to delete.
 */
export function deleteMovie(id: number): void {
  const result = db()
    .delete(Movie)
    .where(eq(Movie.id, id))
    .run();
  if (result.changes === 0) throw new Error(`No movie found with ID ${id} to delete.`);
}

