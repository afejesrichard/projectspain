import type { HelpEntry } from './types'
import { fmtAirDate } from '../lib/watch'

// Help for Cinema Space (the Watch module). Ships in the module's chunk.

export const watchHelp = {
  'watch.library': {
    title: 'The library',
    body: [
      'Every title is a cover. Top left is the TMDB rating out of ten, the tick top right marks a watched title, and the icon bottom right is your shared verdict. A series in progress has a bar along the bottom showing how far you are.',
      'Posters come from TMDB. A title without a poster gets a coloured cover drawn from its name.',
      'Foreign films and series show their English title, with the original title in brackets.',
      'Filters stay on this device for as long as the app is open.',
    ],
  },
  'watch.upnext': {
    title: 'Up next',
    body: [
      'The series you have started, most recently watched first, each with its first unwatched episode.',
      'The "New episode" mark means an episode has come out since the last one you watched.',
    ],
  },
  'watch.verdict': {
    title: 'Shared verdict',
    body: ['Each title has one verdict for the household: Loved it, Liked it or Not for us. Tap the selected button again to clear it.', 'The For us tab builds its suggestions from these verdicts.'],
  },
  'watch.episodes': {
    title: 'Seasons and episodes',
    body: [
      'Tap an episode to mark it watched; tap again to undo. The season header marks a whole season at once.',
      'A series counts as watched when every released episode is ticked, or when you mark the whole series. It is in progress when only some are.',
      'Seasons and episodes refresh from TMDB: new seasons appear on their own, and episodes that have not aired yet show a dashed marker with their air date.',
      'Abandon marks a title you gave up on: it stays in the library, but leaves Up next and the in-progress count. Tap it again to pick the title back up.',
      'A tick made on the other phone shows up here within a few seconds, without reloading.',
    ],
  },
  'watch.scores': (checkedOn: string | null): HelpEntry => ({
    title: 'Scores',
    body: [
      fmtAirDate(checkedOn)
        ? `The RT critics and RT audience figures are a Rotten Tomatoes snapshot carried over from the old list, stamped ${fmtAirDate(checkedOn)}. They were not re-checked and do not refresh; you can change them under Edit details.`
        : 'The critics and audience scores are an earlier Rotten Tomatoes snapshot. They do not refresh on their own; you can change them under Edit details.',
      'The TMDB figure is the average from TMDB users on a ten-point scale, and it refreshes daily. It is the score shown on the covers and used for sorting.',
      'The RT critics figure is the share of reviews that were positive, not an average grade, so a title with a handful of reviews can show 100%.',
    ],
  }),
  'watch.providers': {
    title: 'Where to watch',
    body: ['What is on offer in Spain: streaming with a subscription, rental or purchase. The data comes from JustWatch through TMDB and refreshes daily. Tap a service to open the title on JustWatch, which links straight to it.'],
  },
  'watch.browse': {
    title: 'New releases',
    body: [
      'Recent and upcoming films, plus series that are airing now or started recently, that are not in the library yet.',
      'The switch narrows the list to what streams in Spain with a subscription; below it you can filter by provider.',
      '"Not interested" hides the title here and in the suggestions. Open the title to undo it.',
    ],
  },
  'watch.forus': {
    title: 'Picked for us',
    body: [
      'Suggestions come from your own verdicts: TMDB lists similar titles for everything you loved, then for what you liked, and the lists are merged.',
      'A title suggested by several of your favourites ranks higher; ties go to the TMDB rating. Each suggestion shows which of your titles it came from.',
      'Left out: anything already in the library, anything you dismissed, and anything similar to a title marked Not for us.',
      'With fewer than three rated titles, this shows what is trending this week.',
    ],
  },
  'watch.review': {
    title: 'TMDB matching',
    body: [
      'Titles brought over from the old list need to be linked once to their TMDB entry. That is what gives them a poster, a trailer and a live season list.',
      'Automatic matching accepts only a sure hit: the exact same title, the same type, and a release year within one year. Everything else lands here for a check.',
      'Pick the right poster, or skip the title. A skipped title stays in the library with its coloured cover and can be matched later.',
      'Matching can be run again at any time: it leaves matched titles alone.',
    ],
  },
  guide: {
    title: 'Cinema Space: how it works',
    body: [
      { heading: 'What it is for' },
      'A shared library of films and series: what you have watched, where you are, what you liked, and what to start next.',
      { heading: 'The four tabs' },
      {
        list: [
          'Library: your own titles, with filters and the next episode of every series you have started.',
          'Search: one box for the library and everything on TMDB. Your own titles always come first.',
          'New: fresh films and series, optionally only what streams in Spain.',
          'For us: suggestions based on your verdicts.',
        ],
      },
      { heading: 'Adding a title' },
      'On any TMDB result, the Add button fills in everything: poster, description, year, runtime, seasons. Nothing to type.',
      { heading: 'Where the data comes from' },
      'Posters, descriptions, seasons, trailers and suggestions come from TMDB; the where-to-watch data comes from JustWatch. Details are on the About and sources page, linked at the bottom of the Library.',
    ],
  },
} satisfies Record<string, HelpEntry | ((d: never) => HelpEntry)>
