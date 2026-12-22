"use client";

import { useEffect, useRef } from "react";
import { Mic } from "lucide-react";

import type { Messages } from "@/types";

interface TranscriptProps {
  messages: Messages[];
  currentMessage: string;
  currentUserMessage: string;
}

function Transcript({
  messages,
  currentMessage,
  currentUserMessage,
}: TranscriptProps) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty =
    messages.length === 0 &&
    !currentMessage.trim() &&
    !currentUserMessage.trim();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, currentMessage, currentUserMessage]);

  return (
    <div className="transcript-container min-h-[400px]">
      {isEmpty ? (
        <div className="transcript-empty">
          <div className="transcript-empty-icon">
            <Mic className="w-12 h-12 text-[#c4b498]" aria-hidden="true" />
          </div>
          <h3 className="transcript-empty-text">No conversation yet</h3>
          <p className="transcript-empty-hint">
            Click the mic button above to start talking
          </p>
        </div>
      ) : (
        <div className="transcript-messages" role="log" aria-live="polite">
          {messages.map((message, index) => {
            const isUser = message.role === "user";

            return (
              <div
                className={`transcript-message ${
                  isUser
                    ? "transcript-message-user"
                    : "transcript-message-assistant"
                }`}
                key={`${message.role}-${index}`}
              >
                <div
                  className={`transcript-bubble ${
                    isUser
                      ? "transcript-bubble-user"
                      : "transcript-bubble-assistant"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            );
          })}
          {currentUserMessage && (
            <div className="transcript-message transcript-message-user">
              <div className="transcript-bubble transcript-bubble-user">
                {currentUserMessage}
                <span
                  className="transcript-cursor bg-white"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}
          {currentMessage && (
            <div className="transcript-message transcript-message-assistant">
              <div className="transcript-bubble transcript-bubble-assistant">
                {currentMessage}
                <span className="transcript-cursor" aria-hidden="true" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>
      )}
    </div>
  );
}

export default Transcript;
