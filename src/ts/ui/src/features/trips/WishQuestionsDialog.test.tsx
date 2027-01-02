// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, WishKind, WishOpinionLevel, WishStatus } from '@voyager/grpc-client';

import { answerOf, FORMER_MEMBER, question, type StoredQuestion } from './testing/fakeQuestions';
import { fakeTripsServer, refusal, type FakeTripsServer } from './testing/fakeTripsServer';
import { opinion, storedWish, type StoredWish } from './testing/fakeWishes';
import { renderTrips } from './testing/renderTrips';
import { said } from './testing/said';
import { showRejectedWishes } from './testing/showRejectedWishes';
import { WishesTab } from './testing/WishesTab';

const TRIP_ID = 't1';

/** A trip with one wish, the kayak, that the group works on. */
function serverWithKayak(values: Partial<StoredWish> = {}): { server: FakeTripsServer; kayak: StoredWish } {
  const server = fakeTripsServer();
  server.trips.push({ id: TRIP_ID, name: 'Été en Bretagne', createdByMe: true, travelerIds: [] });
  const kayak = storedWish('w-kayak', TRIP_ID, 'Kayak', {
    kind: WishKind.ACTIVITY,
    status: WishStatus.TO_WORK_ON,
    ...values,
  });
  server.wishes.push(kayak);
  return { server, kayak };
}

const open = (values: Partial<StoredQuestion> = {}) => question('q-open', 'Est-ce ouvert en août ?', values);

async function card(): Promise<HTMLElement> {
  return screen.findByRole('listitem', { name: 'Kayak' });
}

/** Shows the wishes, and opens the questions of the kayak. */
async function openQuestions(server: FakeTripsServer, item = /^(Poser une question|Questions)/) {
  renderTrips(server, <WishesTab tripId={TRIP_ID} />);
  if (server.wishes[0]?.status === WishStatus.REJECTED) {
    await showRejectedWishes();
  }
  await userEvent.click(within(await card()).getByRole('button', { name: 'Plus' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: said(item) }));
  return within(await screen.findByRole('dialog', { name: said('Questions sur « Kayak »') }));
}

type Dialog = Awaited<ReturnType<typeof openQuestions>>;

function item(dialog: Dialog, name = 'Est-ce ouvert en août ?') {
  return within(dialog.getByRole('listitem', { name }));
}

async function press(where: Pick<Dialog, 'getByRole'>, name: string) {
  await userEvent.click(where.getByRole('button', { name }));
}

/** The names of the buttons of a question. */
function actions(dialog: Dialog, name?: string): (string | null)[] {
  return item(dialog, name)
    .queryAllByRole('button')
    .map((button) => button.textContent);
}

describe('the concerns of a wish', () => {
  it('are counted on its card, with the member and the question or the condition', async () => {
    const { server } = serverWithKayak({
      opinions: [opinion(WishOpinionLevel.YES_BUT, 'Member B', 'Pas le matin'), opinion(WishOpinionLevel.LOVE_IT)],
      questions: [open(), question('q-closed', 'C’est loin ?', { isOpen: false, conclusion: 'Une heure' })],
    });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    const kayak = within(await card());
    const concerns = kayak.getByRole('button', { name: said('2 réserves'), description: said(/Est-ce ouvert/) });
    // With a wish that still has concerns, nothing offers to select it.
    expect(kayak.queryByRole('button', { name: 'Retenir' })).toBeNull();
    await userEvent.hover(concerns);
    const tooltip = within(await screen.findByRole('tooltip'));
    expect(tooltip.getByText(said('Question (Vous) : Est-ce ouvert en août ?'))).toBeTruthy();
    expect(tooltip.getByText(said('Condition (Member B) : Pas le matin'))).toBeTruthy();
    expect(tooltip.queryByText(said(/C’est loin/))).toBeNull();

    // The page of the wish says all about them.
    await userEvent.click(concerns);
    expect(within(screen.getByRole('article')).getByText(said('2 réserves'))).toBeTruthy();
  });

  it('say nothing on a wish without any, and are folded on its page when there are many', async () => {
    const { server } = serverWithKayak({
      questions: ['A', 'B', 'C', 'D'].map((name) => question(name, `Question ${name} ?`)),
    });
    server.wishes.push(storedWish('w-other', TRIP_ID, 'Voile', { status: WishStatus.TO_WORK_ON }));
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    const concerns = within(await card()).getByRole('button', { name: said('4 réserves') });
    const other = within(screen.getByRole('listitem', { name: 'Voile' }));
    expect(other.queryByRole('button', { name: said(/réserve/) })).toBeNull();

    await userEvent.click(concerns);
    const count = within(screen.getByRole('article')).getByText(said('4 réserves'));
    expect(count.closest('details')?.open).toBe(false);
  });
});

