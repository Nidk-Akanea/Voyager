// Changes the questions asked on the wishes of a trip, on the server (proto/voyager/trips/v1/wish_questions.proto). They
// are read with the board (wishesApi.ts), again after each change.
import type { WishAnswer, WishQuestion } from '@voyager/grpc-client';

import { useWishChange } from './wishesApi';

/** What a member does with the questions of a wish. */
export type QuestionChange = { readonly wishId: string; readonly questionId: string } & (
  | { readonly kind: 'ask' | 'correct'; readonly text: string }
  | { readonly kind: 'answer' | 'correct-answer'; readonly answerId: string; readonly text: string }
  | { readonly kind: 'delete-answer'; readonly answerId: string }
  | { readonly kind: 'close'; readonly conclusion: string }
  | { readonly kind: 'delete' | 'reopen' }
);

type WithoutWish<T> = T extends unknown ? Omit<T, 'wishId'> : never;

/** What the drafts of a question send: everything but the wish, which the dialog knows. */
export type QuestionDraftChange = WithoutWish<QuestionChange>;

/** What a member is writing about a question already asked. */
export type TextDraft = { readonly question: WishQuestion } & (
  { readonly kind: 'answer' | 'correct' | 'close' } | { readonly kind: 'correct-answer'; readonly answer: WishAnswer }
);

/** What a member is about to delete: their question or their answer. */
export type DeletionDraft = { readonly question: WishQuestion } & (
  { readonly kind: 'delete' } | { readonly kind: 'delete-answer'; readonly answer: WishAnswer }
);

export type QuestionDraft = TextDraft | DeletionDraft;

/** Whether the member is about to delete something, rather than writing. */
export function isDeletion(draft: QuestionDraft): draft is DeletionDraft {
  return draft.kind === 'delete' || draft.kind === 'delete-answer';
}

/** Asks, answers, corrects, deletes, closes or opens again. */
export function useChangeQuestion(tripId: string) {
  return useWishChange(tripId, ({ wishQuestions }, change: QuestionChange): Promise<unknown> => {
    const { wishId, questionId } = change;
    switch (change.kind) {
      case 'ask':
        return wishQuestions.askWishQuestion({ wishId, questionId, text: change.text });
      case 'correct':
        return wishQuestions.correctWishQuestion({ wishId, questionId, text: change.text });
      case 'delete':
        return wishQuestions.deleteWishQuestion({ wishId, questionId });
      case 'answer':
        return wishQuestions.answerWishQuestion({ wishId, questionId, answerId: change.answerId, text: change.text });
      case 'correct-answer':
        return wishQuestions.correctWishAnswer({ wishId, questionId, answerId: change.answerId, text: change.text });
      case 'delete-answer':
        return wishQuestions.deleteWishAnswer({ wishId, questionId, answerId: change.answerId });
      case 'close':
        return wishQuestions.closeWishQuestion({ wishId, questionId, conclusion: change.conclusion });
      case 'reopen':
        return wishQuestions.reopenWishQuestion({ wishId, questionId });
    }
  });
}
