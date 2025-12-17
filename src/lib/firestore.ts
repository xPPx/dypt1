'use client';
import { db } from '@/lib/firebase';
import { collection, doc, setDoc, serverTimestamp, query, orderBy, where, getDocs, onSnapshot } from 'firebase/firestore';
import { useAuth } from '@/hooks/use-auth';
import { SoundboardCard } from './types';
import { useToast } from '@/hooks/use-toast';
import { useEffect, useState } from 'react';

// This is a placeholder ScryfallCard type. 
// In a real app, you might want to share this with the add page.
interface ScryfallCard {
    id: string;
    name: string;
    image_uris?: {
        normal: string;
    };
    artist: string;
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


export const addCardToSoundboard = async (userId: string, card: ScryfallCard) => {
    if (!card.image_uris?.normal) {
        throw new Error("Card has no image.");
    }
    const cardRef = doc(db, `users/${userId}/cards`, card.id);
    
    const newCard: Omit<SoundboardCard, 'createdAt'> = {
        id: card.id,
        name: card.name,
        imageUrl: card.image_uris.normal,
        artist: card.artist,
    };

    try {
        await setDoc(cardRef, {
            ...newCard,
            createdAt: serverTimestamp()
        });
    } catch (error) {
        console.error("Error adding card to soundboard:", error);
        throw error;
    }
};