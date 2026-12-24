import apodRaw from '@/content/nasa/apod.json';
import planetsRaw from '@/content/nasa/planet-images.json';

/**
 * Cached NASA data, written by scripts/fetch-nasa.mjs (npm run fetch:nasa,
 * or the daily GitHub Action). Nothing here calls NASA at runtime.
 */
export interface ApodItem {
    date: string;            // YYYY-MM-DD (US Eastern, as APOD publishes)
    title: string;
    explanation: string;     // English, as published by NASA
    mediaType: 'image' | 'video' | 'other';
    url: string;
    hdurl: string | null;
    thumbnailUrl: string | null;
    copyright: string | null;
    licence: string;
    source: string;          // apod.nasa.gov page for that day
}

export interface NasaImage {
    nasaId: string;
    title: string;
    description: string;
    dateCreated: string | null;
    center: string | null;
    credit: string;
    thumbUrl: string;
    source: string;          // images.nasa.gov/details/<id>
}

export interface ApodCache { source: string; sourceUrl: string; fetchedAt: string | null; items: ApodItem[] }
export interface PlanetImagesCache {
    source: string; sourceUrl: string; licence: string; fetchedAt: string | null;
    bodies: Record<string, { query: string; fetchedAt: string; images: NasaImage[] }>;
}

export const APOD = apodRaw as ApodCache;
export const PLANET_IMAGES = planetsRaw as PlanetImagesCache;

/** Image to show for an APOD entry (videos use their thumbnail). */
export const apodPicture = (a: ApodItem) => (a.mediaType === 'image' ? a.url : a.thumbnailUrl);
