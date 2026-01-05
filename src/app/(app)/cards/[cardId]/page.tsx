'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { addSoundFromShared, createSharedSound, deleteSound, getCard, getSharedSound, getSharedSoundId, getSoundsForCard, getUserProfile, toggleFavorite, updateUserProfile } from '@/lib/firestore';
import { SoundboardCard, Sound, SoundGenerationMetadata } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { Music, X, Pause, Play, Loader2, Heart, WandSparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generatePhrase, generateSpeech } from '@/ai/flows/generate-sound-flow';
import { deleteLocalSound, listLocalSoundsForCard, saveLocalSoundFromUrl } from '@/ai/tts/local-sounds';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DEFAULT_TONE_ID, TONE_OPTIONS, ToneId } from '@/lib/tts/tones';

type LocalSoundEntry = {
    id: string;
    name: string;
    cardId: string;
    localPath?: string;
    localUrl?: string;
    url?: string;
    generation?: SoundGenerationMetadata;
    createdAt: Date;
    isLocalOnly: true;
};

type SoundEntry = Sound | LocalSoundEntry;

const personalityOptions = [
    { id: 'saltLevel', label: 'Salt Level', description: 'Polite to extremely salty' },
    { id: 'goblinicity', label: 'Goblin-icity', description: 'Shakespearian to chaotic goblin' },
    { id: 'triggerPanic', label: 'Trigger Panic', description: 'Calm and slow to high-speed auctioneer' },
    { id: 'edgelord', label: 'Edgelord Slider', description: 'Bright and heroic to dark and brooding' },
    { id: 'fourthWallBreak', label: 'Fourth Wall Breaker', description: 'Stays in character to complains about sleeves' },
    { id: 'sarcasm', label: 'Sarcasm Dial', description: 'Genuinely helpful to dripping with condescension' },
    { id: 'mythicRarityEgo', label: 'Mythic Rarity Ego', description: 'Humble token to arrogant win-con' },
    { id: 'ancientLore', label: 'Ancient Lore Filter', description: 'Modern slang to archaic language' },
    { id: 'dadJoke', label: 'Dad Joke Intensity', description: 'No puns to maximum pun-ishment' },
    { id: 'drunkenDwarf', label: 'Drunken Dwarf Factor', description: 'Sober to slurring tavern energy' },
];

const personalityLabelById = new Map(personalityOptions.map((option) => [option.id, option.label]));

