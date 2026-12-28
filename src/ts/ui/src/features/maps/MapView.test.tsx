// @vitest-environment jsdom
import { QueryClient } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Code, ConnectError, MapStyle } from '@voyager/grpc-client';

import { fakeTripsServer, refusal } from '../trips/testing/fakeTripsServer';
import { renderTrips } from '../trips/testing/renderTrips';
import { MapView } from './MapView';
import { placeAt, TERMS_ADDRESS } from './testing/fakeMaps';

vi.mock('./MapCanvas', async () => ({ MapCanvas: (await import('./testing/FakeMapCanvas')).FakeMapCanvas }));

const START = { point: { latitude: 1, longitude: 2 } };

function showMap(server = fakeTripsServer()) {
  renderTrips(server, <MapView markers={[]} start={START} />);
  return server;
}

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

describe('MapView', () => {
  it('names the provider, then the others the map asks to name, and leads to its terms', async () => {
    showMap();
    const terms = await screen.findByRole('link', { name: '© Map Provider' });
    expect(terms.getAttribute('href')).toBe(TERMS_ADDRESS);

    await screen.findByTestId('map');
    await press('Move the map');
    expect(screen.getByRole('link', { name: '© Map Provider, Survey A' })).toBeTruthy();
  });

  it('goes from the map to the satellite image', async () => {
    showMap();
    const map = await screen.findByTestId('map');
    expect(map.dataset.style).toBe(String(MapStyle.STREETS));

    await userEvent.click(screen.getByRole('radio', { name: 'Image satellite' }));
    expect(map.dataset.style).toBe(String(MapStyle.SATELLITE));
  });

  it('searches a place only once the user validates, and goes to the one they choose', async () => {
    const server = fakeTripsServer();
    server.maps.places = [placeAt('Village A, Region A', 47.5, -2.75), placeAt('Village A, Region B', 44, 3)];
    showMap(server);
    const map = await screen.findByTestId('map');

    await userEvent.type(screen.getByRole('searchbox'), 'Village A');
    expect(server.maps.service.searchPlaces).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');

    await userEvent.click(await screen.findByRole('button', { name: 'Village A, Region B' }));
    expect(server.maps.service.searchPlaces).toHaveBeenCalledExactlyOnceWith({ text: 'Village A', language: 'fr' });
    expect(map.dataset.goTo).toBe('44, 3');
  });

  it('says when a search finds nothing, and why it failed', async () => {
    const server = showMap();
    await screen.findByTestId('map');
    await userEvent.type(screen.getByRole('searchbox'), 'Nowhere{Enter}');
    expect(await screen.findByText(/Aucun lieu trouvé/)).toBeTruthy();

    server.maps.searchFailure = refusal(Code.FailedPrecondition, 'MAP_VOLUME_USED_UP');
    await press('Chercher');
    expect(await screen.findByText(/nombre de demandes de cartes pour ce mois/)).toBeTruthy();
    expect(screen.getByTestId('map')).toBeTruthy();
  });

  it.each([
    [refusal(Code.FailedPrecondition, 'MAPS_NOT_CONFIGURED'), /Ce serveur n’a pas de carte/],
    [refusal(Code.FailedPrecondition, 'MAP_VOLUME_USED_UP'), /nombre de demandes de cartes pour ce mois/],
    [refusal(Code.FailedPrecondition, 'MAP_PROVIDER_UNAVAILABLE'), /Le fournisseur de la carte ne répond pas/],
    [new ConnectError('Unavailable.', Code.Unavailable), /serveur/],
    [new ConnectError('A bug.', Code.Internal), /La carte ne peut pas s’afficher/],
  ])('says why there is no map, and tries again (%s)', async (failure, message) => {
    const server = fakeTripsServer();
    server.maps.failure = failure;
    showMap(server);
    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.queryByTestId('map')).toBeNull();

    server.maps.failure = undefined;
    await press('Réessayer');
    expect(await screen.findByTestId('map')).toBeTruthy();
  });

  it('says when a part of the map did not come, until the user asks again', async () => {
    showMap();
    await screen.findByTestId('map');
    await press('Lose a tile');
    expect(screen.getByText(/La carte ne peut pas s’afficher/)).toBeTruthy();

    await press('Réessayer');
    await waitFor(() => {
      expect(screen.queryByText(/La carte ne peut pas s’afficher/)).toBeNull();
    });
  });

  it('keeps an open map when it cannot be read again', async () => {
    const server = fakeTripsServer();
    const queryClient = new QueryClient();
    renderTrips(server, <MapView markers={[]} start={START} />, 'fr', queryClient);
    await screen.findByTestId('map');

    server.maps.failure = new ConnectError('Unavailable.', Code.Unavailable);
    await queryClient.invalidateQueries();
    expect(server.maps.service.getMap).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('map')).toBeTruthy();
  });
});
