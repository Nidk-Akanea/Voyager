// "About" screen: what the server reports about itself, and its plugins. Display only, no computation.
import { Button, makeStyles, MessageBar, MessageBarBody, Spinner, Title2, tokens } from '@fluentui/react-components';
import { useLocalization } from '@fluent/react';

import { useOnBackdropClass } from '../../app/ambience/onBackdrop';
import { PluginsSection } from '../../plugins/PluginsSection';
import { ServiceFacts } from './ServiceFacts';
import { useServiceInfo } from './useServiceInfo';

const useStyles = makeStyles({
  page: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalL,
    padding: tokens.spacingHorizontalXXL,
    maxWidth: '640px',
  },
  // Over the image behind the window: a background of its own.
  card: {
    padding: tokens.spacingHorizontalL,
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusXLarge,
  },
});

export function AboutPage() {
  const styles = useStyles();
  const onBackdrop = useOnBackdropClass();
  const { l10n } = useLocalization();
  const serviceInfo = useServiceInfo();

  return (
    <main className={styles.page}>
      <Title2 as="h1" className={onBackdrop}>
        {l10n.getString('about-title')}
      </Title2>
      {serviceInfo.isPending && <Spinner className={onBackdrop} label={l10n.getString('about-loading')} />}
      {serviceInfo.isError && (
        <MessageBar intent="error">
          <MessageBarBody>{l10n.getString('about-error')}</MessageBarBody>
          <Button onClick={() => void serviceInfo.refetch()}>{l10n.getString('about-retry')}</Button>
        </MessageBar>
      )}
      {serviceInfo.isSuccess && <ServiceFacts info={serviceInfo.data} />}
      <div className={styles.card}>
        <PluginsSection />
      </div>
    </main>
  );
}
