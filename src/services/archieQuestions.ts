// Archie's sign-up questions from the shared archie_questions table (see
// models/archieQuestions.ts).
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ARCHIE_QUESTIONS, mergeQuestions, type ArchieQuestions } from '../models/archieQuestions';

/** How long Archie waits for the table before asking in the built-in words. */
const WAIT_MS = 1000;

/** Never throws: the built-in words when the table can't be read. */
export async function fetchArchieQuestions(): Promise<ArchieQuestions> {
  if (!supabase) return ARCHIE_QUESTIONS;
  try {
    const { data, error } = await supabase.from('archie_questions').select('id, question');
    return error || !data ? ARCHIE_QUESTIONS : mergeQuestions(data);
  } catch {
    return ARCHIE_QUESTIONS;
  }
}

/** The questions, read each time sign-up opens. `ready` once they are in, or after a second. */
export function useArchieQuestions(): { questions: ArchieQuestions; ready: boolean } {
  const [questions, setQuestions] = useState(ARCHIE_QUESTIONS);
  const [ready, setReady] = useState(supabase === null);
  useEffect(() => {
    let gone = false;
    const timer = window.setTimeout(() => setReady(true), WAIT_MS);
    void fetchArchieQuestions().then((q) => {
      if (gone) return;
      window.clearTimeout(timer);
      setQuestions(q);
      setReady(true);
    });
    return () => {
      gone = true;
      window.clearTimeout(timer);
    };
  }, []);
  return { questions, ready };
}