function formatTime(seconds: number) {
    if (!Number.isFinite(seconds) || seconds <= 0) {
        return '0:00';
    }
    const totalSeconds = Math.floor(seconds);
    const minutes = Math.floor(totalSeconds / 60);
    const remainingSeconds = totalSeconds % 60;
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`;
}

function truncateTitle(value: string, maxLength = 36) {
    if (!value) return '';
    if (value.length <= maxLength) return value;
    return `${value.slice(0, maxLength).trimEnd()}...`;
}

function SoundPlayer({
    sound,
    onDeleteLocalOnly,
}: {
    sound: SoundEntry;
    onDeleteLocalOnly?: (soundId: string) => void;
}) {
    const [isPlaying, setIsPlaying] = useState(false);
    const [duration, setDuration] = useState(0);
    const [currentTime, setCurrentTime] = useState(0);
    const audioRef = useRef<HTMLAudioElement>(null);
    const { user } = useAuth();
    const { toast } = useToast();
    const isLocalOnly = 'isLocalOnly' in sound && sound.isLocalOnly;
    const sourceUrl = sound.localUrl || ('url' in sound ? sound.url : undefined) || '';

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play().catch((error) => {
                console.warn('Audio playback failed:', error);
            });
        }
    };

    const handleDelete = async () => {
        if (!user && !isLocalOnly) return;
        try {
            let localDeleteError: string | null = null;
            if (sound.localPath) {
                const localResult = await deleteLocalSound(sound.localPath);
                if (!localResult.deleted && localResult.error !== 'not_found') {
                    localDeleteError = localResult.error ?? 'local_delete_failed';
                }
            }

            if (isLocalOnly) {
                if (localDeleteError) {
                    toast({
                        variant: "destructive",
                        title: "Sound deleted with warnings",
                        description: "Removed from the list, but the local file could not be deleted.",
                    });
                } else {
                    toast({ title: "Sound deleted successfully" });
                }
                onDeleteLocalOnly?.(sound.id);
                return;
            }

            const deleteResult = await deleteSound(user.uid, sound.cardId, sound.id);
            if (deleteResult.storageError || localDeleteError) {
                toast({
                    variant: "destructive",
                    title: "Sound deleted with warnings",
                    description: "Removed from your list, but a file could not be deleted.",
                });
            } else {
                toast({ title: "Sound deleted successfully" });
            }
        } catch (error) {
            console.error("Error deleting sound:", error);
            toast({ variant: "destructive", title: "Failed to delete sound" });
        }
    };

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handleLoaded = () => setDuration(audio.duration || 0);
        const handleTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
        const handlePlay = () => setIsPlaying(true);
        const handlePause = () => setIsPlaying(false);
        const handleEnded = () => setIsPlaying(false);

        audio.addEventListener('loadedmetadata', handleLoaded);
        audio.addEventListener('timeupdate', handleTimeUpdate);
        audio.addEventListener('play', handlePlay);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('ended', handleEnded);

        return () => {
            audio.removeEventListener('loadedmetadata', handleLoaded);
            audio.removeEventListener('timeupdate', handleTimeUpdate);
            audio.removeEventListener('play', handlePlay);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('ended', handleEnded);
        }
    }, [sourceUrl]);

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.pause();
        audio.currentTime = 0;
        setCurrentTime(0);
        setDuration(audio.duration || 0);
    }, [sourceUrl]);

    const handleSeek = (value: number[]) => {
        const nextTime = value[0] ?? 0;
        if (audioRef.current) {
            audioRef.current.currentTime = nextTime;
        }
        setCurrentTime(nextTime);
    };

    const toneLabel =
        sound.generation?.toneLabel ??
        sound.generation?.toneId ??
        ('toneId' in sound ? sound.toneId : undefined) ??
        '';
    const sliderEntries = personalityOptions
        .map((option) => {
            const value = sound.generation?.sliders?.[option.id];
            if (!value || Number(value) <= 0) return null;
            const label = personalityLabelById.get(option.id) ?? option.id;
            return `${label}: ${value}`;
        })
        .filter((entry): entry is string => Boolean(entry));
    const summaryParts = [];
    if (toneLabel) {
        summaryParts.push(`Narrator: ${toneLabel}`);
    }
    if (sliderEntries.length > 0) {
        summaryParts.push(...sliderEntries);
    } else if (toneLabel) {
        summaryParts.push('Defaults');
    }
    const summaryLine = summaryParts.length > 0 ? summaryParts.join(' | ') : 'No metadata';

    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const sliderMax = safeDuration > 0 ? safeDuration : 1;
    const sliderValue = Math.min(currentTime, sliderMax);

    const displayName = truncateTitle(sound.name, 42);

    return (
        <div className="relative space-y-3 rounded-lg border border-dashed border-muted-foreground/30 p-3">
            <Button
                size="icon"
                variant="ghost"
                onClick={handleDelete}
                className="absolute right-2 top-2 h-6 w-6 p-0 text-destructive/80 hover:text-destructive"
                title="Delete sound"
            >
                <X className="h-3.5 w-3.5" />
            </Button>
            <div className="flex items-start gap-4 pr-8">
                <Button size="icon" variant="ghost" onClick={togglePlay} className="flex-shrink-0">
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </Button>
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Music className="h-4 w-4 text-primary" />
                        <span className="font-medium">{displayName}</span>
                        {isLocalOnly && (
                            <span className="text-xs text-muted-foreground">Not saved</span>
                        )}
                    </div>
                    <p className="text-xs text-muted-foreground">{summaryLine}</p>
                </div>
                <div className="ml-auto text-xs text-muted-foreground tabular-nums">
                    {formatTime(currentTime)} / {formatTime(duration)}
                </div>
            </div>
            <Slider
                min={0}
                max={sliderMax}
                step={0.1}
                value={[sliderValue]}
                onValueChange={handleSeek}
                disabled={!sourceUrl || sliderMax <= 0}
            />
            <audio ref={audioRef} src={sourceUrl} preload="metadata" />
        </div>
    );
}

export default function CardDetailPage() {
    const params = useParams();
    const cardId = params.cardId as string;
    const [card, setCard] = useState<SoundboardCard | null>(null);
    const [sounds, setSounds] = useState<Sound[]>([]);
    const [userSoundCount, setUserSoundCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const { user } = useAuth();
    const { toast } = useToast();
    
    const [personalityValues, setPersonalityValues] = useState<Record<string, number>>(() =>
        personalityOptions.reduce((acc, option) => ({ ...acc, [option.id]: 0 }), {})
    );
    const [activeSlider, setActiveSlider] = useState<string | null>(null);
    const [toneId, setToneId] = useState<ToneId>(DEFAULT_TONE_ID);
    const selectedTone = useMemo(
        () => TONE_OPTIONS.find((option) => option.id === toneId) ?? TONE_OPTIONS[0],
        [toneId]
    );
    const [localSounds, setLocalSounds] = useState<LocalSoundEntry[]>([]);

    useEffect(() => {
        if (!user || !cardId) return;

        const fetchCardData = async () => {
            setLoading(true);
            const cardData = await getCard(user.uid, cardId);
            setCard(cardData);
            
            const userProfile = await getUserProfile(user.uid);
            setUserSoundCount(userProfile?.generatedSoundCount || 0);
            
            setLoading(false);
        };
        
        fetchCardData();

        const unsubscribe = getSoundsForCard(user.uid, cardId, setSounds);

        return () => unsubscribe();
    }, [user, cardId]);

    useEffect(() => {
        if (localSounds.length === 0) return;
        const savedLocalPaths = new Set(
            sounds.map((sound) => sound.localPath).filter((path): path is string => Boolean(path))
        );
        if (savedLocalPaths.size === 0) return;
        setLocalSounds((prev) =>
            prev.filter((sound) => !sound.localPath || !savedLocalPaths.has(sound.localPath))
        );
    }, [sounds, localSounds.length]);

    useEffect(() => {
        if (!cardId) return;
        let isActive = true;
        const loadLocalSounds = async () => {
            try {
                const entries = await listLocalSoundsForCard(cardId);
                if (!isActive || entries.length === 0) return;
                setLocalSounds((prev) => {
                    const byKey = new Map(
                        prev.map((sound) => [sound.localPath ?? sound.id, sound])
                    );
                    for (const entry of entries) {
                        const localPath = entry.localPath;
                        if (!localPath || byKey.has(localPath)) continue;
                        const toneLabel =
                            TONE_OPTIONS.find((option) => option.id === entry.metadata.toneId)?.label ??
                            entry.metadata.toneId;
                        byKey.set(localPath, {
                            id: `local:${localPath}`,
                            name: entry.metadata.phrase,
                            cardId: entry.metadata.cardId,
                            localPath,
                            localUrl: entry.localUrl,
                            generation: {
                                toneId: entry.metadata.toneId,
                                toneLabel,
                                sliders: entry.metadata.sliders,
                            },
                            createdAt: new Date(entry.createdAt),
                            isLocalOnly: true,
                        });
                    }
                    return Array.from(byKey.values()).sort(
                        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
                    );
                });
            } catch (error) {
                console.warn('Failed to load local sounds.', error);
            }
        };
        loadLocalSounds();
        return () => {
            isActive = false;
        };
    }, [cardId]);
    
    const canGenerate = !isGenerating;

    const addLocalSoundEntry = ({
        phrase,
        sourceUrl,
        metadata,
        localInfo,
    }: {
        phrase: string;
        sourceUrl: string;
        metadata: SoundGenerationMetadata;
        localInfo?: { localPath?: string; localUrl?: string };
    }) => {
        const localPath = localInfo?.localPath;
        const id =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
                ? crypto.randomUUID()
                : `local-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        setLocalSounds((prev) => [
            {
                id,
                name: phrase,
                cardId,
                localPath,
                localUrl: localInfo?.localUrl,
                url: localInfo?.localUrl ? undefined : sourceUrl,
                generation: metadata,
                createdAt: new Date(),
                isLocalOnly: true,
            },
            ...prev,
        ]);
    };

    const handleRemoveLocalSound = (soundId: string) => {
        setLocalSounds((prev) => prev.filter((sound) => sound.id !== soundId));
    };

    const handleGenerateSound = async () => {
        if (!card || !user || !canGenerate) return;
        setIsGenerating(true);

        try {
            const phraseInput = {
                cardName: card.name,
                cardArtist: card.artist,
                oracleText: card.oracleText || '',
                ...personalityValues,
            };

            const { phrase } = await generatePhrase(phraseInput);
            const generationMetadata: SoundGenerationMetadata = {
                toneId,
                toneLabel: selectedTone.label,
                sliders: { ...personalityValues },
            };
            const localMetadata = {
                cardId: card.id,
                cardName: card.name,
                phrase,
                toneId,
                sliders: { ...personalityValues },
            };
            const sharedSoundId = await getSharedSoundId(phrase, toneId);
            let sharedSound = await getSharedSound(sharedSoundId);
            let saveError: unknown = null;
            let didSave = false;
            let localInfo: { localPath?: string; localUrl?: string } | undefined;
            let generatedAudioDataUri: string | null = null;
            let localEntryAdded = false;

            const addLocalEntryIfPossible = (sourceUrl: string) => {
                if (!localInfo?.localPath) return;
                addLocalSoundEntry({
                    phrase,
                    sourceUrl: localInfo.localUrl ?? sourceUrl,
                    metadata: generationMetadata,
                    localInfo,
                });
                localEntryAdded = true;
            };

            if (sharedSound) {
                try {
                    localInfo = await saveLocalSoundFromUrl({ url: sharedSound.url, metadata: localMetadata });
                } catch (error) {
                    console.warn('Local sound save failed:', error);
                }
                addLocalEntryIfPossible(localInfo?.localUrl ?? sharedSound.url);
                setIsGenerating(false);
                try {
                    await addSoundFromShared(user.uid, card.id, phrase, sharedSound, generationMetadata, localInfo);
                    didSave = true;
                } catch (error) {
                    saveError = error;
                }
            } else {
                console.log('[TTS] oracleText:', card.oracleText || '');
                const { audioDataUri, localPath, localUrl } = await generateSpeech({
                    phrase,
                    toneId,
                    metadata: localMetadata,
                });
                generatedAudioDataUri = audioDataUri;
                localInfo = { localPath, localUrl };
                addLocalEntryIfPossible(localUrl ?? audioDataUri);
                setIsGenerating(false);
                try {
                    const response = await fetch(audioDataUri);
                    const blob = await response.blob();
                    sharedSound = await createSharedSound({
                        sharedSoundId,
                        phrase,
                        toneId,
                        file: blob,
                        userId: user.uid,
                    });
                    await addSoundFromShared(user.uid, card.id, phrase, sharedSound, generationMetadata, localInfo);
                    didSave = true;
                } catch (error) {
                    saveError = error;
                }
            }

            if (didSave) {
                const newSoundCount = (userSoundCount || 0) + 1;
                await updateUserProfile(user.uid, { generatedSoundCount: newSoundCount });
                setUserSoundCount(newSoundCount);

                toast({
                    title: "Sound Generated!",
                    description: `Phrase: "${phrase}"`,
                });
                setDialogOpen(false);
            } else if (saveError) {
                console.error("Error saving sound:", saveError);
                if (!localEntryAdded && (localInfo?.localUrl || sharedSound?.url || generatedAudioDataUri)) {
                    addLocalSoundEntry({
                        phrase,
                        sourceUrl: localInfo?.localUrl ?? sharedSound?.url ?? generatedAudioDataUri ?? '',
                        metadata: generationMetadata,
                        localInfo,
                    });
                }
                toast({
                    variant: "destructive",
                    title: "Sound generated, but not saved",
                    description: `Phrase: "${phrase}". Upload to shared storage failed.`,
                });
            }
        } catch (error) {
            console.error("Error generating sound:", error);
            toast({
                variant: "destructive",
                title: "Oh no! Something went wrong.",
                description: "Could not generate sound. Please try again later.",
            });
        } finally {
            setIsGenerating(false);
        }
    };
    
    const handleSliderChange = (id: string, value: number[]) => {
        setPersonalityValues(prev => ({...prev, [id]: value[0]}));
    };

    const handleToggleFavorite = async () => {
        if (!user || !card) return;
        try {
            await toggleFavorite(user.uid, card.id, card.isFavorite || false);
            setCard(prev => prev ? { ...prev, isFavorite: !prev.isFavorite } : null);
        } catch (error) {
            console.error("Error toggling favorite:", error);
            toast({ variant: "destructive", title: "Failed to update favorite status" });
        }
    };
    
    if (loading) {
        return <div className="flex justify-center items-center py-24">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>;
    }

    if (!card) {
        return <div className="text-center py-24">Card not found.</div>;
    }

    const generateButton = (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
                <Button size="sm" disabled={isGenerating}>
                    <WandSparkles className="mr-2 h-4 w-4" />
                    Generate Custom Sound
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>Customize Your Sound</DialogTitle>
                    <DialogDescription>
                        Click on a personality to activate and adjust its slider. A value of 0 means the trait is deactivated.
                    </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[60vh] pr-6">
                    <div className="space-y-6 py-4">
                        <div className="space-y-2">
                            <Label htmlFor="tone-select" className="font-semibold">Voice Tone Sample</Label>
                            <Select value={toneId} onValueChange={(value) => setToneId(value as ToneId)} disabled={isGenerating}>
                                <SelectTrigger id="tone-select">
                                    <SelectValue placeholder="Select a tone" />
                                </SelectTrigger>
                                <SelectContent>
                                    {TONE_OPTIONS.map((option) => (
                                        <SelectItem key={option.id} value={option.id}>
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <p className="text-xs text-muted-foreground">{selectedTone.description}</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                        {personalityOptions.map((option) => {
                            const isActive = activeSlider === option.id;
                            const isSet = personalityValues[option.id] > 0;
                            return (
                                <div key={option.id} className="space-y-2">
                                    <div 
                                        className={cn(
                                            "p-3 rounded-lg cursor-pointer border-2",
                                            isActive ? "border-primary bg-primary/10" : "border-transparent hover:bg-muted"
                                        )} 
                                        onClick={() => setActiveSlider(isActive ? null : option.id)}
                                    >
                                        <div className="flex justify-between items-center">
                                            <Label htmlFor={option.id} className="font-semibold cursor-pointer">{option.label}</Label>
                                            {isSet && (
                                                <span className="text-sm font-bold text-primary w-8 text-center bg-primary/20 rounded-full px-2">
                                                    {personalityValues[option.id]}
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1">{option.description}</p>
                                    </div>
                                    {isActive && (
                                         <div className="bg-muted p-3 rounded-lg">
                                            <div className="flex items-center gap-4">
                                                <span className="text-xs text-muted-foreground">0</span>
                                                <Slider
                                                    id={option.id}
                                                    min={0}
                                                    max={5}
                                                    step={1}
                                                    value={[personalityValues[option.id]]}
                                                    onValueChange={(value) => handleSliderChange(option.id, value)}
                                                    disabled={isGenerating}
                                                />
                                                <span className="text-xs text-muted-foreground">5</span>
                                            </div>
                                         </div>
                                    )}
                                </div>
                            )
                        })}
                        </div>
                    </div>
                </ScrollArea>
                <DialogFooter>
                    <Button type="button" onClick={handleGenerateSound} disabled={isGenerating}>
                         {isGenerating ? (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                            <WandSparkles className="mr-2 h-4 w-4" />
                        )}
                        Generate
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    return (
        <TooltipProvider>
            <div className="grid md:grid-cols-3 gap-8">
                <div className="md:col-span-1">
                    <Card className="sticky top-24">
                        <CardContent className="p-0">
                            <Image
                                src={card.imageUrl}
                                alt={card.name}
                                width={500}
                                height={700}
                                className="rounded-t-lg"
                            />
                        </CardContent>
                    </Card>
                </div>
                <div className="md:col-span-2 space-y-8">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex justify-between items-start">
                                <div className="flex-grow">
                                    <h2 className="text-2xl font-semibold leading-none tracking-tight">{card.name}</h2>
                                    <p className="text-sm text-muted-foreground mt-1">by {card.artist}</p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                                     <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button variant="ghost" size="icon" onClick={handleToggleFavorite}>
                                                <Heart className={cn("h-6 w-6", card.isFavorite ? "text-red-500 fill-current" : "text-muted-foreground")} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{card.isFavorite ? "Remove from Favorites" : "Add to Favorites"}</p>
                                        </TooltipContent>
                                    </Tooltip>
                                    {generateButton}
                                </div>
                            </CardTitle>
                             {card.oracleText && (
                                <ScrollArea className="h-24 w-full rounded-md border p-4 text-xs text-muted-foreground">
                                    {card.oracleText}
                                </ScrollArea>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-4">
                            {[...localSounds, ...sounds].length > 0 ? (
                                <div className="space-y-2">
                                    {[...localSounds, ...sounds].map((sound) => (
                                        <SoundPlayer
                                            key={sound.id}
                                            sound={sound}
                                            onDeleteLocalOnly={
                                                'isLocalOnly' in sound ? handleRemoveLocalSound : undefined
                                            }
                                        />
                                    ))}
                                </div>
                            ) : (
                                isGenerating ? (
                                    <div className="text-center text-muted-foreground">
                                        <p>Generating your custom sound...</p>
                                        <p className="text-xs mt-2">This may take a moment.</p>
                                    </div>
                                ) : (
                                    <p className="text-muted-foreground">No sounds have been generated for this card yet.</p>
                                )
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </TooltipProvider>
    );
}
