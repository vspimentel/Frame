import { eq, SQL } from "drizzle-orm";
import { getDatabase } from "..";
import { NewTvShow, TvShow } from "../schema/tv-show";

function db() {
    return getDatabase();
}

export async function getTvShowCount(): Promise<number> {
    return await db().$count(TvShow);
}

export function getTvShow(where?: SQL): TvShow | undefined {
    return db().select().from(TvShow).where(where).get();
}

export function getTvShows(where?: SQL): TvShow[] {
    return db().select().from(TvShow).where(where).all();
}

export function saveTvShow(input: NewTvShow): TvShow {
    return db().insert(TvShow).values(input).returning().get();
}

export function updateTvShow(id: number, input: Partial<NewTvShow>): TvShow | undefined {
    return db().update(TvShow).set(input).where(eq(TvShow.id, id)).returning().get();
}

export function deleteTvShow(id: number): void {
    const result = db().delete(TvShow).where(eq(TvShow.id, id)).run();
    if (result.changes === 0) throw new Error(`No TV show found with ID ${id} to delete.`);
}
