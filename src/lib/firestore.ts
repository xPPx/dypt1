'use client';
import { db, storage } from '@/lib/firebase';
import { collection, doc, setDoc, serverTimestamp, query, orderBy, onSnapshot, getDoc, addDoc, deleteDoc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";
import { useAuth } from '@/hooks/use-auth';
import { SoundboardCard, Sound, UserProfile } from './types';
import { useEffect, useState } from 'react';
import { v4 as uuidv4 } from 'uuid';

interface ScryfallCard {
    id: string;
    name: string;
    image_uris?: {
        normal: string;
    };
    artist: string;
    oracle_text?: string;
}

export const useSoundboardCards = () => {
    const { user } = useAuth();
    const [cards, setCards] = useState<SoundboardCard[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!user) {
            setCards([]);
            setLoading(false);
            return;
        };

        const cardsCollection = collection(db, `users/${user.uid}/cards`);
        const q = query(cardsCollection, orderBy('createdAt', 'desc'));

        const unsubscribe = onSnapshot(q, (querySnapshot) => {
            const cardsData = querySnapshot.docs.map(doc => ({
                 id: doc.id, ...doc.data() 
            } as SoundboardCard));
            setCards(cardsData);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching soundboard cards:", error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [user]);

    return { cards, loading };
}

export const getCard = async (userId: string, cardId: string): Promise<SoundboardCard | null> => {
    const cardRef = doc(db, `users/${userId}/cards`, cardId);
    const cardSnap = await getDoc(cardRef);
    if (cardSnap.exists()) {
        return { id: cardSnap.id, ...cardSnap.data() } as SoundboardCard;
    }
    return null;
}

export const getSoundsForCard = (userId: string, cardId: string, setSounds: (sounds: Sound[]) => void) => {
    const soundsCollection = collection(db, `users/${userId}/cards/${cardId}/sounds`);
    const q = query(soundsCollection, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const soundsData: Sound[] = [];
        querySnapshot.forEach(doc => {
            soundsData.push({ id: doc.id, ...doc.data() } as Sound);
        });
        setSounds(soundsData);
    });

    return unsubscribe;
};

export const uploadSound = async (userId: string, cardId: string, soundName: string, file: Blob | File) => {
    if (!userId || !cardId || !soundName || !file) {
        throw new Error("Missing required parameters for sound upload.");
    }
    
    const soundId = uuidv4();
    const storagePath = `users/${userId}/cards/${cardId}/${soundId}`;
    const storageRef = ref(storage, storagePath);

    await uploadBytes(storageRef, file);
    const downloadURL = await getDownloadURL(storageRef);

    const soundDocRef = doc(db, `users/${userId}/cards/${cardId}/sounds`, soundId);
    await setDoc(soundDocRef, {
        id: soundId,
        name: soundName,
        url: downloadURL,
        storagePath: storagePath,
        cardId: cardId,
        createdAt: serverTimestamp()
    });
};

export const deleteSound = async (userId: string, cardId: string, soundId: string) => {
    if (!userId || !cardId || !soundId ) {
        throw new Error("Missing required parameters for sound deletion.");
    }

    const soundDocRef = doc(db, `users/${userId}/cards/${cardId}/sounds`, soundId);
    const soundSnap = await getDoc(soundDocRef);

    if(!soundSnap.exists()) {
        throw new Error("Sound not found.");
    }
    
    const soundData = soundSnap.data() as Sound;
    const storagePath = soundData.storagePath;

    // Delete from Storage
    const storageRef = ref(storage, storagePath);
    await deleteObject(storageRef);

    // Delete from Firestore
    await deleteDoc(soundDocRef);

    // Decrement user's sound count
    const userRef = doc(db, `users/${userId}`);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
        const currentCount = userSnap.data().generatedSoundCount || 0;
        await updateDoc(userRef, {
            generatedSoundCount: Math.max(0, currentCount - 1)
        });
    }
}


export const addCardToSoundboard = async (userId: string, card: ScryfallCard) => {
    if (!card.image_uris?.normal) {
        throw new Error("Card has no image.");
    }
    const cardRef = doc(db, `users/${userId}/cards`, card.id);
    
    const newCard: Omit<SoundboardCard, 'createdAt' | 'isFavorite'> = {
        id: card.id,
        name: card.name,
        imageUrl: card.image_uris.normal,
        artist: card.artist,
        oracleText: card.oracle_text || null,
    };

    try {
        await setDoc(cardRef, {
            ...newCard,
            isFavorite: false,
            createdAt: serverTimestamp()
        });
    } catch (error) {
        console.error("Error adding card to soundboard:", error);
        throw error;
    }
};

export const toggleFavorite = async (userId: string, cardId: string, currentState: boolean) => {
    const cardRef = doc(db, `users/${userId}/cards`, cardId);
    await updateDoc(cardRef, { isFavorite: !currentState });
};


export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      return userSnap.data() as UserProfile;
    }
    return null;
  };
  
  export const updateUserProfile = async (userId: string, data: Partial<UserProfile>) => {
    const userRef = doc(db, 'users', userId);
    await updateDoc(userRef, data);
  };