describe('WishQuestionsDialog', () => {
  it('asks a question, which becomes a concern, and is ready for the next one', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openQuestions(server, /^Poser une question$/);

    const field = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle question' });
    await userEvent.type(field, 'Est-ce ouvert en août ?{Enter}');

    expect(await dialog.findByRole('listitem', { name: 'Est-ce ouvert en août ?' })).toBeTruthy();
    expect(kayak.questions).toHaveLength(1);
    expect(field.value).toBe('');
    expect(document.activeElement).toBe(field);
    expect(screen.getByRole('button', { name: said('1 réserve'), hidden: true })).toBeTruthy();
    expect(dialog.getByText(said(/Tout le groupe lira/))).toBeTruthy();
  });

  it('shows who wrote each text, when, and whether it was corrected', async () => {
    const { server } = serverWithKayak({
      questions: [open({ author: 'Member B', isEdited: true, answers: [answerOf('a1', 'Oui\nTous les jours')] })],
    });
    const dialog = await openQuestions(server);

    expect(item(dialog).getByText(said(/^Member B, le 21 décembre 2026 à .* \(modifiée\)$/))).toBeTruthy();
    expect(item(dialog).getByText(said(/^Vous, le 21 décembre 2026 à \d\d:\d\d$/))).toBeTruthy();
    expect(item(dialog).getByText(said(/^Oui\s+Tous les jours$/))).toBeTruthy();
  });

  it('answers a question on several lines', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open({ author: 'Member B' })] });
    const dialog = await openQuestions(server);

    await press(item(dialog), 'Répondre');
    const field = item(dialog).getByRole('textbox', { name: /Votre réponse/ });
    expect(document.activeElement).toBe(field);
    await userEvent.type(field, 'Oui{Enter}Tous les jours');
    await press(item(dialog), 'Envoyer la réponse');

    await waitFor(() => {
      expect(item(dialog).queryByRole('textbox')).toBeNull();
    });
    expect(kayak.questions[0]?.answers.map(({ text }) => text)).toEqual(['Oui\nTous les jours']);
  });

  it('closes a question only with what the group keeps of it, which lifts the concern', async () => {
    const { server, kayak } = serverWithKayak({
      questions: [open({ author: 'Member B', answers: [answerOf('a1', 'D’après leur site, oui')] })],
    });
    const dialog = await openQuestions(server);

    await press(item(dialog), 'Clore la question');
    await press(item(dialog), 'Clore la question');
    expect(await item(dialog).findByText(said(/une question ne se clôt pas sans elle/))).toBeTruthy();
    expect(kayak.questions[0]?.isOpen).toBe(true);

    await userEvent.type(item(dialog).getByRole('textbox', { name: /Réponse retenue/ }), 'Oui, tous les jours{Enter}');

    expect(await item(dialog).findByText(said('Réponse retenue : Oui, tous les jours'))).toBeTruthy();
    expect(item(dialog).queryByText(said(/ne se clôt pas/))).toBeNull();
    expect(screen.queryByRole('button', { name: said(/1 réserve/), hidden: true })).toBeNull();
    expect(item(dialog).getByText(said('1 réponse'))).toBeTruthy();
    expect(actions(dialog)).toEqual(['Rouvrir la question']);
  });

  it('opens a question again, and starts the next closing from the former one', async () => {
    const { server } = serverWithKayak({ questions: [open({ isOpen: false, conclusion: 'Oui' })] });
    const dialog = await openQuestions(server);

    await press(item(dialog), 'Rouvrir la question');
    await userEvent.click(await item(dialog).findByRole('button', { name: 'Clore la question' }));

    expect(item(dialog).getByRole<HTMLInputElement>('textbox', { name: /Réponse retenue/ }).value).toBe('Oui');
  });

  it('corrects only what the user wrote', async () => {
    const { server, kayak } = serverWithKayak({
      questions: [
        open({ answers: [answerOf('a1', 'Tout les jours'), answerOf('a2', 'Non', 'Member B')] }),
        question('q-other', 'C’est loin ?', { author: 'Member B' }),
      ],
    });
    const dialog = await openQuestions(server);

    expect(item(dialog).getAllByRole('button', { name: 'Corriger ma réponse' })).toHaveLength(1);
    expect(actions(dialog, 'C’est loin ?')).toEqual(['Répondre', 'Clore la question']);

    await press(item(dialog), 'Corriger ma réponse');
    const field = item(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /Ma réponse, corrigée/ });
    expect(field.value).toBe('Tout les jours');
    await userEvent.clear(field);
    await userEvent.type(field, 'Tous les jours');
    await press(item(dialog), 'Enregistrer');

    expect(await item(dialog).findByText(said('Tous les jours'))).toBeTruthy();
    expect(kayak.questions[0]?.answers[0]).toMatchObject({ text: 'Tous les jours', isEdited: true });

    await press(item(dialog), 'Corriger ma question');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Ma question, corrigée/ }), ' Et en mai ?{Enter}');
    expect(await dialog.findByRole('listitem', { name: 'Est-ce ouvert en août ? Et en mai ?' })).toBeTruthy();
  });

  it('deletes an answer, then the question that has none left, after asking', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open({ answers: [answerOf('a1', 'Oui')] })] });
    const dialog = await openQuestions(server);
    expect(item(dialog).queryByRole('button', { name: 'Supprimer ma question' })).toBeNull();

    await press(item(dialog), 'Supprimer ma réponse');
    expect(item(dialog).getByText(said('Supprimer définitivement votre réponse ?'))).toBeTruthy();
    await press(item(dialog), 'Annuler');
    expect(kayak.questions[0]?.answers).toHaveLength(1);

    await press(item(dialog), 'Supprimer ma réponse');
    await press(item(dialog), 'Supprimer');
    await userEvent.click(await item(dialog).findByRole('button', { name: 'Supprimer ma question' }));
    await press(item(dialog), 'Supprimer');

    await waitFor(() => {
      expect(dialog.queryByRole('listitem')).toBeNull();
    });
    expect(kayak.questions).toEqual([]);
  });

  it('keeps what is typed when the server does not answer', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open()] });
    const dialog = await openQuestions(server);
    vi.mocked(server.clients.wishQuestions.askWishQuestion).mockRejectedValueOnce(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );

    const field = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle question' });
    await userEvent.type(field, 'C’est loin ?{Enter}');

    expect(await dialog.findByText(/ne répond pas/)).toBeTruthy();
    expect(field.value).toBe('C’est loin ?');
    expect(kayak.questions).toHaveLength(1);

    await press(dialog, 'Poser la question');
    expect(await dialog.findByRole('listitem', { name: 'C’est loin ?' })).toBeTruthy();
    // The same identifier: a first sending whose answer was lost would not ask twice.
    const [first, second] = vi.mocked(server.clients.wishQuestions.askWishQuestion).mock.calls;
    expect(second?.[0].questionId).toBe(first?.[0].questionId);
  });

  it('keeps the answer being typed when another member closes the question, then sends it once reopened', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open()] });
    const dialog = await openQuestions(server);
    await press(item(dialog), 'Répondre');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Votre réponse/ }), 'Oui');
    Object.assign(kayak.questions[0] ?? {}, { isOpen: false, conclusion: 'Non' });

    await press(item(dialog), 'Envoyer la réponse');

    expect(await item(dialog).findByText(said(/Cette question est close/))).toBeTruthy();
    expect(await item(dialog).findByText(said('Réponse retenue : Non'))).toBeTruthy();
    expect(item(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /Votre réponse/ }).value).toBe('Oui');

    await press(item(dialog), 'Rouvrir la question');
    await waitFor(() => {
      expect(item(dialog).queryByRole('button', { name: 'Rouvrir la question' })).toBeNull();
    });
    await press(item(dialog), 'Envoyer la réponse');
    await waitFor(() => {
      expect(kayak.questions[0]?.answers).toHaveLength(1);
    });
  });

  it('keeps the correction being typed when another member closes the question', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open({ answers: [answerOf('a1', 'Oui')] })] });
    const dialog = await openQuestions(server);
    await press(item(dialog), 'Corriger ma réponse');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Ma réponse, corrigée/ }), ' et non');
    Object.assign(kayak.questions[0] ?? {}, { isOpen: false, conclusion: 'Non' });

    await press(item(dialog), 'Enregistrer');

    expect(await item(dialog).findByText(said(/Cette question est close/))).toBeTruthy();
    expect(item(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /corrigée/ }).value).toBe('Oui et non');
  });

  it('keeps what is typed when another member selects the wish', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openQuestions(server);
    kayak.status = WishStatus.SELECTED;

    const field = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle question' });
    await userEvent.type(field, 'C’est loin ?{Enter}');

    expect(await dialog.findByText(said(/n’est plus « À travailler »/))).toBeTruthy();
    expect(await dialog.findByText(said(/se lisent seulement/))).toBeTruthy();
    expect(field.value).toBe('C’est loin ?');
  });

  it('says when the question is asked but the board cannot be read again', async () => {
    const { server, kayak } = serverWithKayak();
    const dialog = await openQuestions(server);
    vi.mocked(server.clients.wishBoard.getWishBoard).mockRejectedValueOnce(
      refusal(Code.Unavailable, 'DATABASE_UNAVAILABLE'),
    );

    await userEvent.type(dialog.getByRole('textbox', { name: 'Nouvelle question' }), 'C’est loin ?{Enter}');

    expect(await dialog.findByText(said(/ne répond pas/))).toBeTruthy();
    expect(kayak.questions).toHaveLength(1);
    await press(dialog, 'Réessayer');
    expect(await dialog.findByRole('listitem', { name: 'C’est loin ?' })).toBeTruthy();
    expect(dialog.queryByText(said(/ne répond pas/))).toBeNull();
  });

  it('keeps the focus in the dialog when the last question is gone, so that Escape closes it', async () => {
    const { server } = serverWithKayak({ questions: [open()] });
    const dialog = await openQuestions(server);

    await press(item(dialog), 'Supprimer ma question');
    await press(item(dialog), 'Supprimer');

    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Fermer' }));
    });
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives the focus back to the question that was closed, wherever it goes in the list', async () => {
    const { server } = serverWithKayak({ questions: [open(), question('q-other', 'C’est loin ?')] });
    const dialog = await openQuestions(server);

    await press(item(dialog), 'Clore la question');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Réponse retenue/ }), 'Oui{Enter}');

    await waitFor(() => {
      expect(document.activeElement).toBe(dialog.getByRole('listitem', { name: 'Est-ce ouvert en août ?' }));
    });
  });

  it('asks before losing what is typed', async () => {
    const { server } = serverWithKayak({ questions: [open()] });
    const dialog = await openQuestions(server);
    const field = dialog.getByRole<HTMLInputElement>('textbox', { name: 'Nouvelle question' });
    await userEvent.type(field, 'C’est loin ?');

    // The key first gives up the deletion, then asks.
    await press(item(dialog), 'Supprimer ma question');
    await userEvent.keyboard('{Escape}');
    expect(item(dialog).queryByText(said(/Supprimer définitivement/))).toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(dialog.getByText(said(/Il sera perdu/))).toBeTruthy();

    await press(dialog, 'Continuer à écrire');
    expect(field.value).toBe('C’est loin ?');
    await press(dialog, 'Fermer');
    await press(dialog, 'Fermer sans envoyer');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('gives a new identifier to an answer changed after its first sending was done but its reply lost', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open()] });
    const dialog = await openQuestions(server);
    const answerCall = vi.mocked(server.clients.wishQuestions.answerWishQuestion);
    answerCall.mockRejectedValueOnce(refusal(Code.AlreadyExists, 'ID_ALREADY_USED'));
    await press(item(dialog), 'Répondre');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Votre réponse/ }), 'Oui');

    await press(item(dialog), 'Envoyer la réponse');
    await waitFor(() => {
      expect(answerCall).toHaveBeenCalledTimes(1);
    });
    await userEvent.click(await item(dialog).findByRole('button', { name: 'Envoyer la réponse' }));

    await waitFor(() => {
      expect(kayak.questions[0]?.answers).toHaveLength(1);
    });
    const [first, second] = answerCall.mock.calls;
    expect(second?.[0].answerId).not.toBe(first?.[0].answerId);
  });

  it('names a former member the same way everywhere', async () => {
    const { server } = serverWithKayak({ questions: [open({ author: FORMER_MEMBER })] });
    const dialog = await openQuestions(server);

    expect(screen.getByText(said('Question (Ancien membre) : Est-ce ouvert en août ?'))).toBeTruthy();
    expect(item(dialog).getByText(said(/^Ancien membre, le/))).toBeTruthy();
  });

  it('keeps the answer being typed when the question is deleted', async () => {
    const { server, kayak } = serverWithKayak({ questions: [open({ author: 'Member B' })] });
    const dialog = await openQuestions(server);
    await press(item(dialog), 'Répondre');
    await userEvent.type(item(dialog).getByRole('textbox', { name: /Votre réponse/ }), 'Oui');
    kayak.questions = [];

    await press(item(dialog), 'Envoyer la réponse');

    expect(await item(dialog).findByText(said(/Cette question n’existe plus/))).toBeTruthy();
    expect(item(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /Votre réponse/ }).value).toBe('Oui');
    await press(item(dialog), 'Annuler');
    expect(dialog.queryByRole('listitem')).toBeNull();
  });

  it.each([WishStatus.SELECTED, WishStatus.REJECTED])(
    'only shows the questions of a decided wish (%i)',
    async (status) => {
      const { server } = serverWithKayak({ status, questions: [open({ isOpen: false, conclusion: 'Oui' })] });
      const dialog = await openQuestions(server);

      expect(item(dialog).getByText(said('Réponse retenue : Oui'))).toBeTruthy();
      expect(dialog.getByText(said(/se lisent seulement/))).toBeTruthy();
      expect(dialog.queryByRole('textbox')).toBeNull();
      expect(actions(dialog)).toEqual([]);
    },
  );

  it('is not offered on a new wish', async () => {
    const { server } = serverWithKayak({ status: WishStatus.NEW });
    renderTrips(server, <WishesTab tripId={TRIP_ID} />);

    await userEvent.click(within(await card()).getByRole('button', { name: 'Plus' }));
    expect(await screen.findByRole('menuitem', { name: 'Donner mon avis' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: /question/i })).toBeNull();
  });
});
