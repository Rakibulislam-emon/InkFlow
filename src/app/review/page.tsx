"use client";

import React, {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";
import type { Card as CardType } from "@/types";
import {
  Check,
  X,
  Home,
  RefreshCw,
  Trophy,
  Loader2,
  Keyboard,
  Flame,
  Zap,
  Library,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { Flashcard } from "@/components/flashcard/Flashcard";
import { useFlashcards } from "@/hooks/useFlashcards";
import { usePersonBoxes } from "@/hooks/usePersonBoxes";
import { useSettings } from "@/hooks/useSettings";
import { isCardDue } from "@/lib/LeitnerSystem";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

const BOX_COLORS = [
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-sky-500",
  "bg-fuchsia-500",
  "bg-teal-500",
  "bg-orange-500",
];

function getBoxColor(index: number) {
  return BOX_COLORS[index % BOX_COLORS.length];
}

type ReviewMode = "due" | "all" | "new";

export default function ReviewPage() {
  const { getCards, loading: fetchingCards } = useFlashcards();
  const { boxes } = useSettings();
  const {
    personBoxes,
    isCardDueForPerson,
    getPersonCardState,
    submitPersonReview,
    loading: boxesLoading,
  } = usePersonBoxes();
  const searchParams = useSearchParams();
  const mode = searchParams.get("mode");
  const cardId = searchParams.get("cardId");

  // Flow state: person selection → review mode → session → completed
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [reviewMode, setReviewMode] = useState<ReviewMode | null>(null);
  const [hasStarted, setHasStarted] = useState(false);

  const [allCards, setAllCards] = useState<CardType[]>([]);
  const [queue, setQueue] = useState<CardType[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [stats, setStats] = useState({ correct: 0, incorrect: 0 });
  const [missedCards, setMissedCards] = useState<CardType[]>([]);

  const [isMistakeMode, setIsMistakeMode] = useState(mode === "mistakes");
  const [isFlipped, setIsFlipped] = useState(false);
  const [guess, setGuess] = useState("");
  const [guessResult, setGuessResult] = useState<
    "correct" | "incorrect" | null
  >(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [showStreakPop, setShowStreakPop] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const currentCard = queue[currentIndex] || null;
  const isLastCard = currentIndex === queue.length - 1;
  const totalCards = queue.length;
  const progress = queue.length > 0 ? (currentIndex / queue.length) * 100 : 0;

  // Fetch all cards on mount
  useEffect(() => {
    let cancelled = false;
    getCards().then((data) => {
      if (!cancelled) setAllCards(data);
    });
    return () => {
      cancelled = true;
    };
  }, [getCards]);

  // Build queue when person + mode are selected
  const buildQueue = useCallback(
    (person: string, reviewMd: ReviewMode, cards: CardType[]) => {
      let filtered: CardType[] = [];

      if (reviewMd === "due") {
        filtered = cards.filter((card) => isCardDueForPerson(person, card.id));
      } else if (reviewMd === "new") {
        filtered = cards.filter(
          (card) => getPersonCardState(person, card.id) === null,
        );
      } else {
        // "all" mode
        filtered = [...cards];
      }

      // Shuffle
      const shuffled = [...filtered];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      return shuffled;
    },
    [isCardDueForPerson, getPersonCardState],
  );

  // Start session when mode is selected
  const startSession = useCallback(
    (person: string, reviewMd: ReviewMode) => {
      setSelectedPerson(person);
      setReviewMode(reviewMd);
      setHasStarted(true);
      const q = buildQueue(person, reviewMd, allCards);
      setQueue(q);
      setCurrentIndex(0);
      setSessionCompleted(false);
      setStats({ correct: 0, incorrect: 0 });
      setMissedCards([]);
      setStreak(0);
      setBestStreak(0);
      setIsFlipped(false);
      setGuess("");
      setGuessResult(null);
      setIsMistakeMode(false);
    },
    [allCards, buildQueue],
  );

  // Handle single-card or mistake mode from URL
  useEffect(() => {
    if (allCards.length === 0) return;
    if (cardId) {
      const filtered = allCards.filter((c) => c.id === cardId);
      setQueue(filtered);
      setHasStarted(true);
      setSelectedPerson(personBoxes[0] || "");
      setReviewMode("all");
    }
  }, [allCards, cardId, personBoxes]);

  // Auto-focus input (including on first card)
  useEffect(() => {
    if (!isTransitioning && hasStarted) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [currentIndex, isTransitioning, hasStarted]);

  // Card counts for person selector
  const cardCounts = useMemo(() => {
    const counts: Record<string, { due: number; new: number; all: number }> =
      {};
    for (const person of personBoxes) {
      let due = 0;
      let newCards = 0;
      for (const card of allCards) {
        if (isCardDueForPerson(person, card.id)) due++;
        if (getPersonCardState(person, card.id) === null) newCards++;
      }
      counts[person] = { due, new: newCards, all: allCards.length };
    }
    return counts;
  }, [personBoxes, allCards, isCardDueForPerson, getPersonCardState]);

  const checkGuess = useCallback(() => {
    if (!currentCard || !guess.trim()) return;
    const isCorrect =
      guess.trim().toLowerCase() ===
      currentCard.correct_char.trim().toLowerCase();
    setGuessResult(isCorrect ? "correct" : "incorrect");
    setIsFlipped(true);

    if (isCorrect) {
      const newStreak = streak + 1;
      setStreak(newStreak);
      if (newStreak > bestStreak) {
        setBestStreak(newStreak);
      }
      if (newStreak >= 3 && newStreak % 3 === 0) {
        setShowStreakPop(true);
        setTimeout(() => setShowStreakPop(false), 1500);
      }
    } else {
      setStreak(0);
    }
  }, [currentCard, guess, streak, bestStreak]);

  const handleResponse = useCallback(
    async (isCorrect: boolean) => {
      if (isTransitioning || !currentCard || !selectedPerson) return;
      setIsTransitioning(true);
      setIsFlipped(false);
      setGuess("");
      setGuessResult(null);

      // Submit per-person review
      await submitPersonReview(
        selectedPerson,
        currentCard.id,
        isCorrect,
        boxes,
      );

      // Update local session stats
      setStats((prev) => ({
        correct: prev.correct + (isCorrect ? 1 : 0),
        incorrect: prev.incorrect + (isCorrect ? 0 : 1),
      }));

      if (!isCorrect) {
        setMissedCards((prev) => {
          if (prev.find((c) => c.id === currentCard.id)) return prev;
          return [...prev, currentCard];
        });
      }

      setTimeout(() => {
        if (isLastCard) {
          setSessionCompleted(true);
        } else {
          setCurrentIndex((prev) => prev + 1);
        }
        setIsTransitioning(false);
      }, 300);
    },
    [
      submitPersonReview,
      currentCard,
      selectedPerson,
      isLastCard,
      isTransitioning,
      boxes,
    ],
  );

  // Auto-advance after correct answer (1s delay)
  useEffect(() => {
    if (guessResult === "correct" && isFlipped && !isTransitioning) {
      const timer = setTimeout(() => {
        handleResponse(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [guessResult, isFlipped, isTransitioning, handleResponse]);

  // Keyboard handler
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      if (sessionCompleted) return;

      // Not flipped yet and has a guess → check it
      if (!isFlipped && guess.trim()) {
        e.preventDefault();
        checkGuess();
        return;
      }

      // Flipped with incorrect result → Enter to advance
      if (isFlipped && guessResult === "incorrect") {
        e.preventDefault();
        handleResponse(false);
        return;
      }
      // Correct answers auto-advance via the useEffect timer
    },
    [
      isFlipped,
      guess,
      guessResult,
      checkGuess,
      handleResponse,
      sessionCompleted,
    ],
  );

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);

  // Fallback auto-start for non-person-box users
  useEffect(() => {
    if (
      personBoxes.length === 0 &&
      !hasStarted &&
      !cardId &&
      allCards.length > 0
    ) {
      const dueCards = allCards.filter((c) => isCardDue(c.next_review));
      if (dueCards.length > 0) {
        const shuffled = [...dueCards];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        setQueue(shuffled);
        setHasStarted(true);
      }
    }
  }, [personBoxes.length, hasStarted, cardId, allCards]);

  const startMistakeReview = () => {
    setIsMistakeMode(true);
    setQueue([...missedCards]);
    setCurrentIndex(0);
    setSessionCompleted(false);
    setStats({ correct: 0, incorrect: 0 });
    setMissedCards([]);
    setStreak(0);
  };

  // ─── RENDER STATES ────────────────────────────────────────

  // Loading
  if ((fetchingCards || boxesLoading) && allCards.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
        <p className="mt-4 text-slate-500 font-medium">
          Preparing your session...
        </p>
      </div>
    );
  }

  // ─── STEP 1: Person Selector ──────────────────────────────
  if (personBoxes.length > 0 && !hasStarted && !cardId && allCards.length > 0) {
    return (
      <div className="max-w-md mx-auto py-12 space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Who&apos;s reviewing?</h1>
          <p className="text-slate-500 text-sm">
            Select your name to start a review session. Everyone can review all
            cards — progress is tracked independently.
          </p>
        </div>

        <div className="grid gap-3">
          {personBoxes.map((name, index) => {
            const counts = cardCounts[name] || { due: 0, new: 0, all: 0 };
            return (
              <button
                key={name}
                onClick={() => setSelectedPerson(name)}
                className={cn(
                  "flex items-center gap-4 p-4 rounded-2xl border-2 bg-white dark:bg-slate-900 transition-all duration-200 group",
                  selectedPerson === name
                    ? "border-indigo-500 shadow-lg shadow-indigo-500/10 ring-2 ring-indigo-200 dark:ring-indigo-800"
                    : "border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:shadow-lg hover:shadow-indigo-500/10",
                )}
              >
                <div
                  className={cn(
                    "w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg",
                    getBoxColor(index),
                  )}
                >
                  {name.charAt(0).toUpperCase()}
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold text-lg group-hover:text-indigo-600 transition-colors">
                    {name}
                  </div>
                  <div className="text-sm text-slate-500 flex gap-2">
                    <span>{counts.due} due</span>
                    <span className="text-slate-300">·</span>
                    <span>{counts.new} new</span>
                    <span className="text-slate-300">·</span>
                    <span>{counts.all} total</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Review mode selector (shows after person selected) */}
        {selectedPerson && (
          <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <h2 className="text-center text-sm font-semibold text-slate-500 uppercase tracking-wider">
              Choose review mode
            </h2>
            <div className="grid gap-3">
              <button
                onClick={() => startSession(selectedPerson, "due")}
                className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-lg transition-all duration-200 group"
              >
                <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-900/30 flex items-center justify-center">
                  <RefreshCw className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold group-hover:text-indigo-600 transition-colors">
                    Due Cards
                  </div>
                  <div className="text-sm text-slate-500">
                    {cardCounts[selectedPerson]?.due || 0} cards ready for
                    review
                  </div>
                </div>
              </button>

              <button
                onClick={() => startSession(selectedPerson, "all")}
                className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-lg transition-all duration-200 group"
              >
                <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                  <Library className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold group-hover:text-indigo-600 transition-colors">
                    All Cards
                  </div>
                  <div className="text-sm text-slate-500">
                    Review all {allCards.length} cards
                  </div>
                </div>
              </button>

              <button
                onClick={() => startSession(selectedPerson, "new")}
                className="flex items-center gap-4 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-500 hover:shadow-lg transition-all duration-200 group"
              >
                <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                  <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="text-left flex-1">
                  <div className="font-bold group-hover:text-indigo-600 transition-colors">
                    New Cards Only
                  </div>
                  <div className="text-sm text-slate-500">
                    {cardCounts[selectedPerson]?.new || 0} cards you
                    haven&apos;t reviewed yet
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // No person boxes → fallback: show "all caught up" if no due cards
  if (
    personBoxes.length === 0 &&
    !hasStarted &&
    !cardId &&
    allCards.length > 0
  ) {
    const dueCards = allCards.filter((c) => isCardDue(c.next_review));
    if (dueCards.length === 0) {
      return (
        <div className="max-w-md mx-auto py-20 text-center space-y-6">
          <div className="w-20 h-20 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto">
            <Check className="w-10 h-10 text-green-500" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-bold">All caught up!</h1>
            <p className="text-slate-500">
              You have no cards due for review today. Great job!
            </p>
          </div>
          <div className="pt-4 flex flex-col gap-3">
            <Link href="/cards">
              <Button className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-12">
                Browse All Cards
              </Button>
            </Link>
            <Link href="/">
              <Button variant="ghost" className="w-full">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        </div>
      );
    }
  }

  // ─── No cards at all ───────────────────────────────────────
  if (
    allCards.length > 0 &&
    totalCards === 0 &&
    !sessionCompleted &&
    !isMistakeMode &&
    !cardId &&
    hasStarted
  ) {
    return (
      <div className="max-w-md mx-auto py-20 text-center space-y-6">
        <div className="w-20 h-20 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto">
          <Check className="w-10 h-10 text-green-500" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">
            {reviewMode === "new"
              ? "No new cards!"
              : reviewMode === "due"
                ? "All caught up!"
                : "No cards found"}
          </h1>
          <p className="text-slate-500">
            {reviewMode === "new"
              ? `${selectedPerson}, you've reviewed every card at least once. Amazing!`
              : reviewMode === "due"
                ? `${selectedPerson}, you have no cards due for review right now. Great job!`
                : "Add some cards to start reviewing."}
          </p>
        </div>
        <div className="pt-4 flex flex-col gap-3">
          {selectedPerson && (
            <Button
              onClick={() => startSession(selectedPerson, "all")}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-12"
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Review All Cards Instead
            </Button>
          )}
          <Button
            variant="outline"
            className="w-full rounded-xl h-12"
            onClick={() => {
              setHasStarted(false);
              setSelectedPerson(null);
              setReviewMode(null);
            }}
          >
            ← Choose Again
          </Button>
          <Link href="/">
            <Button variant="ghost" className="w-full">
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  // ─── Session Complete ──────────────────────────────────────
  if (sessionCompleted) {
    const accuracy =
      stats.correct + stats.incorrect > 0
        ? Math.round((stats.correct / (stats.correct + stats.incorrect)) * 100)
        : 0;

    return (
      <div className="max-w-2xl mx-auto py-12 animate-in fade-in zoom-in-95 duration-500">
        <Card className="border-none shadow-2xl bg-linear-to-b from-indigo-50/50 to-white dark:from-indigo-950/20 dark:to-slate-900 overflow-hidden">
          <CardHeader className="text-center pb-2">
            <div className="w-20 h-20 bg-yellow-100 dark:bg-yellow-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-10 h-10 text-yellow-500" />
            </div>
            <CardTitle className="text-3xl font-bold">
              {isMistakeMode ? "Mistakes Reviewed!" : "Session Complete!"}
            </CardTitle>
            <p className="text-slate-500">
              {selectedPerson && (
                <span className="font-semibold text-indigo-600">
                  {selectedPerson}
                </span>
              )}
              {selectedPerson ? ", y" : "Y"}our practice is paying off!
              Here&apos;s how you did:
            </p>
          </CardHeader>
          <CardContent className="space-y-8 p-8">
            <div className="grid grid-cols-3 gap-4">
              <div className="p-5 rounded-2xl bg-green-50 dark:bg-green-900/10 border border-green-100 dark:border-green-900/20 text-center">
                <div className="text-3xl font-bold text-green-600">
                  {stats.correct}
                </div>
                <div className="text-xs font-semibold text-green-600/70 uppercase tracking-wider mt-1">
                  Correct
                </div>
              </div>
              <div className="p-5 rounded-2xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20 text-center">
                <div className="text-3xl font-bold text-red-600">
                  {stats.incorrect}
                </div>
                <div className="text-xs font-semibold text-red-600/70 uppercase tracking-wider mt-1">
                  Mistakes
                </div>
              </div>
              <div className="p-5 rounded-2xl bg-amber-50 dark:bg-amber-900/10 border border-amber-100 dark:border-amber-900/20 text-center">
                <div className="text-3xl font-bold text-amber-600 flex items-center justify-center gap-1">
                  <Flame className="w-5 h-5" />
                  {bestStreak}
                </div>
                <div className="text-xs font-semibold text-amber-600/70 uppercase tracking-wider mt-1">
                  Best Streak
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <h3 className="font-semibold px-1">Accuracy</h3>
                <span className="text-sm font-bold text-indigo-500">
                  {accuracy}%
                </span>
              </div>
              <Progress value={accuracy} className="h-3" />
            </div>

            <div className="flex flex-col gap-3 pt-4">
              {!isMistakeMode && missedCards.length > 0 && (
                <Button
                  onClick={startMistakeReview}
                  className="w-full bg-amber-500 hover:bg-amber-600 text-white rounded-xl h-12 shadow-md"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Review Mistakes ({missedCards.length})
                </Button>
              )}

              {selectedPerson && (
                <>
                  <Button
                    onClick={() => startSession(selectedPerson, "all")}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-12"
                  >
                    <RotateCcw className="w-4 h-4 mr-2" />
                    Review All Cards Again
                  </Button>
                  <Button
                    onClick={() => startSession(selectedPerson, "due")}
                    variant="outline"
                    className="w-full rounded-xl h-12"
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    Review Remaining Due Cards
                  </Button>
                </>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  variant="outline"
                  className="flex-1 h-12 rounded-xl"
                  onClick={() => {
                    setHasStarted(false);
                    setSelectedPerson(null);
                    setReviewMode(null);
                    setSessionCompleted(false);
                  }}
                >
                  ← Choose Person / Mode
                </Button>
                <Link href="/" className="flex-1">
                  <Button variant="outline" className="w-full h-12 rounded-xl">
                    <Home className="w-4 h-4 mr-2" />
                    Dashboard
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // ─── Active Review Session ─────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Active person indicator */}
      {selectedPerson && (
        <div className="flex items-center justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 text-sm font-semibold text-indigo-600 dark:text-indigo-400">
            <span
              className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white",
                getBoxColor(personBoxes.indexOf(selectedPerson)),
              )}
            >
              {selectedPerson.charAt(0).toUpperCase()}
            </span>
            {selectedPerson}&apos;s review
            {reviewMode && (
              <span className="text-xs opacity-75">
                (
                {reviewMode === "due"
                  ? "due"
                  : reviewMode === "new"
                    ? "new"
                    : "all"}
                )
              </span>
            )}
          </div>
        </div>
      )}

      {/* Session Progress Header */}
      <div className="space-y-3">
        {isMistakeMode && (
          <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/30 px-4 py-2 rounded-xl text-center">
            <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
              ⚡ MISTAKE REVIEW MODE
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-sm font-medium text-slate-500 px-1">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-indigo-600 mr-1">{currentIndex + 1}</span>
              <span>of {totalCards} cards</span>
            </div>
            {streak > 0 && (
              <div
                className={cn(
                  "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold transition-all duration-300",
                  streak >= 5
                    ? "bg-orange-100 dark:bg-orange-900/20 text-orange-600"
                    : streak >= 3
                      ? "bg-amber-100 dark:bg-amber-900/20 text-amber-600"
                      : "bg-green-100 dark:bg-green-900/20 text-green-600",
                )}
              >
                <Flame
                  className={cn("w-3.5 h-3.5", streak >= 5 && "animate-pulse")}
                />
                {streak} streak
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-green-500 font-bold">{stats.correct}</span>
              <span className="text-slate-300">·</span>
              <span className="text-red-500 font-bold">{stats.incorrect}</span>
            </div>
            <div className="text-indigo-600 font-bold">
              {Math.round(progress)}%
            </div>
          </div>
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Streak celebration popup */}
      {showStreakPop && (
        <div className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
          <div className="animate-in zoom-in-50 fade-in duration-300 bg-gradient-to-r from-orange-500 to-amber-500 text-white px-8 py-4 rounded-2xl shadow-2xl flex items-center gap-3 text-xl font-black">
            <Zap className="w-7 h-7" />
            {streak} Streak! 🔥
          </div>
        </div>
      )}

      {/* The Flashcard */}
      {currentCard && (
        <div
          className={cn(
            "transition-all duration-300",
            isTransitioning ? "opacity-0 scale-95" : "opacity-100 scale-100",
          )}
        >
          <Flashcard
            card={currentCard}
            isFlipped={isFlipped}
            onFlip={() => setIsFlipped(!isFlipped)}
            className="h-112.5"
          />
        </div>
      )}

      {/* Type Your Guess Section */}
      {!isFlipped && (
        <div className="space-y-3 animate-in fade-in duration-300">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-400 px-1">
            <Keyboard className="w-4 h-4" />
            Type what you see
          </label>
          <div className="flex gap-3">
            <input
              ref={inputRef}
              type="text"
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type the word here..."
              className="flex-1 h-14 px-5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-lg font-medium focus:outline-none focus:border-indigo-500 dark:focus:border-indigo-500 transition-colors placeholder:text-slate-400"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <div className="flex items-center justify-between px-1">
            <p className="text-xs text-slate-400">
              Press{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] border border-slate-200 dark:border-slate-700">
                Enter
              </kbd>{" "}
              to check your answer
            </p>
            <button
              onClick={() => setIsFlipped(true)}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
            >
              skip &amp; reveal →
            </button>
          </div>
        </div>
      )}

      {/* Guess Result Feedback */}
      {isFlipped && guessResult && (
        <div
          className={cn(
            "p-4 rounded-2xl border-2 animate-in fade-in slide-in-from-top-2 duration-300",
            guessResult === "correct"
              ? "bg-emerald-50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800"
              : "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800",
          )}
        >
          <div className="flex items-center gap-3">
            {guessResult === "correct" ? (
              <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center shrink-0">
                <Check className="w-5 h-5 text-emerald-600" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center shrink-0">
                <X className="w-5 h-5 text-red-600" />
              </div>
            )}
            <div className="flex-1">
              <p
                className={cn(
                  "font-bold",
                  guessResult === "correct"
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-red-700 dark:text-red-400",
                )}
              >
                {guessResult === "correct" ? "Correct! 🎉" : "Not quite!"}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {guessResult === "correct" ? (
                  <>
                    You typed{" "}
                    <span className="font-semibold">&ldquo;{guess}&rdquo;</span>{" "}
                    — perfect match!
                  </>
                ) : (
                  <>
                    You typed{" "}
                    <span className="font-semibold">&ldquo;{guess}&rdquo;</span>
                    {" · "}
                    Correct answer:{" "}
                    <span className="font-bold text-slate-900 dark:text-white">
                      &ldquo;{currentCard?.correct_char}&rdquo;
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Action Controls */}
      <div className="space-y-4">
        {isFlipped && guessResult === "incorrect" && (
          <div className="text-center animate-in fade-in duration-300">
            <p className="text-sm text-slate-400">
              Press{" "}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 font-mono text-[10px] border border-slate-200 dark:border-slate-700">
                Enter
              </kbd>{" "}
              to continue to next card
            </p>
          </div>
        )}

        {isFlipped && guessResult === "correct" && (
          <div className="text-center animate-in fade-in duration-300">
            <p className="text-sm text-emerald-500 font-medium">
              Moving to next card...
            </p>
          </div>
        )}

        <div className="flex justify-center">
          <Link href="/">
            <Button
              variant="ghost"
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              End session early
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
