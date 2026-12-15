import { eq, SQL } from "drizzle-orm";
import { getDatabase } from "..";
import { EpisodeGroup, NewEpisodeGroup } from "../schema/episode-groups";

function db() {
    return getDatabase();
}
export function getEpisodeGroup(where?: SQL): EpisodeGroup | undefined {
    return db().select().from(EpisodeGroup).where(where).get();
}

export function getEpisodeGroups(where?: SQL): EpisodeGroup[] {
    return db().select().from(EpisodeGroup).where(where).all();
}
export function saveEpisodeGroup(input: NewEpisodeGroup): EpisodeGroup {
    const result = db()
        .insert(EpisodeGroup)
        .values(input)
        .returning()
        .get();
    return result;
}
export function updateEpisodeGroup(id: number, input: Partial<NewEpisodeGroup>): EpisodeGroup | undefined {
    const result = db()
        .update(EpisodeGroup)
        .set(input)
        .where(eq(EpisodeGroup.id, id))
        .returning()
        .get();
    return result;
}

export function deleteEpisodeGroup(id: number): void {
    const result = db()
        .delete(EpisodeGroup)
        .where(eq(EpisodeGroup.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No episode group found with ID ${id} to delete.`);
}

export function deleteEpisodeGroups(where?: SQL): number {
    return db().delete(EpisodeGroup).where(where).run().changes;
}
