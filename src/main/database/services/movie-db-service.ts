import { getDatabase } from "..";
import { eq } from "drizzle-orm";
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

export function saveMovie(input: NewMovie): Movie {
  const result = db()
    .insert(Movie)
    .values(input)
    .returning()
    .get();
  return result;
}

export function updateMovie(id: number, input: Partial<NewMovie>): Movie | undefined {
  const result = db()
    .update(Movie)
    .set(input)
    .where(eq(Movie.id, id))
    .returning()
    .get();
  return result;
}

export function deleteMovie(id: number): void {
  const result = db()
    .delete(Movie)
    .where(eq(Movie.id, id))
    .run();
  if (result.changes === 0) throw new Error(`No movie found with ID ${id} to delete.`);
}

