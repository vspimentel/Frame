import { getDatabase } from "..";
import { and, AnyColumn, desc, eq, gte, like, lte, or } from "drizzle-orm";
import { Activity, NewActivity } from "../schema/activity";
import { ActivityFilters } from "#types/history";
import { SQL } from "drizzle-orm";

function db() {
    return getDatabase();
}

/**
 * Retrieves all activities from the database, ordered by their timestamps.
 * @param {number} page - The page number for pagination.
 * @param {number} pageSize - The number of activities to retrieve per page.
 * @param {ActivityFilters} filters - The filters to apply to the query.
 * @returns {{activities: Activity[], totalCount: number}} An object containing the list of activities and the total count.
 */
export function getPagedActivities(page: number, pageSize: number, filters: ActivityFilters): Activity[] {
    const offset = (page - 1) * pageSize;

    const conditions = [];
    if (filters.category && filters.category !== "all") {
        conditions.push(eq(Activity.category, filters.category));
    }

    const searchQuery = filters.query?.trim();
    if (searchQuery) {
        conditions.push(or(
            like(Activity.title, `%${searchQuery}%`),
            like(Activity.episodes, `%${searchQuery}%`)
        ));
    }

    if (filters.startDate) {
        conditions.push(gte(Activity.timestamp, filters.startDate));
    }

    if (filters.endDate) {
        conditions.push(lte(Activity.timestamp, filters.endDate));
    }

    const query = db().select().from(Activity).$dynamic();
    if (conditions.length) query.where(and(...conditions));

    const activities = query
        .orderBy(desc(Activity.timestamp), desc(Activity.id))
        .limit(pageSize)
        .offset(offset)
        .all();

    return activities;
}

export function getLastActivity(where?: SQL): Activity | undefined {
    const lastActivity = db()
        .select()
        .from(Activity)
        .where(where)
        .orderBy(desc(Activity.timestamp), desc(Activity.id))
        .limit(1)
        .get();

    return lastActivity;
}

export function getActivity(where?: SQL): Activity | undefined {
    return db().select().from(Activity).where(where).get();
}

export function getActivities(where?: SQL): Activity[] {
    return db().select().from(Activity).where(where).all();
}

export function saveActivity(activity: NewActivity): Activity {
    const result = db()
        .insert(Activity)
        .values(activity)
        .returning()
        .get();

    return result;
}

export function updateActivity(id: number, input: Partial<NewActivity>): Activity | undefined {
    const result = db()
        .update(Activity)
        .set(input)
        .where(eq(Activity.id, id))
        .returning()
        .get();
    return result;
}
export function deleteActivity(id: number): void {
    const result = db()
        .delete(Activity)
        .where(eq(Activity.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No activity found with ID ${id} to delete.`);
}
