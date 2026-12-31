import type { HelpEntry } from './types'
import { fmtAirDate } from '../lib/watch'

// Help for the Watch module. Ships in the module's chunk.

export const watchHelp = {
  'watch.library': {
    title: 'A könyvtár',
    body: [
      'Minden cím egy borító. A bal felső sarokban a Rotten Tomatoes kritikusi pontszáma, jobbra fent a pipa a megnézett címeket jelzi, jobbra lent a közös értékelésetek ikonja látszik. A folyamatban lévő sorozatok alján sáv mutatja, hol tartotok.',
      'A plakátok a TMDB-ről érkeznek. Amelyik címhez nincs plakát, az a címből rajzolt színes borítót kapja.',
      'A szűrők ezen az eszközön megmaradnak, amíg az alkalmazás nyitva van.',
    ],
  },
  'watch.upnext': {
    title: 'Következő rész',
    body: [
      'A megkezdett sorozatok, a legutóbb nézettel az elején, mindegyiknél az első még meg nem nézett résszel.',
      'Az „Új rész” jelzés azt mutatja, hogy az utolsó megnézett részetek óta jelent meg új epizód.',
    ],
  },
  'watch.verdict': {
    title: 'Közös értékelés',
    body: ['Címenként egy közös értékelés van: Imádtuk, Tetszett vagy Nem tetszett. Az éppen kijelölt gombra koppintva törölhető.', 'Az értékelésekből készülnek a Nekünk fül ajánlásai.'],
  },
  'watch.episodes': {
    title: 'Évadok és részek',
    body: [
      'Egy részre koppintva megnézettnek jelölöd; még egy koppintás visszavonja. Az évad fejlécében egyszerre az egész évad jelölhető.',
      'Egy sorozat akkor számít megnézettnek, ha minden megjelent része ki van pipálva, vagy az egész sorozatot megjelöltétek. Folyamatban van, ha csak néhány része van meg.',
      'Az évadok és részek a TMDB-ből frissülnek: az új évadok maguktól megjelennek, a még le nem adott részek szaggatott jelölővel, a megjelenés napjával látszanak.',
      'A másik telefonon tett jelölés néhány másodpercen belül itt is megjelenik, újratöltés nélkül.',
    ],
  },
  'watch.scores': (checkedOn: string | null): HelpEntry => ({
    title: 'Pontszámok',
    body: [
      fmtAirDate(checkedOn)
        ? `A kritikusi és közönségpontszám a Rotten Tomatoes ekkori állapota: ${fmtAirDate(checkedOn)} Nem frissül magától; a cím szerkesztésénél átírható.`
        : 'A kritikusi és közönségpontszám a Rotten Tomatoes egy korábbi állapota. Nem frissül magától; a cím szerkesztésénél átírható.',
      'A TMDB értéke a TMDB felhasználóinak tízes skálán adott átlaga, ez naponta frissül.',
    ],
  }),
  'watch.providers': {
    title: 'Hol nézhető',
    body: ['A spanyolországi kínálat: előfizetéssel streamelhető, kölcsönözhető vagy megvásárolható. Az adatok a JustWatchtól származnak a TMDB-n keresztül, és naponta frissülnek.'],
  },
  'watch.browse': {
    title: 'Újdonságok',
    body: [
      'Friss és hamarosan érkező filmek, valamint most futó és nemrég indult sorozatok, amelyek még nincsenek a könyvtárban.',
      'A kapcsolóval csak az látszik, ami Spanyolországban előfizetéssel streamelhető; alatta szolgáltatóra is szűrhetsz.',
      'A „Nem érdekel” elrejti a címet innen és az ajánlások közül is. A címet megnyitva visszavonható.',
    ],
  },
  'watch.forus': {
    title: 'Nekünk ajánlva',
    body: [
      'Az ajánlások a saját értékeléseitekből készülnek: az Imádtuk, majd a Tetszett címekhez a TMDB hasonló címeket ad, ezeket összefésüljük.',
      'Előrébb kerül, amit több kedvencetek is ajánl; egyenlőségnél a TMDB értékelése dönt. Minden ajánlat alatt látszik, melyik címetek miatt került ide.',
      'Kimarad, ami már a könyvtárban van, amit elutasítottatok, és ami egy „Nem tetszett” címhez hasonlít.',
      'Három értékelt cím alatt a héten népszerű címek látszanak helyette.',
    ],
  },
  'watch.review': {
    title: 'TMDB-párosítás',
    body: [
      'A régi listából átvett címeket egyszer össze kell kötni a TMDB megfelelő bejegyzésével: ettől lesz plakátjuk, előzetesük és élő évadlistájuk.',
      'Az automatikus párosítás csak a biztos találatot fogadja el: pontosan egyező cím, azonos típus, és a megjelenés éve legfeljebb egy év eltéréssel. Minden más ide kerül ellenőrzésre.',
      'Válaszd ki a helyes plakátot, vagy hagyd ki a címet. A kihagyott cím a színes borítójával a könyvtárban marad, és később is párosítható.',
      'A párosítás bármikor újra futtatható: a már párosított címekhez nem nyúl.',
    ],
  },
  guide: {
    title: 'Néznivaló: így működik',
    body: [
      { heading: 'Mire való' },
      'Közös film- és sorozatkönyvtár: mit néztetek meg, hol tartotok, mi tetszett, és mit érdemes legközelebb elindítani.',
      { heading: 'A négy fül' },
      {
        list: [
          'Könyvtár: a saját címeitek, szűrőkkel és a megkezdett sorozatok következő részével.',
          'Keresés: egy mezőben a könyvtár és a TMDB teljes kínálata. A saját címek mindig elöl állnak.',
          'Új: friss filmek és sorozatok, akár csak a Spanyolországban streamelhetők.',
          'Nekünk: ajánlások az értékeléseitek alapján.',
        ],
      },
      { heading: 'Cím hozzáadása' },
      'Bármelyik TMDB-találatnál a Hozzáadás gomb mindent kitölt: plakát, leírás, év, játékidő, évadok. Semmit sem kell begépelni.',
      { heading: 'Honnan jönnek az adatok' },
      'A plakátok, leírások, évadok, előzetesek és ajánlások a TMDB-ből, a „hol nézhető” adatok a JustWatchtól származnak. A részletek a Könyvtár alján, a Névjegy és források oldalon olvashatók.',
    ],
  },
} satisfies Record<string, HelpEntry | ((d: never) => HelpEntry)>
