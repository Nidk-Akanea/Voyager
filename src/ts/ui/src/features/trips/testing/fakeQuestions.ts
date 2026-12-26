// The questions of the wishes of the fake group server: asked, answered, closed and refused as the real one does
// (wish_questions.proto), for the few rules the screens show.
import { create } from '@bufbuild/protobuf';
import { timestampFromDate } from '@bufbuild/protobuf/wkt';

import { Code, WishAnswerSchema, WishQuestionSchema, WishStatus, type WishQuestion } from '@voyager/grpc-client';

import { refusal } from './refusal';

/** The account of the user, whom the server names like the other members. */
const USER_NAME = 'Traveler A';
/** An author who left the group: the server no longer gives their name. */
export const FORMER_MEMBER = 'former-member';

/** The name the server gives of an author. */
export function nameOf(author: string): string {
  return author === FORMER_MEMBER ? '' : author || USER_NAME;
}

export interface StoredAnswer {
  readonly id: string;
  /** Empty for the user. */
  readonly author: string;
  text: string;
  isEdited: boolean;
}

export interface StoredQuestion {
  readonly id: string;
  /** Empty for the user. */
  readonly author: string;
  text: string;
  isEdited: boolean;
  isOpen: boolean;
  conclusion: string;
  answers: StoredAnswer[];
}

/** An open question of the user, unless the test says otherwise. */
export function question(id: string, text: string, values: Partial<StoredQuestion> = {}): StoredQuestion {
  return { id, author: '', text, isEdited: false, isOpen: true, conclusion: '', answers: [], ...values };
}

export function answerOf(id: string, text: string, author = ''): StoredAnswer {
  return { id, author, text, isEdited: false };
}

// Every text is written at the same time: the order is the one of the list.
const WRITTEN_AT = timestampFromDate(new Date('2026-12-21T12:00:00Z'));

export function questionMessage({ id, author, answers, ...values }: StoredQuestion): WishQuestion {
  return create(WishQuestionSchema, {
    ...values,
    questionId: id,
    askedByMe: author === '',
    authorName: nameOf(author),
    askedAt: WRITTEN_AT,
    answers: answers.map((stored) =>
      create(WishAnswerSchema, {
        answerId: stored.id,
        text: stored.text,
        isEdited: stored.isEdited,
        writtenByMe: stored.author === '',
        authorName: nameOf(stored.author),
        writtenAt: WRITTEN_AT,
      }),
    ),
  });
}

/** A wish, as far as its questions are concerned. */
interface QuestionedWish {
  readonly status: WishStatus;
  questions: StoredQuestion[];
}

interface QuestionRequest {
  readonly wishId: string;
  readonly questionId: string;
}

interface AnswerRequest extends QuestionRequest {
  readonly answerId: string;
}

/**
 * The calls of the service of the questions.
 * @param findWish Gives a wish, or refuses one that does not exist.
 * @param answer Wraps each call, to give the failure a test asked for.
 */
export function fakeQuestions(
  findWish: (id: string) => QuestionedWish,
  answer: <A, T>(handle: (request: A) => T) => (request: A) => Promise<T>,
) {
  const findWorkedOn = (id: string) => {
    const wish = findWish(id);
    if (wish.status !== WishStatus.TO_WORK_ON) {
      throw refusal(Code.FailedPrecondition, 'NOT_BEING_WORKED_ON');
    }
    return wish;
  };
  const find = ({ wishId, questionId }: QuestionRequest) => {
    const found = findWorkedOn(wishId).questions.find(({ id }) => id === questionId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'QUESTION_NOT_FOUND');
    }
    return found;
  };
  const findOpen = (request: QuestionRequest) => {
    const found = find(request);
    if (!found.isOpen) {
      throw refusal(Code.FailedPrecondition, 'QUESTION_CLOSED');
    }
    return found;
  };
  const findAnswer = (request: AnswerRequest) => {
    const found = findOpen(request).answers.find(({ id }) => id === request.answerId);
    if (found === undefined) {
      throw refusal(Code.NotFound, 'ANSWER_NOT_FOUND');
    }
    return found;
  };
  const required = (text: string, reason: string) => {
    const cleaned = text.trim();
    if (cleaned === '') {
      throw refusal(Code.InvalidArgument, reason);
    }
    return cleaned;
  };

  return {
    askWishQuestion: answer((request: QuestionRequest & { text: string }) => {
      const wish = findWorkedOn(request.wishId);
      const text = required(request.text, 'QUESTION_REQUIRED');
      if (!wish.questions.some(({ id }) => id === request.questionId)) {
        wish.questions.push(question(request.questionId, text));
      }
      return {};
    }),
    correctWishQuestion: answer((request: QuestionRequest & { text: string }) => {
      const found = findOpen(request);
      found.text = required(request.text, 'QUESTION_REQUIRED');
      found.isEdited = true;
      return {};
    }),
    deleteWishQuestion: answer((request: QuestionRequest) => {
      const found = findOpen(request);
      if (found.answers.length > 0) {
        throw refusal(Code.FailedPrecondition, 'QUESTION_ANSWERED');
      }
      const wish = findWish(request.wishId);
      wish.questions = wish.questions.filter((other) => other !== found);
      return {};
    }),
    answerWishQuestion: answer((request: AnswerRequest & { text: string }) => {
      const found = findOpen(request);
      const text = required(request.text, 'ANSWER_REQUIRED');
      if (!found.answers.some(({ id }) => id === request.answerId)) {
        found.answers.push(answerOf(request.answerId, text));
      }
      return {};
    }),
    correctWishAnswer: answer((request: AnswerRequest & { text: string }) => {
      const found = findAnswer(request);
      found.text = required(request.text, 'ANSWER_REQUIRED');
      found.isEdited = true;
      return {};
    }),
    deleteWishAnswer: answer((request: AnswerRequest) => {
      const found = findAnswer(request);
      const asked = findOpen(request);
      asked.answers = asked.answers.filter((other) => other !== found);
      return {};
    }),
    closeWishQuestion: answer((request: QuestionRequest & { conclusion: string }) => {
      const found = findOpen(request);
      found.conclusion = required(request.conclusion, 'CONCLUSION_REQUIRED');
      found.isOpen = false;
      return {};
    }),
    reopenWishQuestion: answer((request: QuestionRequest) => {
      find(request).isOpen = true;
      return {};
    }),
  };
}
