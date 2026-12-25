// @vitest-environment jsdom
import { onlineManager, useMutation, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { VoyagerClients } from '@voyager/grpc-client';

import { AppProviders } from './AppProviders';

afterEach(() => {
  onlineManager.setOnline(true);
});

function Calls({ read, change }: { readonly read: () => Promise<string>; readonly change: () => Promise<string> }) {
  const query = useQuery({ queryKey: ['test'], queryFn: read, retry: false });
  const mutation = useMutation({ mutationFn: change });
  return (
    <>
      <p>read: {query.status}</p>
      <p>change: {mutation.status}</p>
      <button
        onClick={() => {
          mutation.mutate();
        }}
      >
        Change
      </button>
    </>
  );
}

describe('AppProviders', () => {
  it('sends the calls and lets them fail when the computer is offline, instead of queueing them', async () => {
    const unreachable = () => Promise.reject(new Error('unreachable'));
    const change = vi.fn<() => Promise<string>>().mockImplementation(unreachable);
    onlineManager.setOnline(false);
    render(
      <AppProviders locale="fr" clients={{} as unknown as VoyagerClients}>
        <Calls read={unreachable} change={change} />
      </AppProviders>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Change' }));

    expect(await screen.findByText('read: error')).toBeTruthy();
    expect(await screen.findByText('change: error')).toBeTruthy();
    // Nothing was kept to be sent when the network returns.
    onlineManager.setOnline(true);
    expect(change).toHaveBeenCalledTimes(1);
  });
});
