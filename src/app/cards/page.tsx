"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Plus, Search, Loader2, Library, X, User, Users } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Flashcard } from "@/components/flashcard/Flashcard";
import { FlashcardEditor } from "@/components/flashcard/FlashcardEditor";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { useFlashcards } from "@/hooks/useFlashcards";
import { usePersonBoxes } from "@/hooks/usePersonBoxes";
import { Pagination } from "@/components/ui/Pagination";
import { Card as CardType } from "@/types";
import { cn } from "@/lib/utils";

const CARDS_PER_PAGE = 12;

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

export default function CardsPage() {
  const { getCards, loading, error } = useFlashcards();
  const {
    personBoxes,
    activeBox,
    setActiveBox,
    addPersonBox,
    removePersonBox,
    loading: boxesLoading,
  } = usePersonBoxes();

  const [cards, setCards] = useState<CardType[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<CardType | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddingPerson, setIsAddingPerson] = useState(false);
  const [newPersonName, setNewPersonName] = useState("");
  const [deletingBox, setDeletingBox] = useState<string | null>(null);

  const fetchCards = async () => {
    const data = await getCards();
    setCards(data);
  };

  useEffect(() => {
    const fetchCards = async () => {
      const data = await getCards();
      setCards(data);
    };
    fetchCards();
  }, [getCards]);

  // Filter by person box (cards tagged with @PersonName)
  const boxFilteredCards = useMemo(() => {
    if (!activeBox) return cards;
    return cards.filter((card) => card.tags?.includes(`@${activeBox}`));
  }, [cards, activeBox]);

  // Then filter by search
  const filteredCards = boxFilteredCards.filter((card) =>
    card.correct_char.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const totalPages = Math.ceil(filteredCards.length / CARDS_PER_PAGE);
  const paginatedCards = useMemo(() => {
    const start = (currentPage - 1) * CARDS_PER_PAGE;
    return filteredCards.slice(start, start + CARDS_PER_PAGE);
  }, [filteredCards, currentPage]);

  const handleAddPerson = async () => {
    if (newPersonName.trim()) {
      await addPersonBox(newPersonName.trim());
      setNewPersonName("");
      setIsAddingPerson(false);
    }
  };

  const handleDeleteBox = async (name: string) => {
    await removePersonBox(name);
    setDeletingBox(null);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 text-center md:text-left">
          <h1 className="text-3xl font-bold tracking-tight">My Cards</h1>
          <p className="text-sm md:text-base text-slate-500">
            Manage your cursive library and track your mastery.
          </p>
        </div>

        <Dialog
          open={isEditorOpen}
          onOpenChange={(open) => {
            setIsEditorOpen(open);
            if (!open) setEditingCard(null);
          }}
        >
          <DialogTrigger asChild>
            <Button className="w-full md:w-auto bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl h-11 md:h-12 px-6">
              <Plus className="w-5 h-5 mr-2" />
              {activeBox ? `Add to ${activeBox}` : "Add New Card"}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl p-0 overflow-hidden bg-white dark:bg-slate-900 border-none shadow-2xl">
            <DialogHeader className="sr-only">
              <DialogTitle>
                {editingCard ? "Edit Card" : "Add Card"}
              </DialogTitle>
            </DialogHeader>
            <FlashcardEditor
              initialData={editingCard || undefined}
              personBox={activeBox || undefined}
              onSuccess={() => {
                setIsEditorOpen(false);
                setEditingCard(null);
                fetchCards();
              }}
              onCancel={() => {
                setIsEditorOpen(false);
                setEditingCard(null);
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {/* Person Box Selector */}
      <div className="flex flex-wrap items-center gap-2">
        {/* All pill */}
        <button
          onClick={() => {
            setActiveBox(null);
            setCurrentPage(1);
          }}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200 border-2",
            activeBox === null
              ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/25"
              : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600",
          )}
        >
          {/* <Users className="w-4 h-4" /> */}
          All
          <span className="text-xs opacity-75">({cards.length})</span>
        </button>

        {/* Person pills */}
        {personBoxes.map((name, index) => {
          const count = cards.filter((c) =>
            c.tags?.includes(`@${name}`),
          ).length;
          return (
            <div key={name} className="relative group">
              <button
                onClick={() => {
                  setActiveBox(activeBox === name ? null : name);
                  setCurrentPage(1);
                }}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200 border-2",
                  activeBox === name
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/25"
                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:text-indigo-600",
                )}
              >
                <span
                  className={cn(
                    "w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white",
                    activeBox === name ? "bg-white/30" : getBoxColor(index),
                  )}
                >
                  {name.charAt(0).toUpperCase()}
                </span>
                {name}
                <span className="text-xs opacity-75">({count})</span>
              </button>

              {/* Delete button on hover */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDeletingBox(name);
                }}
                className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-red-600 shadow-sm"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {/* Add Person button */}
        {isAddingPerson ? (
          <div className="flex items-center gap-2">
            <Input
              autoFocus
              placeholder="Enter name..."
              value={newPersonName}
              onChange={(e) => setNewPersonName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleAddPerson();
                if (e.key === "Escape") {
                  setIsAddingPerson(false);
                  setNewPersonName("");
                }
              }}
              className="w-32 h-9 rounded-full text-sm px-4"
            />
            <Button
              size="sm"
              onClick={handleAddPerson}
              disabled={!newPersonName.trim()}
              className="rounded-full h-9 px-3 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Add
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setIsAddingPerson(false);
                setNewPersonName("");
              }}
              className="rounded-full h-9 px-2"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <button
            onClick={() => setIsAddingPerson(true)}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full text-sm font-medium transition-all duration-200 border-2 border-dashed border-slate-300 dark:border-slate-700 text-slate-400 hover:border-indigo-400 hover:text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950/20"
          >
            <Plus className="w-4 h-4" />
            Add Person
          </button>
        )}
      </div>

      {/* Delete Confirmation */}
      <Dialog
        open={!!deletingBox}
        onOpenChange={(open) => {
          if (!open) setDeletingBox(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-slate-900">
          <DialogHeader>
            <DialogTitle>Remove &ldquo;{deletingBox}&rdquo;?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">
            This will remove the person box. Cards tagged with this person will
            keep their tags but won&apos;t be grouped anymore.
          </p>
          <div className="flex justify-end gap-2 mt-4">
            <Button variant="ghost" onClick={() => setDeletingBox(null)}>
              Cancel
            </Button>
            <Button
              className="bg-red-600 hover:bg-red-700 text-white"
              onClick={() => deletingBox && handleDeleteBox(deletingBox)}
            >
              Remove
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <Input
          placeholder="Search cards..."
          className="pl-10 h-11 md:h-12 rounded-xl bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setCurrentPage(1);
          }}
        />
      </div>

      {loading || boxesLoading ? (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <Loader2 className="w-12 h-12 text-indigo-500 animate-spin" />
          <p className="text-slate-500 font-medium">
            Loading your collection...
          </p>
        </div>
      ) : error ? (
        <div className="p-8 rounded-2xl bg-red-50 dark:bg-red-900/10 border border-red-200 dark:border-red-900/30 text-center">
          <p className="text-red-600 font-medium">
            Error loading cards: {error}
          </p>
          <Button variant="outline" className="mt-4" onClick={fetchCards}>
            Try Again
          </Button>
        </div>
      ) : filteredCards.length > 0 ? (
        <div className="space-y-8">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {activeBox && (
                <span className="font-medium text-indigo-600 dark:text-indigo-400">
                  {activeBox}&apos;s cards:{" "}
                </span>
              )}
              Showing {(currentPage - 1) * CARDS_PER_PAGE + 1}–
              {Math.min(currentPage * CARDS_PER_PAGE, filteredCards.length)} of{" "}
              {filteredCards.length} cards
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedCards.map((card) => (
              <Flashcard
                key={card.id}
                card={card}
                onDelete={fetchCards}
                onEdit={() => {
                  setEditingCard(card);
                  setIsEditorOpen(true);
                }}
              />
            ))}
          </div>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 px-4 text-center space-y-4 rounded-3xl border-2 border-dashed border-slate-200 dark:border-slate-800">
          <div className="p-4 rounded-full bg-slate-100 dark:bg-slate-800">
            {activeBox ? (
              <User className="w-12 h-12 text-slate-400" />
            ) : (
              <Library className="w-12 h-12 text-slate-400" />
            )}
          </div>
          <div className="max-w-md">
            <h3 className="text-lg font-bold">
              {activeBox ? `No cards for ${activeBox}` : "No cards found"}
            </h3>
            <p className="text-slate-500">
              {searchQuery
                ? "We couldn't find any cards matching your search."
                : activeBox
                  ? `${activeBox} hasn't added any cards yet. Click "Add to ${activeBox}" to get started!`
                  : "Your collection is empty. Start by adding your first cursive flashcard!"}
            </p>
          </div>
          {searchQuery ? (
            <Button variant="ghost" onClick={() => setSearchQuery("")}>
              Clear search
            </Button>
          ) : (
            <Button
              onClick={() => setIsEditorOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {activeBox ? `Add Card for ${activeBox}` : "Create First Card"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
