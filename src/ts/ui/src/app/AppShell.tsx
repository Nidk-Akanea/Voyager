// The screens of the main window once a server answers, and the tabs that go from one to the other. A plain state for
// now, not a router (ADR-0006 names TanStack Router): the navigation comes with the design. The plugins of the server
// show on "About"; managing them comes with the server (ADR-0020).
import { Tab, TabList, makeStyles, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';
import { useState } from 'react';

import { AboutPage } from '../features/about/AboutPage';
import { ProfileGate } from '../features/trips/ProfileGate';
import { TravelersPage } from '../features/trips/TravelersPage';
import { TripsPage } from '../features/trips/TripsPage';

const useStyles = makeStyles({
  tabs: {
    paddingInline: tokens.spacingHorizontalXL,
    paddingTop: tokens.spacingVerticalS,
  },
});

const TABS = ['trips', 'travelers', 'about'] as const;

type TabName = (typeof TABS)[number];

const TAB_LABELS: Readonly<Record<TabName, string>> = {
  trips: 'app-nav-trips',
  travelers: 'app-nav-travelers',
  about: 'app-nav-about',
};

function isTab(value: unknown): value is TabName {
  return TABS.some((tab) => tab === value);
}

/**
 * The tabs of the main window, and the screen of the chosen one. The trips and the travelers wait for the profile of the
 * user (spec of the trip and its travelers, the traveler, rule 4), asked once for both; "About" never waits, so that it
 * still tells what the server is when they cannot show.
 */
export function AppShell() {
  const styles = useStyles();
  const { l10n } = useLocalization();
  const [tab, setTab] = useState<TabName>('trips');

  return (
    <>
      <TabList
        className={styles.tabs}
        selectedValue={tab}
        onTabSelect={(_, data) => {
          if (isTab(data.value)) {
            setTab(data.value);
          }
        }}
      >
        {TABS.map((name) => (
          <Tab key={name} value={name}>
            {l10n.getString(TAB_LABELS[name])}
          </Tab>
        ))}
      </TabList>
      {/* Every tab stays mounted, hidden when another is chosen: a form being filled or an open trip are not lost. */}
      <div hidden={tab === 'about'}>
        <ProfileGate>
          <div hidden={tab !== 'trips'}>
            <TripsPage />
          </div>
          <div hidden={tab !== 'travelers'}>
            <TravelersPage />
          </div>
        </ProfileGate>
      </div>
      <div hidden={tab !== 'about'}>
        <AboutPage />
      </div>
    </>
  );
}
