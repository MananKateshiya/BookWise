'use client';

// Create hooks/useVapi.ts: the core hook. Initializes Vapi SDK, manages call lifecycle (idle, connecting, starting, listening, thinking, speaking), tracks messages array + currentMessage streaming, handles duration timer with maxDuration enforcement, session tracking via server actions

import { useState, useEffect, useRef, useCallback } from 'react';
import Vapi from '@vapi-ai/web';
import { useAuth } from '@clerk/nextjs';
import { useRouter } from 'next/navigation';

import { ASSISTANT_ID, DEFAULT_VOICE, VOICE_SETTINGS } from '@/lib/constants';
import { getVoice } from '@/lib/utils';
import { IBook, Messages } from '@/types';
import { startVoiceSession, stopVoiceSession } from '@/lib/actions/session.actions';

export function useLatestRef<T>(value: T) {
    const ref = useRef(value);

    useEffect(() => {
        ref.current = value;
    }, [value]);

    return ref;
}

const VAPI_API_KEY = process.env.NEXT_PUBLIC_VAPI_API_KEY;
const TIMER_INTERVAL_MS = 1000;

let vapi: InstanceType<typeof Vapi>;
function getVapi() {
    if (!vapi) {
        if (!VAPI_API_KEY) {
            throw new Error('NEXT_PUBLIC_VAPI_API_KEY environment variable is not set');
        }
        vapi = new Vapi(VAPI_API_KEY);
    }
    return vapi;
}

export type CallStatus = 'idle' | 'connecting' | 'starting' | 'listening' | 'thinking' | 'speaking';

function getModelOutputText(output: unknown): string {
    if (typeof output === 'string') return output;
    if (Array.isArray(output)) return output.map(getModelOutputText).join('');
    if (!output || typeof output !== 'object') return '';

    const outputRecord = output as Record<string, unknown>;
    for (const key of ['text', 'content', 'delta', 'output', 'message', 'value']) {
        if (key in outputRecord) {
            const text = getModelOutputText(outputRecord[key]);
            if (text) return text;
        }
    }

    return '';
}

