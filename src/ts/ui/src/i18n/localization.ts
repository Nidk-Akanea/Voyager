// Fluent localization of the user interface (ADR-0008): French is the reference language, English is
// the second one, and a missing English message falls back to French.
import { FluentBundle, FluentResource } from '@fluent/bundle';
import { ReactLocalization } from '@fluent/react';

import enAbout from './en/about.ftl?raw';
import enApp from './en/app.ftl?raw';
import enFormattedText from './en/formattedText.ftl?raw';
import enMaps from './en/maps.ftl?raw';
import enPlugins from './en/plugins.ftl?raw';
import enStartup from './en/startup.ftl?raw';
import enTrips from './en/trips.ftl?raw';
import enWishes from './en/wishes.ftl?raw';
import frAbout from './fr/about.ftl?raw';
import frApp from './fr/app.ftl?raw';
import frFormattedText from './fr/formattedText.ftl?raw';
import frMaps from './fr/maps.ftl?raw';
import frPlugins from './fr/plugins.ftl?raw';
import frStartup from './fr/startup.ftl?raw';
import frTrips from './fr/trips.ftl?raw';
import frWishes from './fr/wishes.ftl?raw';

/** The translations of a plugin: its language, and French, which every missing message falls back to. */
export type PluginMessages = Readonly<Partial<Record<Locale, FluentResource>>>;

export const SUPPORTED_LOCALES = ['fr', 'en'] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'fr';

/** Message files of each language; every file must exist in both languages. */
export const MESSAGE_FILES: Readonly<Record<Locale, readonly string[]>> = {
  fr: [frApp, frAbout, frFormattedText, frMaps, frPlugins, frStartup, frTrips, frWishes],
  en: [enApp, enAbout, enFormattedText, enMaps, enPlugins, enStartup, enTrips, enWishes],
};

/** Picks the first supported language among the user's preferences, or French. */
export function pickLocale(preferredLanguages: readonly string[]): Locale {
  for (const language of preferredLanguages) {
    const base = language.toLowerCase().split('-')[0];
    const supported = SUPPORTED_LOCALES.find((locale) => locale === base);
    if (supported) {
      return supported;
    }
  }
  return DEFAULT_LOCALE;
}

/**
 * Builds the localization for a language, with French as the fallback. The messages of the plugins come after
 * those of the page, which are never replaced: a plugin message that has the id of a page message is ignored.
 */
export function createLocalization(locale: Locale, pluginMessages: readonly PluginMessages[] = []): ReactLocalization {
  const locales = locale === DEFAULT_LOCALE ? [locale] : [locale, DEFAULT_LOCALE];
  const bundles = locales.map((bundleLocale) => {
    const bundle = new FluentBundle(bundleLocale);
    for (const source of MESSAGE_FILES[bundleLocale]) {
      bundle.addResource(new FluentResource(source));
    }
    for (const messages of pluginMessages) {
      const resource = messages[bundleLocale];
      if (resource !== undefined) {
        bundle.addResource(resource);
      }
    }
    return bundle;
  });
  return new ReactLocalization(bundles);
}
