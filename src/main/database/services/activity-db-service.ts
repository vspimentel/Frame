import { getDatabase } from "..";
import { desc, eq } from "drizzle-orm";
import { Activity, NewActivity } from "../schema/activity";

function db() {
    return getDatabase();
}

/**
 * Retrieves all activities from the database, ordered by their timestamps.
 * @param {number} page - The page number for pagination.
 * @param {number} pageSize - The number of activities to retrieve per page.
 * @returns {{activities: Activity[], totalCount: number}} An object containing the list of activities and the total count.
 */
export function getPagedActivities(page: number, pageSize: number): Activity[] {
    const offset = (page - 1) * pageSize;

    const activities = db()
        .select()
        .from(Activity)
        .orderBy(desc(Activity.timestamp), desc(Activity.id))
        .limit(pageSize)
        .offset(offset)
        .all();

    //const totalCount = await db().$count(Activity);

    return activities;
}

export function getLastActivity(): Activity | undefined {
    const lastActivity = db()
        .select()
        .from(Activity)
        .orderBy(desc(Activity.timestamp), desc(Activity.id))
        .limit(1)
        .get();

    return lastActivity;
}

export function getActivity(letterboxdId: string): Activity | undefined {
    const activity = db()
        .select()
        .from(Activity)
        .where(eq(Activity.letterboxdId, letterboxdId))
        .get();

    return activity;
}

export function saveActivity(activity: NewActivity): Activity {
    const result = db()
        .insert(Activity)
        .values(activity)
        .returning()
        .get();

    return result;
}
