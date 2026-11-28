import { and, AnyColumn, desc, eq } from "drizzle-orm";
import { getDatabase } from "..";
import { NewReview, Review } from "../schema/review";
import { SQL } from "drizzle-orm";

function db() {
    return getDatabase();
}

export function getReview(where?: SQL): Review | undefined {
    return db().select().from(Review).where(where).get();
}

export function getReviewsForMedia(mediaId: number, mediaApiId: number | null): Review[] {
    return db()
        .select()
        .from(Review)
        .where(and(
            eq(Review.mediaId, mediaId),
            mediaApiId ? eq(Review.mediaApiId, mediaApiId) : undefined
        ))
        .orderBy(desc(Review.date))
        .all();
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

export function deleteReview(id: number): void {
    const result = db()
        .delete(Review)
        .where(eq(Review.id, id))
        .run();
    if (result.changes === 0) throw new Error(`No review found with ID ${id} to delete.`);
}