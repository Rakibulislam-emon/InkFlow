"use client";

import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { calculateLeitnerTransition } from "@/lib/LeitnerSystem";
import { BoxConfig } from "@/hooks/useSettings";

// Per-person review state for a single card
export interface PersonCardState {
  box: number;
  next_review: string;
  correct_count: number;
  incorrect_count: number;
}

// The full structure stored in comparison_workbench JSONB
interface PersonBoxesData {
  person_boxes: string[];
  person_review_state: Record<string, Record<string, PersonCardState>>;
}

const EMPTY_DATA: PersonBoxesData = {
  person_boxes: [],
  person_review_state: {},
};

export function usePersonBoxes() {
  const [data, setData] = useState<PersonBoxesData>(EMPTY_DATA);
  const [activeBox, setActiveBox] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const personBoxes = data.person_boxes;

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return EMPTY_DATA;

      const { data: row, error: sbError } = await supabase
        .from("user_preferences")
        .select("comparison_workbench")
        .eq("user_id", user.id)
        .maybeSingle();

      if (sbError) throw sbError;

      if (row?.comparison_workbench) {
        const parsed = row.comparison_workbench as unknown as PersonBoxesData;
        const result: PersonBoxesData = {
          person_boxes: parsed.person_boxes || [],
          person_review_state: parsed.person_review_state || {},
        };
        setData(result);
        return result;
      }

      setData(EMPTY_DATA);
      return EMPTY_DATA;
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred",
      );
      return EMPTY_DATA;
    } finally {
      setLoading(false);
    }
  }, []);

  const saveData = useCallback(async (newData: PersonBoxesData) => {
    setError(null);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("User not authenticated");

      const { error: sbError } = await supabase.from("user_preferences").upsert(
        {
          user_id: user.id,
          comparison_workbench: newData as unknown as Record<string, unknown>,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

      if (sbError) throw sbError;
      setData(newData);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "An unknown error occurred",
      );
    }
  }, []);

  // Person box CRUD
  const addPersonBox = useCallback(
    async (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || data.person_boxes.includes(trimmed)) return;
      const newData = {
        ...data,
        person_boxes: [...data.person_boxes, trimmed],
        person_review_state: {
          ...data.person_review_state,
          [trimmed]: data.person_review_state[trimmed] || {},
        },
      };
      await saveData(newData);
    },
    [data, saveData],
  );

  const removePersonBox = useCallback(
    async (name: string) => {
      const newBoxes = data.person_boxes.filter((b) => b !== name);
      const newState = { ...data.person_review_state };
      delete newState[name];
      await saveData({
        ...data,
        person_boxes: newBoxes,
        person_review_state: newState,
      });
      if (activeBox === name) setActiveBox(null);
    },
    [data, activeBox, saveData],
  );

  // Per-person review state helpers
  const getPersonCardState = useCallback(
    (personName: string, cardId: string): PersonCardState | null => {
      return data.person_review_state[personName]?.[cardId] || null;
    },
    [data],
  );

  const isCardDueForPerson = useCallback(
    (personName: string, cardId: string): boolean => {
      const state = data.person_review_state[personName]?.[cardId];
      if (!state) return false; // Never reviewed = "new", not "due"
      const now = new Date();
      const due = new Date(state.next_review);
      return now >= due;
    },
    [data],
  );

  const submitPersonReview = useCallback(
    async (
      personName: string,
      cardId: string,
      isCorrect: boolean,
      boxes: BoxConfig[],
    ) => {
      const currentState = data.person_review_state[personName]?.[cardId] || {
        box: 1,
        next_review: new Date().toISOString(),
        correct_count: 0,
        incorrect_count: 0,
      };

      const { nextBox, nextReviewDate } = calculateLeitnerTransition(
        currentState.box,
        isCorrect,
        boxes,
      );

      const newCardState: PersonCardState = {
        box: nextBox,
        next_review: nextReviewDate.toISOString(),
        correct_count: currentState.correct_count + (isCorrect ? 1 : 0),
        incorrect_count: currentState.incorrect_count + (isCorrect ? 0 : 1),
      };

      const newData: PersonBoxesData = {
        ...data,
        person_review_state: {
          ...data.person_review_state,
          [personName]: {
            ...(data.person_review_state[personName] || {}),
            [cardId]: newCardState,
          },
        },
      };

      await saveData(newData);
      return newCardState;
    },
    [data, saveData],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    personBoxes,
    activeBox,
    setActiveBox,
    addPersonBox,
    removePersonBox,
    loading,
    error,
    fetchData,
    // Per-person review
    getPersonCardState,
    isCardDueForPerson,
    submitPersonReview,
    personReviewState: data.person_review_state,
  };
}
