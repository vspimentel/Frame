import { AnyColumn, eq } from "drizzle-orm";
import { getDatabase } from "..";
import { NewReview, Review } from "../schema/review";

function db() {
    return getDatabase();
}

/**
 * Retrieves an unlisted  movie from the database based on the provided field and value.
 * @param {string} field - The field name to search by.
 * @param {string} value - The value to search for in the specified field.
 * @returns {Review | undefined} The review if found, otherwise undefined.
 */
export function getReviewByField(field: string, value: string): Review | undefined {
    const column = (Review as unknown as Record<string, AnyColumn>)[field];
    if (!column) return undefined;
    return db()
        .select()
        .from(Review)
        .where(eq(column, value))
        .get();

}

/**
 * Saves a new review to the database.
 * @param {NewReview} input - The data for the new review.
 * @returns {Review} The saved review.
 */
export function saveReview(input: NewReview): Review {
    const result = db()
        .insert(Review)
        .values(input)
        .returning()
        .get();

    return result;
}

export function updateReview(id: number, input: Partial<NewReview>): Review | undefined {
    const result = db()
        .update(Review)
        .set(input)
        .where(eq(Review.id, id))
        .returning()
        .get();
    return result;
}