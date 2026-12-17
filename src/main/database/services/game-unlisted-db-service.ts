import { eq } from "drizzle-orm";
import { getDatabase } from "..";
import { SQL } from "drizzle-orm";
import { GameUnlisted, NewGameUnlisted } from "../schema";

function db() {
    return getDatabase();
}

export function getGameUnlisted(where?: SQL): GameUnlisted | undefined {
    return db().select().from(GameUnlisted).where(where).get();
}

export function saveGameUnlisted(input: NewGameUnlisted): GameUnlisted {
    const result = db()
        .insert(GameUnlisted)
        .values(input)
        .returning()
        .get();

    return result;
}

export function deleteGameUnlisted(id: number): void {
    const result = db()
        .delete(GameUnlisted)
        .where(eq(GameUnlisted.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No unlisted game found with ID ${id} to delete.`);
}