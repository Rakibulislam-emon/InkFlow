"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { Card, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Card as CardType } from "@/types";
import { cn } from "@/lib/utils";
import {
  Maximize2,
  RotateCcw,
  Trash2,
  Loader2,
  ArrowLeftRight,
  Pencil,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import Image from "next/image";
import Link from "next/link";
import { useFlashcards } from "@/hooks/useFlashcards";
import { getConfusionGroupForChar } from "@/lib/confusion-groups";

interface FlashcardProps {
  card: CardType;
  className?: string;
  isFlipped?: boolean;
  onFlip?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
}

export function Flashcard({
  card,
  className,
  isFlipped: controlledIsFlipped,
  onFlip,
  onDelete,
  onEdit,
}: FlashcardProps) {
  const [localIsFlipped, setLocalIsFlipped] = useState(false);
  const { deleteCard, loading: isDeleting } = useFlashcards();
  const [showLightbox, setShowLightbox] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isFlipped =
    controlledIsFlipped !== undefined ? controlledIsFlipped : localIsFlipped;
  const toggleFlip = () => {
    if (onFlip) {
      onFlip();
    } else {
      setLocalIsFlipped(!localIsFlipped);
    }
  };

  const handleDelete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this card?")) {
      const success = await deleteCard(card.id, card.image_url);
      if (success && onDelete) {
        onDelete();
      }
    }
  };

  const handleEdit = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onEdit) onEdit();
  };

  const handleExpand = (e: React.MouseEvent) => {
    e.stopPropagation();
    setShowLightbox(true);
  };

  // Close lightbox on Escape
  useEffect(() => {
    if (!showLightbox) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowLightbox(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showLightbox]);

  return (
    <>
      <div
        className={cn(
          "group perspective-1000 w-full h-[320px] md:h-[400px] cursor-pointer",
          className,
        )}
        onClick={toggleFlip}
      >
        <div
          className={cn(
            "relative w-full h-full flashcard-inner",
            isFlipped ? "flashcard-flip" : "",
          )}
        >
          {/* Front Side: Image */}
          <div className="absolute inset-0 flashcard-front">
            <Card className="w-full h-full overflow-hidden border-2 hover:border-indigo-500 transition-colors bg-white dark:bg-slate-900 shadow-lg relative">
              <CardContent className="p-0 h-full flex flex-col">
                <div className="relative flex-1 bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-8">
                  {card.image_url ? (
                    <Image
                      src={card.image_url}
                      alt="Flashcard reference"
                      fill
                      className="object-contain p-6 transition-opacity opacity-100"
                      unoptimized={card.image_url.includes("supabase.co")}
                    />
                  ) : (
                    <div className="text-slate-400 italic">
                      No image available
                    </div>
                  )}

                  {/* Top Controls */}
                  <div className="absolute top-4 right-4 flex gap-2 z-30">
                    <button
                      type="button"
                      onClick={handleExpand}
                      className="text-slate-400 hover:text-indigo-500 transition-colors bg-white/90 dark:bg-slate-800/90 p-2 rounded-full shadow-sm hover:scale-110 active:scale-95 border border-slate-100 dark:border-slate-700"
                      title="Expand image"
                    >
                      <Maximize2 className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="absolute bottom-4 left-4 flex flex-wrap gap-2 z-10">
                    {card.tags
                      ?.filter((t) => t.startsWith("@"))
                      .map((tag) => (
                        <Badge
                          key={tag}
                          className="bg-indigo-500/80 text-white backdrop-blur-sm border-0 text-xs font-semibold"
                        >
                          {tag.slice(1)}
                        </Badge>
                      ))}
                    {card.tags
                      ?.filter((t) => !t.startsWith("@"))
                      .map((tag) => (
                        <Badge
                          key={tag}
                          variant="secondary"
                          className="bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm"
                        >
                          #{tag}
                        </Badge>
                      ))}
                  </div>
                </div>
                <div className="h-16 bg-white dark:bg-slate-900 border-t flex items-center justify-center">
                  <span className="text-sm font-medium text-slate-500">
                    Tap to reveal transcription
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Back Side: Transcription & Details */}
          <div className="absolute inset-0 flashcard-back">
            <Card className="w-full h-full border-2 border-indigo-500 bg-white dark:bg-slate-900 shadow-xl overflow-y-auto relative">
              {/* Delete button on the back */}
              <div className="absolute top-4 right-4 z-30 flex gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors rounded-full"
                  onClick={handleExpand}
                  title="View reference image"
                >
                  <Maximize2 className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-slate-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors rounded-full"
                  onClick={handleEdit}
                >
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors rounded-full"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </Button>
              </div>

              <CardContent className="h-full flex flex-col p-8 items-center justify-center text-center space-y-6">
                <div className="space-y-2">
                  <div className="text-sm font-semibold uppercase tracking-wider text-indigo-500">
                    Transcription
                  </div>
                  <div className="text-6xl font-bold italic font-serif">
                    {card.correct_char}
                  </div>
                </div>

                {card.confused_with && card.confused_with.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-sm font-medium text-slate-400">
                      Commonly confused with:
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      {card.confused_with.map((char) => (
                        <Badge
                          key={char}
                          variant="destructive"
                          className="text-lg py-1 px-3"
                        >
                          {char}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                {card.notes && (
                  <div className="max-w-md p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-sm text-slate-600 dark:text-slate-300 italic">
                    &ldquo;{card.notes}&rdquo;
                  </div>
                )}

                {getConfusionGroupForChar(card.correct_char) && (
                  <div className="pt-2">
                    <Link href={`/compare?cardId=${card.id}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="rounded-xl border-indigo-200 dark:border-indigo-900/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20"
                      >
                        <ArrowLeftRight className="w-4 h-4 mr-2" />
                        Compare with Similar
                      </Button>
                    </Link>
                  </div>
                )}

                <div className="pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-slate-400 transition-colors hover:text-indigo-500"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Tap to see image again
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Lightbox Overlay (using Portal) */}
      {showLightbox &&
        card.image_url &&
        mounted &&
        createPortal(
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/90 backdrop-blur-sm animate-in fade-in duration-200 cursor-zoom-out"
            onClick={() => setShowLightbox(false)}
          >
            {/* Close hint */}
            <div className="absolute top-6 right-6 flex items-center gap-2 text-white/60 text-sm z-[10000]">
              <span>Click anywhere or press</span>
              <kbd className="px-2 py-0.5 rounded bg-white/10 border border-white/20 text-xs font-mono text-white">
                Esc
              </kbd>
              <span>to close</span>
            </div>

            {/* Card label */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/80 text-lg font-bold italic font-serif z-[10000]">
              {card.correct_char}
            </div>

            {/* Full-size image container */}
            <div
              className="relative w-[95vw] h-[90vh] animate-in zoom-in-95 duration-300"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={card.image_url}
                alt={card.correct_char || "Flashcard image"}
                fill
                className="object-contain"
                priority
                unoptimized={card.image_url.includes("supabase.co")}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
