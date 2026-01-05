export interface SoundboardCard {
    id: string;
    name: string;
    imageUrl: string;
    artist: string;
    oracleText?: string | null;
    isFavorite?: boolean;
    createdAt: any; // Firestore Timestamp
}

export interface SoundGenerationMetadata {
    toneId?: string;
    toneLabel?: string;
    sliders?: Record<string, number>;
}

export interface Sound {
    id: string;
    name: string;
    url: string;
    storagePath: string;
    cardId: string;
    sharedSoundId?: string;
    toneId?: string;
    localPath?: string;
    localUrl?: string;
    generation?: SoundGenerationMetadata;
    createdAt: any; // Firestore Timestamp
}

export interface SharedSound {
    id: string;
    phrase: string;
    toneId: string;
    url: string;
    storagePath: string;
    createdAt: any; // Firestore Timestamp
    createdBy?: string;
}

export interface UserProfile {
    displayName: string;
    email: string;
    photoURL?: string;
    generatedSoundCount?: number;
}
