import { getDatabase } from "..";
import { eq } from "drizzle-orm";
import { SQL } from "drizzle-orm";
import { Game, NewGame } from "../schema";

function db() {
    return getDatabase();
}

export async function getGamesCount(): Promise<number> {
    return await db().$count(Game);
}

export function getGame(where?: SQL): Game | undefined {
    return db().select().from(Game).where(where).get();
}

export function getGames(where?: SQL): Game[] {
    return db().select().from(Game).where(where).all();
}

export function saveGame(input: NewGame): Game {
    const result = db()
        .insert(Game)
        .values(input)
        .returning()
        .get();
    return result;
}

export function updateGame(id: number, input: Partial<NewGame>): Game | undefined {
    const result = db()
        .update(Game)
        .set(input)
        .where(eq(Game.id, id))
        .returning()
        .get();
    return result;
}

export function deleteGame(id: number): void {
    const result = db()
        .delete(Game)
        .where(eq(Game.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No game found with ID ${id} to delete.`);
}

