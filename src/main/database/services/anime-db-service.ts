import { getDatabase } from "..";
import { Anime, NewAnime } from "../schema/anime";
import { eq, SQL } from "drizzle-orm";

function db() {
    return getDatabase();
}

export async function getAnimeCount(): Promise<number> {
    return await db().$count(Anime);
}


export function getAnime(where?: SQL): Anime | undefined {
    return db().select().from(Anime).where(where).get();
}

export function getAnimeList(where?: SQL): Anime[] {
    return db().select().from(Anime).where(where).all();
}

export function saveAnime(input: NewAnime): Anime {
    const result = db()
        .insert(Anime)
        .values(input)
        .returning()
        .get();
    return result;
}

export function updateAnime(id: number, input: Partial<NewAnime>): Anime | undefined {
    const result = db()
        .update(Anime)
        .set(input)
        .where(eq(Anime.id, id))
        .returning()
        .get();
    return result;
}


export function deleteAnime(id: number): void {
    const result = db()
        .delete(Anime)
        .where(eq(Anime.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No anime found with ID ${id} to delete.`);
}
