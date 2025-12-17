export interface SoundboardCard {
    id: string;
    name: string;
    imageUrl: string;
    artist: string;
    oracleText?: string | null;
    isFavorite?: boolean;
    createdAt: any; // Firestore Timestamp
}

export interface Sound {
    id: string;
    name: string;
    url: string;
    storagePath: string;
    cardId: string;
    createdAt: any; // Firestore Timestamp
}

export interface UserProfile {
    displayName: string;
    email: string;
    photoURL?: string;
    generatedSoundCount?: number;
}
