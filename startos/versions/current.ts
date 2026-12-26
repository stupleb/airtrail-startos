import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

export const current = VersionInfo.of({
  version: '3.16.0:0',
  releaseNotes: {
    en_US:
      "Updated AirTrail to 3.16.0: a yearly recap with a passport, runways on flights and links straight to a flight, with fixes. Public shares keep an instance's flight count private. [Release notes](https://github.com/johanohly/AirTrail/releases/tag/v3.16.0)",
    es_ES:
      'AirTrail actualizado a 3.16.0: un resumen anual con pasaporte, pistas en los vuelos y enlaces directos a un vuelo, con correcciones. Los enlaces públicos compartidos mantienen en privado el número de vuelos de una instancia. [Notas de la versión](https://github.com/johanohly/AirTrail/releases/tag/v3.16.0)',
    de_DE:
      'AirTrail auf 3.16.0 aktualisiert: ein Jahresrückblick mit Reisepass, Start- und Landebahnen bei Flügen und direkte Links zu einem Flug, dazu Korrekturen. Öffentliche Freigaben halten die Zahl der Flüge einer Instanz geheim. [Versionshinweise](https://github.com/johanohly/AirTrail/releases/tag/v3.16.0)',
    pl_PL:
      'Zaktualizowano AirTrail do wersji 3.16.0: roczne podsumowanie z paszportem, pasy startowe przy lotach i bezpośrednie linki do lotu, a także poprawki. Publiczne udostępnienia zachowują w tajemnicy liczbę lotów w instancji. [Informacje o wydaniu](https://github.com/johanohly/AirTrail/releases/tag/v3.16.0)',
    fr_FR:
      'AirTrail mis à jour vers 3.16.0 : un bilan annuel avec passeport, les pistes sur les vols et des liens directs vers un vol, avec des correctifs. Les partages publics gardent privé le nombre de vols d’une instance. [Notes de version](https://github.com/johanohly/AirTrail/releases/tag/v3.16.0)',
  },
  migrations: {
    up: async ({ effects }) => {},
    down: IMPOSSIBLE,
  },
})
