"use client";

import useVapi from "@/hooks/vapi";
import { IBook } from "@/types";
import { Mic, MicOff } from "lucide-react";
import Image from "next/image";
import Transcript from "@/components/Transcript";

function VapiControls({ book }: { book: IBook }) {
  const {
    messages,
    currentMessage,
    currentUserMessage,
    status,
    isActive,
    duration,
    start,
    stop,
    clearError,
  } = useVapi(book);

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
                  className="vapi-status-dot vapi-status-dot-ready"
                  aria-hidden="true"
                />
                <span className="vapi-status-text">Ready</span>
              </div>
              <div className="vapi-badge-ai">
                <span className="vapi-badge-ai-text">
                  Voice: {book.persona ?? "Rachel"}
                </span>
              </div>
              <div className="vapi-badge-ai">
                <span className="vapi-badge-ai-text">0:00/15:00</span>
              </div>
            </div>
          </div>
        </div>
      </div>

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
