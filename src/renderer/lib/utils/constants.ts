
/**
 * Countries not longer existing in the ISO 3166-1 standard, but still used in some media databases.
 */
export const COUNTRY_NAMES: Record<string, string> = {
    "su": "Soviet Union",
    "yu": "Yugoslavia"
}

/**
 * Special cases for language codes that are not standard ISO 639-1 codes, but are used in some media databases.
 */
export const LANGUAGE_NAMES: Record<string, string> = {
    "la": "Spanish (LA)",
    "original": "Original"
}

/**
 * ISO language codes converted to the codes used in OpenSubtitles and other database.
 */
export const LANGUAGE_OS_CODES: Record<string, string> = {
    "la": "ea",
    "es": "es,sp",
    "az": "az-az,az-zb",
    "zh": "ze,zh-ca,zh-cn,zh-tw",
    "pt": "pm,pt-br,pt-pt",
}

/**
 * OpenSubtitles language codes converted to the their respective language names.
 */
export const OS_CODES_NAMES: Record<string, string> = {
    "ea": "Spanish (LA)",
    "es": "Spanish",
    "sp": "Spanish (EU)",
    "az-az": "Azerbaijani",
    "az-zb": "South Azerbaijani",
    "ze": "Chinese bilingual",
    "zh-ca": "Chinese (Cantonese)",
    "zh-cn": "Chinese (Simplified)",
    "zh-tw": "Chinese (Traditional)",
    "pt-br": "Portuguese (BR)",
    "pt-pt": "Portuguese (PT)",
    "pm": "Portuguese (MZ)",
}

/**
 * List of the most common languages used in media
 */
export const COMMON_LANGUAGES: string[] = [
    "en", "hi", "fr", "es", "la", "zh", "ja", "ko", "de", "it", "pt", "ru", "ar", "tr"
]

/**
 * Maximum rating values for different rating systems.
 */
export const MAX_RATING_VALUES: Record<string, number> = {
    "over5": 5,
    "over10": 10,
    "over100": 100,
}

export const ANIME_SEASONS_LABELS: Record<string, string> = {
    "SUMMER": "Summer",
    "WINTER": "Winter",
    "SPRING": "Spring",
    "FALL": "Fall"
}

export const ANIME_FORMATS_LABELS: Record<string, string> = {
    "TV": "TV",
    "TV_SHORT": "TV Short",
    "MOVIE": "Movie",
    "SPECIAL": "Special",
    "OVA": "OVA",
    "ONA": "ONA",
}