// Searches a place by its name, to bring the map there (spec docs/specs/projet-details-d-une-envie.md, "La carte des
// envies", rule 5): sent only when the user validates, nothing while they type.
import { Body1, Button, Caption1, Field, Input, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState, type SyntheticEvent } from 'react';

import type { FoundPlace } from '@voyager/grpc-client';

import { MapFailure } from './MapFailure';
import { useSearchPlaces } from './mapsApi';

const useStyles = makeStyles({
  search: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    maxWidth: '720px',
  },
  places: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    listStyleType: 'none',
    margin: 0,
    padding: 0,
  },
});

export function PlaceSearch({ onChoose }: { readonly onChoose: (place: FoundPlace) => void }) {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const search = useSearchPlaces();
  const [text, setText] = useState('');
  const places = search.data ?? [];

  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (!search.isPending) {
      search.mutate(text);
    }
  };

  return (
    <div className={styles.search}>
      <form noValidate role="search" onSubmit={submit}>
        <Field label={l10n.getString('maps-search')} hint={l10n.getString('maps-search-hint')}>
          <Input
            type="search"
            value={text}
            contentAfter={
              <Button type="submit" size="small" disabledFocusable={search.isPending}>
                {l10n.getString('maps-search-send')}
              </Button>
            }
            onChange={(_, data) => {
              setText(data.value);
            }}
          />
        </Field>
      </form>
      {search.isError && <MapFailure error={search.error} />}
      <div role="status">
        {search.isSuccess && places.length === 0 && <Body1>{l10n.getString('maps-search-nothing')}</Body1>}
        {places.length > 0 && <Caption1>{l10n.getString('maps-search-choose')}</Caption1>}
      </div>
      {places.length > 0 && (
        <ul className={styles.places} aria-label={l10n.getString('maps-search-places')}>
          {places.map((place, index) => (
            // Two places may have the same name; the list never changes.
            <li key={index}>
              <Button
                size="small"
                onClick={() => {
                  onChoose(place);
                }}
              >
                {place.label}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
