
export type RatingRow = {
    Date: string;
    Name: string;
    Year: string;
    'Letterboxd URI': string;
    Rating: string
};

export type ActivityRow = {
    Date: string;
    Name: string;
    Year: string;
    'Letterboxd URI': string;
    Rating: string;
    Rewatch: string;
    Tags: string;
    'Watched Date': string;
}

export type ReviewRow = {
    Date: string;
    Name: string;
    Year: string;
    'Letterboxd URI': string;
    Rating: string;
    Rewatch: string;
    Review: string;
    Tags: string;
    'Watched Date': string;
}

export type LetterboxdReview = {
    id?: string;
    rating: number;
    review: string;
    liked: boolean;
    rewatch: boolean;
    containsSpoilers: boolean;
    addToDiary: boolean;
    watchedDate: string;
    tags: string;
};

type LetterboxdSavePayload = {
    rating?: number;
    like?: boolean;
    tags?: string[];
    review?: string | { text?: string; containsSpoilers?: boolean };
    diaryDetails?: { diaryDate?: string; rewatch?: boolean };
};

export type LetterboxdImportResult = {
    importedRatings: number;
    importedActivities: number;
}
export type LetterboxdSaveResponse = {
    logEntry: {
        id: string;
    };
};