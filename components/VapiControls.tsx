"use client";

import useVapi from "@/hooks/vapi";
import { IBook } from "@/types";
import { Mic, MicOff } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import Transcript from "@/components/Transcript";
import type { CallStatus } from "@/hooks/vapi";

const statusLabels: Record<CallStatus, string> = {
  idle: "Ready",
  connecting: "Connecting",
  starting: "Starting",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};

const statusDotClasses: Record<CallStatus, string> = {
  idle: "ready",
  connecting: "connecting",
  starting: "connecting",
  listening: "listening",
  thinking: "thinking",
  speaking: "speaking",
};

function VapiControls({
  book,
  initialMaxDurationMinutes,
}: {
  book: IBook;
  initialMaxDurationMinutes: number;
}) {
  const {
    messages,
    currentMessage,
    currentUserMessage,
    status,
    isActive,
    duration,
    maxDurationMinutes,
    limitError,
    isBillingError,
    start,
    stop,
    clearError,
  } = useVapi(book, initialMaxDurationMinutes);
  const elapsedMinutes = Math.floor(duration / 60);
  const elapsedSeconds = String(duration % 60).padStart(2, "0");

  return (
    <>
      <div className="vapi-header-card">
        <div className="vapi-cover-wrapper">
          <Image
            src={book.coverURL}
            alt={book.title}
            width={130}
            height={195}
            className="vapi-cover-image"
            loading="eager"
          />
          <div className="vapi-mic-wrapper">
            <button
              onClick={isActive ? stop : start}
              disabled={status === "connecting"}
              className={`vapi-mic-btn ${isActive ? "vapi-mic-btn-active" : "vapi-mic-btn-inactive"}`}
              aria-label="Microphone"
              type="button"
            >
              {isActive ? (
                <MicOff className="w-6 h-6 text-[#212a3b]" aria-hidden="true" />
              ) : (
                <Mic className="w-6 h-6 text-[#212a3b]" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
        <div className="flex flex-collg:flex-row lg:items-start lg:gap-4">
          <div className="flex-1">
            <h1 className="font-serif text-2xl lg:text-3xl font-bold text-[#212a3b] leading-tight">
              {book.title}
            </h1>
            <p className="mt-1 text-sm text-[#3d485e]">by {book.author}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <div className="vapi-status-indicator">
                <span
                  className={`vapi-status-dot vapi-status-dot-${statusDotClasses[status]}`}
                  aria-hidden="true"
                />
                <span className="vapi-status-text" role="status" aria-live="polite">
                  {statusLabels[status]}
                </span>
              </div>
              <div className="vapi-badge-ai">
                <span className="vapi-badge-ai-text">
                  Voice: {book.persona ?? "Rachel"}
                </span>
              </div>
              <div className="vapi-badge-ai">
                <span className="vapi-badge-ai-text">
                  {elapsedMinutes}:{elapsedSeconds}/{maxDurationMinutes}:00
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {limitError && (
        <div className="error-banner" role="alert">
          <div className="error-banner-content">
            <p>{limitError}</p>
            <button
              type="button"
              onClick={clearError}
              className="error-banner-dismiss"
              aria-label="Dismiss error"
            >
              ×
            </button>
          </div>
          {isBillingError && (
            <Link href="/subscriptions" className="error-banner-link">
              View plans
            </Link>
          )}
        </div>
      )}

      <div className="vapi-transcript-wrapper w-full">
        <Transcript
          messages={messages}
          currentMessage={currentMessage}
          currentUserMessage={currentUserMessage}
        />
      </div>
    </>
  );
}

export default VapiControls;