export function useVapi(book: IBook, initialMaxDurationMinutes: number) {
    const { userId } = useAuth();
    const router = useRouter();

    const [status, setStatus] = useState<CallStatus>('idle');
    const [messages, setMessages] = useState<Messages[]>([]);
    const [currentMessage, setCurrentMessage] = useState('');
    const [currentUserMessage, setCurrentUserMessage] = useState('');
    const [duration, setDuration] = useState(0);
    const [maxDurationMinutes, setMaxDurationMinutes] = useState(initialMaxDurationMinutes);
    const [limitError, setLimitError] = useState<string | null>(null);
    const [isBillingError, setIsBillingError] = useState(false);

    const currentMessageRef = useRef('');
    const timerRef = useRef<NodeJS.Timeout | null>(null);
    const startTimeRef = useRef<number | null>(null);
    const sessionIdRef = useRef<string | null>(null);
    const maxDurationSecondsRef = useRef(initialMaxDurationMinutes * 60);
    const isStoppingRef = useRef(false);
    const hasModelOutputRef = useRef(false);

    const updateCurrentMessage = useCallback(
        (next: string | ((current: string) => string)) => {
            const message =
                typeof next === 'function' ? next(currentMessageRef.current) : next;
            currentMessageRef.current = message;
            setCurrentMessage(message);
        },
        [],
    );

    const durationRef = useLatestRef(duration);
    const voice = book.persona || DEFAULT_VOICE;

    // Set up Vapi event listeners
    useEffect(() => {
        const preserveCurrentMessage = () => {
            const unfinishedMessage = currentMessageRef.current;
            if (!unfinishedMessage.trim()) return;

            setMessages((prev) => {
                const isDupe = prev.some(
                    (message) =>
                        message.role === 'assistant' &&
                        message.content === unfinishedMessage,
                );
                return isDupe
                    ? prev
                    : [...prev, { role: 'assistant', content: unfinishedMessage }];
            });
        };

        const handlers = {
            'call-start': () => {
                isStoppingRef.current = false;
                setStatus('starting'); // AI speaks first, wait for it
                updateCurrentMessage('');
                setCurrentUserMessage('');
                hasModelOutputRef.current = false;

                // Start duration timer
                startTimeRef.current = Date.now();
                setDuration(0);
                timerRef.current = setInterval(() => {
                    if (startTimeRef.current) {
                        const newDuration = Math.min(
                            Math.floor((Date.now() - startTimeRef.current) / TIMER_INTERVAL_MS),
                            maxDurationSecondsRef.current,
                        );
                        durationRef.current = newDuration;
                        setDuration(newDuration);

                        if (
                            newDuration >= maxDurationSecondsRef.current &&
                            !isStoppingRef.current
                        ) {
                            isStoppingRef.current = true;
                            const sessionId = sessionIdRef.current;
                            sessionIdRef.current = null;
                            getVapi().stop();
                            if (sessionId) {
                                void stopVoiceSession(sessionId)
                                    .then((result) => {
                                        if (!result.success) {
                                            console.error(
                                                'Failed to save time-limited voice session:',
                                                result.error,
                                            );
                                        }
                                    })
                                    .catch((error) =>
                                        console.error(
                                            'Failed to save time-limited voice session:',
                                            error,
                                        ),
                                    )
                                    .finally(() => router.replace('/'));
                            } else {
                                router.replace('/');
                            }
                        }
                    }
                }, TIMER_INTERVAL_MS);
            },

            'call-end': () => {
                // Don't reset isStoppingRef here - delayed events may still fire
                setStatus('idle');
                preserveCurrentMessage();
                updateCurrentMessage('');
                setCurrentUserMessage('');
                hasModelOutputRef.current = false;

                // Stop timer
                if (timerRef.current) {
                    clearInterval(timerRef.current);
                    timerRef.current = null;
                }

                // End session tracking
                if (sessionIdRef.current) {
                    stopVoiceSession(sessionIdRef.current).catch((err) =>
                        console.error('Failed to end voice session:', err),
                    );
                    sessionIdRef.current = null;
                }

                startTimeRef.current = null;
            },

            'speech-start': () => {
                if (!isStoppingRef.current) {
                    setStatus('speaking');
                }
            },
            'speech-end': () => {
                if (!isStoppingRef.current) {
                    // After AI finishes speaking, user can talk
                    setStatus('listening');
                }
            },

            message: (message: {
                type: string;
                role?: string;
                transcriptType?: string;
                transcript?: string;
                output?: unknown;
            }) => {
                if (message.type === 'model-output') {
                    const outputText = getModelOutputText(message.output);
                    if (outputText) {
                        if (!hasModelOutputRef.current) {
                            hasModelOutputRef.current = true;
                            updateCurrentMessage(outputText);
                        } else {
                            updateCurrentMessage((current) => current + outputText);
                        }
                    }
                    return;
                }

                if (
                    message.type !== 'transcript' &&
                    message.type !== "transcript[transcriptType='final']"
                ) {
                    return;
                }
                if (
                    (message.role !== 'user' && message.role !== 'assistant') ||
                    (message.transcriptType !== 'partial' && message.transcriptType !== 'final') ||
                    typeof message.transcript !== 'string'
                ) {
                    return;
                }
                const { role, transcript, transcriptType } = message;

                // User finished speaking → AI is thinking
                if (role === 'user' && transcriptType === 'final') {
                    if (!isStoppingRef.current) {
                        setStatus('thinking');
                    }
                    setCurrentUserMessage('');
                    hasModelOutputRef.current = false;
                }

                // Partial user transcript → show real-time typing
                if (role === 'user' && transcriptType === 'partial') {
                    setCurrentUserMessage(transcript);
                    return;
                }

                // Partial AI transcript → show word-by-word
                if (role === 'assistant' && transcriptType === 'partial') {
                    if (!hasModelOutputRef.current) {
                        updateCurrentMessage(transcript);
                    }
                    return;
                }

                // Final transcript → add to messages
                if (transcriptType === 'final') {
                    if (role === 'assistant') {
                        updateCurrentMessage('');
                        hasModelOutputRef.current = false;
                    }
                    if (role === 'user') setCurrentUserMessage('');

                    setMessages((prev) => {
                        const isDupe = prev.some(
                            (m) => m.role === role && m.content === transcript,
                        );
                        return isDupe ? prev : [...prev, { role, content: transcript }];
                    });
                }
            },

            error: (error: Error) => {
                console.error('Vapi error:', error);
                // Don't reset isStoppingRef here - delayed events may still fire
                setStatus('idle');
                preserveCurrentMessage();
                updateCurrentMessage('');
                setCurrentUserMessage('');
                hasModelOutputRef.current = false;

                // Stop timer on error
                if (timerRef.current) {
                    clearInterval(timerRef.current);
                    timerRef.current = null;
                }

                // End session tracking on error
                if (sessionIdRef.current) {
                    stopVoiceSession(sessionIdRef.current).catch((err) =>
                        console.error('Failed to end voice session on error:', err),
                    );
                    sessionIdRef.current = null;
                }

                // Show user-friendly error message
                const errorMessage = error.message?.toLowerCase() || '';
                if (errorMessage.includes('timeout') || errorMessage.includes('silence')) {
                    setLimitError('Session ended due to inactivity. Click the mic to start again.');
                } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
                    setLimitError('Connection lost. Please check your internet and try again.');
                } else {
                    setLimitError('Session ended unexpectedly. Click the mic to start again.');
                }

                startTimeRef.current = null;
            },
        };

        // Register all handlers
        Object.entries(handlers).forEach(([event, handler]) => {
            getVapi().on(event as keyof typeof handlers, handler as () => void);
        });

        return () => {
            // End active session on unmount
            if (sessionIdRef.current) {
                const sessionId = sessionIdRef.current;
                sessionIdRef.current = null;
                getVapi().stop();
                stopVoiceSession(sessionId).catch((err) =>
                    console.error('Failed to end voice session on unmount:', err),
                );
            }
            // Cleanup handlers
            Object.entries(handlers).forEach(([event, handler]) => {
                getVapi().off(event as keyof typeof handlers, handler as () => void);
            });
            if (timerRef.current) clearInterval(timerRef.current);
        };
    }, [durationRef, router, updateCurrentMessage]);

    const start = useCallback(async () => {
        if (!userId) {
            setLimitError('Please sign in to start a voice session.');
            return;
        }

        setLimitError(null);
        setIsBillingError(false);
        isStoppingRef.current = false;
        setStatus('connecting');

        try {
            // Check session limits and create session record
            const result = await startVoiceSession(userId, book._id);

            if (!result.success) {
                setLimitError(result.error || 'Session limit reached. Please upgrade your plan.');
                setIsBillingError(result.isBillingError ?? false);
                setStatus('idle');
                return;
            }

            sessionIdRef.current = result.sessionId || null;
            const sessionLimitMinutes = result.maxDurationMinutes ?? 5;
            maxDurationSecondsRef.current = sessionLimitMinutes * 60;
            setMaxDurationMinutes(sessionLimitMinutes);

            const firstMessage = `Hey, good to meet you. Quick question before we dive in - have you actually read ${book.title} yet, or are we starting fresh?`;

            await getVapi().start(ASSISTANT_ID, {
                // @ts-expect-error The Vapi API accepts a list; the SDK currently types this as one value.
                clientMessages: ['transcript', 'model-output'],
                firstMessage,
                variableValues: {
                    title: book.title,
                    author: book.author,
                    bookId: book._id,
                },
                voice: {
                    provider: '11labs' as const,
                    voiceId: getVoice(voice).id,
                    model: 'eleven_turbo_v2_5' as const,
                    stability: VOICE_SETTINGS.stability,
                    similarityBoost: VOICE_SETTINGS.similarityBoost,
                    style: VOICE_SETTINGS.style,
                    useSpeakerBoost: VOICE_SETTINGS.useSpeakerBoost,
                },
            });
        } catch (err) {
            console.error('Failed to start call:', err);
            setStatus('idle');
            setLimitError('Failed to start voice session. Please try again.');
        }
    }, [book._id, book.title, book.author, voice, userId]);

    const stop = useCallback(() => {
        isStoppingRef.current = true;
        getVapi().stop();
    }, []);

    const clearError = useCallback(() => {
        setLimitError(null);
        setIsBillingError(false);
    }, []);

    const isActive =
        status === 'starting' ||
        status === 'listening' ||
        status === 'thinking' ||
        status === 'speaking';

    return {
        status,
        isActive,
        messages,
        currentMessage,
        currentUserMessage,
        duration,
        maxDurationMinutes,
        start,
        stop,
        limitError,
        isBillingError,
        clearError,
        // maxDurationSeconds,
        // remainingSeconds,
        // showTimeWarning,
    };
}

export default useVapi;
