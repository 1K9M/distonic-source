/**
 * The words the interface says, in every language it speaks.
 *
 * Separate from the composers in `lib/compose/`. Those turn analysis facts
 * into prose and have to know grammar; this is a flat catalogue of labels,
 * where the hard part is vocabulary rather than sentence-building. A player
 * in São Paulo reading "dominant" over a chord is doing a translation the app
 * should have done, and the fix is a lookup table, not a language model.
 *
 * `Chrome` is a closed record, so a locale that forgets a key does not compile.
 * That is the whole reason this is typed rather than a bag of strings: the
 * failure mode of a translation catalogue is a Spanish interface with three
 * English words in it, and nobody ever files a bug about it — they just leave.
 *
 * What is deliberately *not* here: chord symbols, which stay as letters in
 * every language (see `./notes`), and anything the user typed.
 */

import { translatedProse } from '../compose/registry'
import type { Locale } from './locale'

export interface Chrome {
  // header and actions
  about: string
  gallery: string
  /** The header slot for /learn (phase 75). */
  learn: string
  browseInvite: string
  galleryTooltip: string
  save: string
  /** The landing page's worked example is up: the call to action on the chords button. */
  pasteYourOwnHint: string
  demoBanner: string
  /** R08: a save the browser refused, and the two ways out. */
  persistQuota: string
  persistUnavailable: string
  persistFull: string
  persistRetry: string
  /** R09: something stored in this browser could not be read; it is kept for export. */
  unreadableStored: string
  share: string
  shareTooltip: string
  shareCopied: string
  shareFailed: string
  shareTooLong: string
  library: string
  notes: string
  view: string
  soundOn: string
  soundOff: string
  language: string
  close: string
  shareDialogTitle: string
  sharePrivate: string
  sharePrivateSub: string
  shareVideo: string
  shareVideoSub: string
  shareVideoMaking: string
  shareVideoReady: string
  shareVideoReadySub: string
  shareVideoSaved: string
  shareVideoUnsupported: string
  shareVideoFailed: string
  shareVideoCancel: string
  sharePublishSub: string
  sharePublishConfirm: string
  sharePublish: string
  sharePublishConsent: string
  shareTitleLabel: string
  shareArtistLabel: string
  sharePublishButton: string
  sharePublishing: string
  sharePublished: string
  copyLink: string
  galleryReasonTitle: string
  galleryReasonArtist: string
  galleryReasonChords: string
  galleryReasonQuota: string
  galleryReasonNetwork: string
  newSong: string
  menu: string
  editChords: string
  keepInLibrary: string
  songNotes: string
  saveVersion: string
  allNotes: string
  display: string
  savedHere: string
  notSaved: string
  saving: string
  correctKey: string
  sound: string
  soundTooltipOn: string
  soundTooltipOff: string
  songMenu: string
  songActionsFor: string
  galleryExisting: string
  cancel: string
  back: string

  // view menu
  layout: string
  vertical: string
  horizontal: string
  colour: string
  byFunction: string
  byPitch: string
  show: string
  keyDial: string
  fullScreen: string
  leaveFullScreen: string
  fullScreenTooltip: string
  /** The two ways of looking at a song: the analysis map, or the sheet as pasted. */
  mapView: string
  /** Phase 89, flag stack_view: the third display, and its voicing toggle. */
  stackView: string
  stackTooltip: string
  stackVoicing: string
  /** Phase 90, flag ui.map-views: the one piano, the compact map, the stack legend. */
  mvHome: string
  mvRaised7: string
  mvBorrowed: string
  mvRoot: string
  mvThird: string
  mvFifth: string
  mvOutside: string
  mvBands: string
  mvKeyHint: string
  mvStackHint: string
  mvMapHint: string
  /** Phase 91 (ui.mobile): the phone layout's words. */
  sheetFull: string
  sheetHalf: string
  whyItWorks: string
  scaleWord: string
  loopSection: string
  editNames: string
  done: string
  /** The owner, 2026-10-02: the divider between the song and the right panel. */
  resizePanel: string
  sheetView: string
  sheetTooltip: string
  mapTooltip: string
  moments: string
  verticalBlurb: string
  horizontalBlurb: string
  functionBlurb: string
  pitchBlurb: string
  keyDialBlurb: string
  momentsNone: string

  // getting started
  pastePrompt: string
  workedExample: string
  analyse: string
  noChords: string

  // the analysis
  key: string
  section: string
  chord: string
  chords: string
  rootNote: string
  inTheChord: string
  whatItDoes: string
  scales: string
  summary: string
  setByYou: string
  tooShort: string

  // chord functions, as printed on the ribbon legend
  tonic: string
  subdominant: string
  dominant: string
  borrowed: string
  chromatic: string

  // library
  searchLibrary: string
  unnamed: string
  rename: string
  importFile: string
  exportFile: string

  /**
   * Shown when the interface speaks this language but the explanations do not
   * yet. Saying so is better than a Spanish menu over English paragraphs with
   * no acknowledgement that anything is missing.
   */
  aboutTitle: string
  aboutIntro: string
  aboutHostTitle: string
  aboutHostBody1: string
  aboutAffilTitle: string
  aboutAffilBody: string
  /** Stage A: what is sent, what is kept and for how long, where to write. The exact policy. */
  aboutPrivacyTitle: string
  aboutPrivacyBody: string
  aboutTermsTitle: string
  aboutTermsBody: string
  /** A link to /about, the same and more on a page of its own (D494); the page is in English. */
  aboutPage: string
  /**
   * The donation link (D398). Shown only when a Stripe Payment Link is set
   * at build time (src/lib/donate.ts); unset, none of these appear. Free, no
   * ads, no account, and support keeps it that way. No currency, no amount.
   */
  donate: string
  aboutDonateTitle: string
  aboutDonateBody: string
  /** Appended to the Privacy section only when the link is set. */
  aboutPrivacyDonate: string
  /** Under the worked example on the landing screen. */
  landingBlurb: string
  tagline: string
  chordsInKey: string
  mySongs: string
  loopPlay: string
  transpose: string
  transposeDown: string
  transposeUp: string
  transposeReset: string
  capo: string
  soundsIn: string
  shapesIn: string
  shapeLabel: string
  loopStop: string
  loopRepeat: string
  loopTempo: string
  loopTooltip: string
  more: string
  landingExample: string
  landingWhatYouGet: string
  noChordsFound: string
  noChordsFoundBody: string
  /** The palette's label for chords that are not in the key. */
  fromOutside: string
  renameHint: string
  notesTooltip: string
  aboutTooltip: string
  moreControls: string
  nameThisSong: string
  chordDetail: string
  closeDetail: string
  sectionNotePlaceholder: string
  home: string
  edgeOfKey: string
  howToRead: string
  importTooltip: string
  exportTooltip: string
  libraryFile: string
  whereElse: string
  yourSong: string
  yourNotes: string
  notesExportTooltip: string
  closeMoments: string
  songKey: string
  keyMap: string
  editKeyHint: string

  keyboardRef: string
  noThirdHint: string

  chordsOfMode: string
  usedHere: string
  notUsedHere: string
  inTheKey: string
  relSecondaryDominant: string
  relModalInterchange: string
  relChromaticMediant: string
  relMinorDominant: string
  relTritoneSub: string
  relDiatonic: string
  relUnknown: string
  labelIs: string
  labelDegree: string
  labelTension: string
  labelTonicises: string
  labelYourNote: string
  degreeOf: string

  labelOutsideKey: string

  reportWrong: string
  reportTooltip: string
  reportDialog: string
  reportQuestion: string
  reportHint: string
  reportPlaceholder: string
  reportPayloadLabel: string
  reportChordsOnly: string
  reportCopy: string
  reportEmail: string
  reportCopied: string
  reportSend: string
  reportSent: string
  /** R11: what sending is doing, and what went wrong. */
  reportSending: string
  reportRetry: string
  reportFailed: string
  reportSheetTooBig: string
  /** The one opt-in that lets a sheet leave the browser (ADR-013 as amended). Off by default. */
  reportWithSheet: string
  reportWithSheetHint: string
  reportField: string

  betaTooltip: string
  languageTooltip: string

  hereLabel: string
  keyManual: string
  keyDetected: string
  keySection: string
  keyAlternative: string
  keyGap: string
  keyPtsOver: string
  keyRunnersUp: string
  keyBackToDetected: string
  keyFingerprintMatched: string
  keyFingerprintMissed: string
  keyFingerprintUntested: string
  keyContradicted: string
  inThisSection: string
  songKeyIs: string

  clearSheet: string
  staysHere: string
  backToSong: string

  moreDetail: string
  lessDetail: string

  chordNames: string
  chordLetters: string
  chordSolfege: string
  chordLettersBlurb: string
  chordSolfegeBlurb: string

  tooLong: string
  forgetAll: string
  forgetAllConfirm: string
  libraryHeading: string
  libraryEmpty: string
  libraryNoMatch: string
  libraryVersions: string
  librarySection: string
  syncSection: string
  syncStatusOn: string
  syncLocalOnly: string
  syncSoon: string
  syncSoonBlurb: string
  syncTurnOn: string
  syncSynced: string
  syncSyncing: string
  syncNotSynced: string
  syncOffline: string
  syncLapsed: string
  syncConflictKey: string
  syncConflictOther: string
  syncNow: string
  syncTurnOff: string
  keptHere: string

  shapes: string
  noteOnChord: string
  noteOnSection: string
  legendChord: string
  legendScale: string
  legendKey: string
  legendRoot: string
  legendChordTone: string
  legendNonKey: string
  exportLabel: string
  importLabel: string

  layerChordHint: string
  layerScaleHint: string
  layerKeyHint: string

  aboutThisSong: string

  /*
   * The song view remodel: two rows above a full-width stage, and
   * everything explanatory behind a popover, the ≡ menu or the drawer.
   */
  browse: string
  duplicate: string
  deleteSong: string
  aboutThisKey: string
  hoverToHear: string
  play: string
  bpmPill: string
  tempoLabel: string
  moreControlsFull: string
  clickChordForTheory: string
  captionThisSong: string
  captionTheTrick: string
  captionInThisSong: string
  captionPractiseNext: string
  hearAgainst: string
  tabChord: string
  tabScale: string
  tabGuitar: string
  tuning: string
  chordScaleColon: string
  dismiss: string
  sectionInKey: string
  /** The corpus search, reachable again from the drawer: how common this move is. */
  elsewhere: string

  proseNotTranslated: string
}

const en: Chrome = {
  sharePublishConfirm: 'I understand this chart will be public',
  transpose: 'Transpose', transposeDown: 'Down a semitone', transposeUp: 'Up a semitone', transposeReset: 'Back to the original', capo: 'Capo', soundsIn: 'sounds in {key}', shapesIn: 'shapes in {key}', shapeLabel: 'Shape with capo {capo}: {chord}',
  loopPlay: 'Play {section}', loopStop: 'Stop', loopRepeat: 'Repeat', loopTempo: 'Tempo', loopTooltip: 'Plays the chords of this section, one bar each, at the tempo. Repeat loops it.',
  songActionsFor: 'Song actions for {title}',
  mySongs: 'My songs',
  chordsInKey: 'Chords in this key', more: 'more',
  tagline: 'Understand the chords in a song — and know what to practise next.', landingExample: 'a worked example', landingWhatYouGet: 'This is what you get back: the key across the top, every chord placed by its root and coloured by what it does, and the ones from outside the key marked.', noChordsFound: 'no chords found', noChordsFoundBody: "Nothing in that paste parsed as a chord. Chord lines need to sit above their lyric line, or use ChordPro brackets like [Am]. Tab and notation aren't read.",
  keyManual: 'Manual key', keyDetected: 'Detected key', keySection: 'Key here', keyAlternative: 'Possible alternative reading: {key}', keyGap: 'gap to second', keyPtsOver: '{pts} pts over {key}', keyRunnersUp: 'runners-up', keyBackToDetected: 'Back to detected ({key})', keyFingerprintMatched: 'fingerprint matched', keyFingerprintMissed: 'fingerprint tested, did not match', keyFingerprintUntested: 'no chord is rooted here, so the fingerprint was never tested', keyContradicted: 'a major V contradicts a mode with a minor v',
  newSong: 'New song', menu: 'Menu', editChords: 'Edit chords', keepInLibrary: 'Keep in library', songNotes: 'Song notes', saveVersion: 'Save version', allNotes: 'All notes', display: 'Display', savedHere: 'Saved in this browser', notSaved: 'Not saved', saving: 'Saving…', correctKey: 'Correct key…', sound: 'Sound', soundTooltipOn: 'Sound is on — click any chord, or press P. Click to mute.', soundTooltipOff: 'Sound is off. Click to hear chords.', songMenu: 'Song',
  galleryExisting: 'This chart is already in the gallery:', 
  learn: 'Learn',
  gallery: 'Browse songs', galleryTooltip: 'Songs other people have published, by their chords — the key and the map, no words.', browseInvite: 'Or browse songs others have published.',
  sharePrivate: 'private link', sharePrivateSub: 'chords + lyrics · anyone with the link can open it', shareVideo: 'video + link', shareVideoSub: 'the chord flight as a reel, with sound · made on this device', shareVideoMaking: 'making the video… {pct} %', shareVideoReady: 'share the video', shareVideoReadySub: '{seconds} s · MP4 · the link goes with it', shareVideoSaved: 'video saved · link copied', shareVideoUnsupported: 'this browser cannot make a video', shareVideoFailed: 'could not make the video', shareVideoCancel: 'cancel', sharePublish: 'public link', sharePublishSub: 'chord progression only', sharePublishConsent: 'Publishing makes this chart public: chords, section names, title and artist, on a page anyone can find. The words are never sent.',
  
  shareDialogTitle: 'Share', shareTitleLabel: 'Title', shareArtistLabel: 'Artist (optional)', sharePublishButton: 'publish', sharePublishing: 'publishing…', sharePublished: 'Published. Anyone can find it at', copyLink: 'copy link', galleryReasonTitle: 'The title looks like a web address or a chord line.', galleryReasonArtist: 'The artist looks like a web address or a chord line.', galleryReasonChords: 'A line that is not chords was refused, or there are too few chords to publish.', galleryReasonQuota: 'That is enough publishing for today.', galleryReasonNetwork: 'Could not reach distonic.app.', 
  aboutThisSong: "this song",

  layerChordHint: "Just the chord",
  layerScaleHint: "The chord and the scale to play over it",
  layerKeyHint: "Just {key}, across the neck",

  shapes: "shapes",
  noteOnChord: "+ note on this chord",
  noteOnSection: "+ note on",
  legendChord: "chord",
  legendScale: "scale",
  legendKey: "key",
  legendRoot: "root",
  legendChordTone: "chord tone",
  legendNonKey: "non-key",
  exportLabel: "Export",
  importLabel: "Import",

  tooLong: "That sheet is too long to analyse. Trim it to about 200,000 characters.",
  forgetAll: "Delete every saved song",
  forgetAllConfirm: "This deletes every song and note saved in this browser. It cannot be undone.",
  libraryHeading: "Your songs",
  libraryEmpty: "Nothing yet. Every sheet you analyse is kept here.",
  libraryNoMatch: "Nothing matches “{q}”.",
  libraryVersions: "{n} versions",
  librarySection: "Library file",
  syncSection: "Sync",
  syncStatusOn: "On in this browser",
  syncLocalOnly: "This library lives in this browser only.",
  syncSoon: "Under development",
  syncSoonBlurb: "Sync across your browsers is on its way. For now, this library lives in this browser only.",
  syncTurnOn: "Turn on sync",
  syncSynced: "Synced.",
  syncSyncing: "Syncing…",
  syncNotSynced: "Not synced — will retry. Your library here is safe.",
  syncOffline: "Offline — will retry. Your library here is safe.",
  syncLapsed: "Sync has lapsed. Your library here is safe; renew to keep syncing.",
  syncConflictKey: "This browser's key does not open the synced copy. Turn sync off and on again.",
  syncConflictOther: "Could not sync — try again.",
  syncNow: "sync now",
  syncTurnOff: "turn off sync",
  keptHere: "Songs you analyse are kept in this browser so you can come back to them.",

  chordNames: "chord names",
  chordLetters: "Letters",
  chordSolfege: "Do Re Mi",
  chordLettersBlurb: "A, Am7, F#m7b5 — how chord sheets are written everywhere.",
  chordSolfegeBlurb: "La, Lam7, Fa#m7b5 — how they are spoken in this language.",

  moreDetail: "more",
  lessDetail: "less",

  clearSheet: "Clear",
  staysHere: "stays in this browser — nothing is uploaded",
  backToSong: "Back to the song",

  hereLabel: "here",
  inThisSection: "in this section",
  songKeyIs: "song key",

  betaTooltip: "Early version — the analysis is often right and sometimes confidently wrong. Tell us when it is.",
  languageTooltip: "Choose the language of the interface and the explanations",

  reportWrong: "wrong?",
  reportTooltip: "Tell us this key is wrong",
  reportDialog: "Report a wrong key",
  reportQuestion: "What should it be?",
  reportHint: "A name if you know one, or just what sounds wrong. Both are useful.",
  reportPlaceholder: "G major — it starts and ends on G",
  reportPayloadLabel: "what you would be sending",
  reportChordsOnly: "Chords only — the words from your sheet are not in here, and this page does not send anything on its own. Copy it and send it however you like.",
  reportCopy: "copy report",
  reportEmail: "open in email",
  reportSend: "send to distonic.app",
  reportSent: "sent", reportSending: "sending…", reportRetry: "try again", reportFailed: "That did not go through — you may be offline, or distonic.app refused it. Your correction is still here; try again, or copy the report.", reportSheetTooBig: "Sent without the sheet: it is too long to attach. The chords and your correction went.",
  reportWithSheet: "Send this sheet with the report",
  reportWithSheetHint: 'Pressing send uploads the chord symbols and your correction. The sheet itself is uploaded only with this box ticked.',
  reportCopied: "copied",
  reportField: "What the key should be",

  labelOutsideKey: "outside the key",

  chordsOfMode: "chords of the {mode} mode",
  usedHere: ", in this song",
  notUsedHere: ", not used here",
  inTheKey: "in the key",
  relSecondaryDominant: "Secondary dominant",
  relModalInterchange: "Modal interchange",
  relChromaticMediant: "Chromatic mediant",
  relMinorDominant: "The minor key's dominant",
  relTritoneSub: "Tritone substitution",
  relDiatonic: "Diatonic",
  relUnknown: "Unclassified",
  labelIs: "is",
  labelDegree: "degree",
  labelTension: "tension",
  labelTonicises: "tonicises",
  labelYourNote: "your note",
  degreeOf: "{degree} of {key}",

  keyboardRef: "Keyboard reference",
  noThirdHint: "No third in this chord, so nothing in it says major or minor. The numeral comes from the key.",

  aboutTitle: "About Distonic",
  aboutIntro: "Understand the chords in a song — and know what to practise next. Paste a chord sheet and Distonic tells you what it is doing: the key, what each chord's job is within it, the shapes on a fretboard, and why the interesting ones work.",
  aboutHostTitle: "You bring the music. We host none of it.",
  aboutHostBody1: 'Distonic ships with no songs, no lyrics and no chord sheets. What you can browse is what other people published: chords only. Every sheet analysed is one you pasted yourself, from wherever you already had it.',
  aboutAffilTitle: "Independent, and unaffiliated.",
  aboutAffilBody: "Distonic is not connected to any chord or tab site, publisher or rights holder, and does not link to, download from, or fetch content from any of them.",
  aboutPrivacyTitle: "Privacy",
  aboutPrivacyBody: "Your sheet is analysed on this device and saved in this browser: your songs and notes live in this browser’s storage, and you can export or delete them at any time. Sheet text is uploaded only when you choose to share it or attach it to a report. Publishing makes the selected chart public. We also collect limited analysis metrics and request logs. In detail — the page can talk to distonic.app and to no other site (its security policy is connect-src ’self’). POST /telemetry, on every analysis: a profile of the sheet — how many chords, sections and lines, the format, the language, the detected key and how confident it was, how long each stage took — never the text, and the server refuses a body that carries any. POST /report, only when you press send in the Correct key dialog: the chord symbols and your correction, and the sheet only if you tick “send this sheet with the report”; stored encrypted for 90 days. /s, private share links: the sheet is uploaded encrypted with a key that exists only in the link itself, after the #, which browsers never send to any server; anyone with the link can open it; deleted after 90 days unopened. /g, publishing: the chords, section names, title and artist name you chose go to a public page anyone can find and search engines can index; never words. /api/gallery, when you publish or update from the Save or Share dialog: the same chords, section names, title and artist as /g; the server hands back an edit key once, kept only in this browser, which is what lets this browser update or unpublish that page later. /api/artists and /api/songs, while you type a title or an artist: the letters typed so far, to suggest names; not recorded. /api/votes: a thumbs up or down on a published song, counted against a hash of this browser’s id that cannot be read back. /api/feedback: only if you write one after a thumbs down, your comment, with the page it is about, for us to read; it is never published. /api/requests: the title and artist of a song you ask someone to publish. /api/home: the gallery counts on the front page. POST /telemetry also carries a few product events — that you saved, published, remixed, voted or pressed a share button — each a name from a fixed list, with no title, no text and no id. POST /errors, when the page hits an error: its type (TypeError…), where in the app’s code it happened (file name, line and column), the build and the kind of page (/g/:id, never the id) — never the error’s message, which can contain what you pasted, and never an address; counted per day, kept 90 days, at most three per page load. The server keeps, for a year, a log of requests: time, path, browser family, country and city as reported by Cloudflare, and a hashed address that cannot be turned back into one. One cookie, a signed id for this browser, expires after 30 days away. No account, no ads, no third-party scripts. What the server keeps lives in a database on Cloudflare’s infrastructure. Questions: contact@example.invalid.",
  aboutTermsTitle: "Terms",
  aboutTermsBody: "Distonic is provided as is, free of charge, without warranty of any kind. Key detection and analysis can be wrong; use your ears. You are responsible for what you paste and for having the right to use it. Nothing here is legal advice. Publishing to the gallery: you confirm you may share the chart; Distonic stores its chords, section names, title and artist name only, on a public page anyone can find; a page is removed on notice to contact@example.invalid — every gallery page carries a report link. Copyright notices (DMCA): contact@example.invalid — a designated agent is registered with the US Copyright Office.",
  aboutPage: "How the analysis works, and its limits →",
  donate: "Support Distonic",
  aboutDonateTitle: "Free, and staying that way",
  aboutDonateBody: "Distonic is free, with no ads and no account, and it stays that way because the people who find it useful chip in. If it has helped you hear what a song is doing, you can help keep it going.",
  aboutPrivacyDonate: "Donations are made on Stripe’s own page, which opens in a new tab; Distonic never receives your card details.",
  landingBlurb: 'Free. No ads, no account. Your sheet is analysed on this device; it is uploaded only when you share or publish it.',
  fromOutside: "from outside",
  renameHint: "Click to rename",
  notesTooltip: "Everything you have written, across every song",
  aboutTooltip: "What this is, and what happens to what you paste",
  moreControls: "More controls",
  nameThisSong: "Name this song",
  chordDetail: "Chord detail",
  closeDetail: "Close detail panel",
  sectionNotePlaceholder: "What this whole section is doing",
  home: "HOME",
  edgeOfKey: "EDGE OF THE KEY",
  howToRead: "How to read the ribbon",
  importTooltip: "Merge a library file into this one. Nothing here is replaced.",
  exportTooltip: "Save every song and note to a file you keep",
  libraryFile: "Library file to import",
  whereElse: "Where else this move happens",
  yourSong: "your song",
  yourNotes: "Your notes",
  notesExportTooltip: "Save every note as Markdown — the only backup this app has",
  closeMoments: "Close the moments rail",
  songKey: "Song key",
  keyMap: "Key map",
  editKeyHint: "Click to set this section's key by hand",

  show: "show",
  verticalBlurb: "The song runs down the page, pitch across, lyrics beside it. Suits a long song.",
  horizontalBlurb: "The song runs left to right in rows, pitch up the side. The root movement becomes a contour.",
  functionBlurb: "Tonic, subdominant, dominant, borrowed. Same colour means the same job in the key.",
  pitchBlurb: "One colour per note name, whatever the chord is doing. Useful for spotting repeats.",
  keyDialBlurb: "The circle-of-fifths clock in the corner. Off by default — the ribbon already says it.",
  momentsNone: "Nothing unusual in this song.",

  about: 'About', save: 'Save',
  pasteYourOwnHint: 'This is a worked example. Paste any chord sheet to see your own song analysed.', demoBanner: 'A worked example — paste your own chords to see your song.',
  persistQuota: 'This browser is out of storage — your last change is not saved. Free some space or export your library, then retry.', persistUnavailable: 'This browser will not let Distonic save — your last change is not saved. Check site data settings or a private window, then retry.', persistFull: 'The library is full (5,000 songs). Delete some, or export and start fresh.', persistRetry: 'retry', unreadableStored: 'Some of what this browser had saved could not be read. It has been set aside, untouched — export it to keep a copy.',
  share: 'Share', shareTooltip: 'Copy a short link to this analysis. The song is stored encrypted; the key is only in the link, after the #, which browsers never send to any server.', shareCopied: 'link copied', shareFailed: 'could not copy', shareTooLong: 'too long to link', library: 'Library', notes: 'Notes', view: 'View',
  soundOn: 'Sound on', soundOff: 'Sound off', language: 'Language',
  close: 'Close', cancel: 'Cancel', back: 'Back',
  layout: 'layout', vertical: 'vertical', horizontal: 'horizontal',
  colour: 'colour', byFunction: 'by function', byPitch: 'by pitch',
  keyDial: 'key dial', fullScreen: 'Full screen', leaveFullScreen: 'leave full screen',
  fullScreenTooltip: 'Fill the screen — bigger type, no controls, screen kept awake. Escape to leave.',
  mapView: 'Map', sheetView: 'Sheet',
  stackView: 'Stack', stackTooltip: 'Every chord as the notes it stacks, on a keyboard: the gaps between them, and what the key expected instead.', stackVoicing: 'voicing',
  mvHome: 'home', mvRaised7: 'raised 7th', mvBorrowed: 'borrowed', mvRoot: 'root', mvThird: 'third', mvFifth: 'fifth',
  mvOutside: 'outside the key · dashed = expected', mvBands: 'bands = tones between notes', mvKeyHint: 'click a key to hear it',
  mvStackHint: 'piano is the x-axis · one key per semitone', mvMapHint: 'click a chord to hear it and light its keys · every {chord} is lit, the one you clicked glows', sheetFull: 'Full height', sheetHalf: 'Half height', whyItWorks: 'Why it works', scaleWord: 'scale', loopSection: 'Loop section', editNames: 'Edit title and artist', done: 'Done', resizePanel: 'Resize the panel',
  sheetTooltip: 'The sheet as you pasted it, chords coloured by what they do. Click a chord to read about it.',
  mapTooltip: 'The analysis: every chord placed by what it does in the key.',
  moments: 'worth a look',
  pastePrompt: 'Paste a chord sheet', workedExample: 'a worked example',
  analyse: "Analyse", noChords: 'no chords found',
  key: 'key', section: 'section', chord: 'chord', chords: 'Chords',
  rootNote: 'root note', inTheChord: 'in the chord', whatItDoes: 'what it does',
  scales: 'scales', summary: 'summary', setByYou: 'set by you',
  tooShort: 'too short to judge',
  tonic: 'tonic', subdominant: 'subdominant', dominant: 'dominant',
  borrowed: 'modal / borrowed', chromatic: 'chromatic',
  searchLibrary: 'search titles and chords…', unnamed: 'unnamed',
  rename: 'Rename', importFile: 'Import', exportFile: 'Export',
  proseNotTranslated: 'The explanations are still in English in this language.',
  browse: 'Browse', duplicate: 'Duplicate', deleteSong: 'Delete',
  aboutThisKey: 'About this key', hoverToHear: 'hover a chord to hear it', play: 'Play',
  bpmPill: '{bpm} bpm', tempoLabel: 'Tempo', moreControlsFull: 'More: transpose, capo, repeat',
  clickChordForTheory: 'click a chord for theory, scale and guitar shapes',
  captionThisSong: 'this song', captionTheTrick: 'the trick',
  captionInThisSong: 'in this song', captionPractiseNext: 'practise next',
  hearAgainst: 'hear {chord} against {tonic}',
  tabChord: 'Chord', tabScale: 'Scale', tabGuitar: 'Guitar', tuning: 'Tuning',
  chordScaleColon: 'chord-scale:',
  dismiss: 'Dismiss', sectionInKey: 'in {key}',
  elsewhere: 'this move happens in {n} other songs — see them',
}

const es: Chrome = {
  sharePublishConfirm: 'Entiendo que esta progresión será pública',
  transpose: 'Transportar', transposeDown: 'Bajar un semitono', transposeUp: 'Subir un semitono', transposeReset: 'Volver al original', capo: 'Cejilla', soundsIn: 'suena en {key}', shapesIn: 'posiciones en {key}', shapeLabel: 'Posición con cejilla en {capo}: {chord}',
  loopPlay: 'Reproducir {section}', loopStop: 'Parar', loopRepeat: 'Repetir', loopTempo: 'Tempo', loopTooltip: 'Toca los acordes de esta sección, un compás cada uno, al tempo elegido. Repetir la hace en bucle.',
  songActionsFor: 'Acciones para {title}',
  mySongs: 'Mis canciones',
  chordsInKey: 'Acordes de esta tonalidad', more: 'más',
  tagline: 'Entiende los acordes de una canción y descubre qué practicar a continuación.', landingExample: 'un ejemplo analizado', landingWhatYouGet: 'Esto es lo que obtienes: la tonalidad arriba, cada acorde situado según su fundamental y coloreado según su función, y marcados los que vienen de fuera de la tonalidad.', noChordsFound: 'no se encontraron acordes', noChordsFoundBody: 'No se ha reconocido ningún acorde en lo que pegaste. Las líneas de acordes van encima de su línea de letra, o usa corchetes ChordPro como [Am]. Las tablaturas y la notación no se leen.',
  keyManual: 'Tonalidad manual', keyDetected: 'Tonalidad detectada', keySection: 'Tonalidad aquí', keyAlternative: 'Posible lectura alternativa: {key}', keyGap: 'distancia al segundo', keyPtsOver: '{pts} pts sobre {key}', keyRunnersUp: 'alternativas', keyBackToDetected: 'Volver a la detectada ({key})', keyFingerprintMatched: 'huella coincidente', keyFingerprintMissed: 'huella comprobada, sin coincidencia', keyFingerprintUntested: 'ningún acorde tiene aquí su fundamental, así que la huella no se llegó a comprobar', keyContradicted: 'un V mayor contradice un modo con v menor',
  newSong: 'Nueva canción', menu: 'Menú', editChords: 'Editar acordes', keepInLibrary: 'Guardar en la biblioteca', songNotes: 'Notas de la canción', saveVersion: 'Guardar versión', allNotes: 'Todas las notas', display: 'Vista', savedHere: 'Guardado en este navegador', notSaved: 'Sin guardar', saving: 'Guardando…', correctKey: 'Corregir la tonalidad…', sound: 'Sonido', soundTooltipOn: 'El sonido está activado: haz clic en un acorde o pulsa P. Haz clic aquí para silenciarlo.', soundTooltipOff: 'El sonido está desactivado. Haz clic para oír los acordes.', songMenu: 'Canción',
  galleryExisting: 'Esta progresión ya está en la galería:', 
  learn: 'Aprender',
  gallery: 'Explorar canciones', galleryTooltip: 'Canciones que otros han publicado, por sus acordes: la tonalidad y el mapa, sin letra.', browseInvite: 'O explora las canciones que otros han publicado.',
  sharePrivate: 'enlace privado', sharePrivateSub: 'acordes + letra · cualquiera con el enlace puede abrirlo', shareVideo: 'vídeo + enlace', shareVideoSub: 'el vuelo de acordes como reel, con sonido · hecho en este dispositivo', shareVideoMaking: 'creando el vídeo… {pct} %', shareVideoReady: 'compartir el vídeo', shareVideoReadySub: '{seconds} s · MP4 · el enlace va con él', shareVideoSaved: 'vídeo guardado · enlace copiado', shareVideoUnsupported: 'este navegador no puede crear vídeos', shareVideoFailed: 'no se pudo crear el vídeo', shareVideoCancel: 'cancelar', sharePublish: 'enlace público', sharePublishSub: 'solo la progresión de acordes', sharePublishConsent: 'Publicar hace pública esta progresión: acordes, nombres de secciones, título y artista, en una página que cualquiera puede encontrar. La letra nunca se envía.',
  
  shareDialogTitle: 'Compartir', shareTitleLabel: 'Título', shareArtistLabel: 'Artista (opcional)', sharePublishButton: 'publicar', sharePublishing: 'publicando…', sharePublished: 'Publicado. Cualquiera puede encontrarlo en', copyLink: 'copiar enlace', galleryReasonTitle: 'El título parece una dirección web o una línea de acordes.', galleryReasonArtist: 'El artista parece una dirección web o una línea de acordes.', galleryReasonChords: 'Se rechazó una línea que no son acordes, o hay muy pocos acordes para publicar.', galleryReasonQuota: 'Has llegado al límite de publicaciones por hoy.', galleryReasonNetwork: 'No se pudo conectar con distonic.app.', 
  aboutThisSong: "esta canción",

  layerChordHint: "Solo el acorde",
  layerScaleHint: "El acorde y la escala para tocar sobre él",
  layerKeyHint: "Solo {key}, por todo el mástil",

  shapes: "posiciones",
  noteOnChord: "+ nota sobre este acorde",
  noteOnSection: "+ nota sobre",
  legendChord: "acorde",
  legendScale: "escala",
  legendKey: "tonalidad",
  legendRoot: "fundamental",
  legendChordTone: "nota del acorde",
  legendNonKey: "fuera de la tonalidad",
  exportLabel: "Exportar",
  importLabel: "Importar",

  tooLong: "Esa hoja es demasiado larga para analizarla. Recórtala a unos 200.000 caracteres.",
  forgetAll: "Borrar todas las canciones guardadas",
  forgetAllConfirm: "Esto borra todas las canciones y notas guardadas en este navegador. No se puede deshacer.",
  libraryHeading: "Tus canciones",
  libraryEmpty: "Nada todavía. Cada hoja que analizas se guarda aquí.",
  libraryNoMatch: "Nada coincide con «{q}».",
  libraryVersions: "{n} versiones",
  librarySection: "Archivo de la biblioteca",
  syncSection: "Sincronización",
  syncStatusOn: "Activa en este navegador",
  syncLocalOnly: "Esta biblioteca solo existe en este navegador.",
  syncSoon: "En desarrollo",
  syncSoonBlurb: "La sincronización entre navegadores está en camino. Por ahora, esta biblioteca solo existe en este navegador.",
  syncTurnOn: "Activar la sincronización",
  syncSynced: "Sincronizado.",
  syncSyncing: "Sincronizando…",
  syncNotSynced: "Sin sincronizar — se reintentará. Tu biblioteca aquí está a salvo.",
  syncOffline: "Sin conexión — se reintentará. Tu biblioteca aquí está a salvo.",
  syncLapsed: "La sincronización ha caducado. Tu biblioteca aquí está a salvo; renueva para seguir sincronizando.",
  syncConflictKey: "La clave de este navegador no abre la copia sincronizada. Desactiva y vuelve a activar la sincronización.",
  syncConflictOther: "No se pudo sincronizar — inténtalo de nuevo.",
  syncNow: "sincronizar ahora",
  syncTurnOff: "desactivar la sincronización",
  keptHere: "Las canciones que analizas se guardan en este navegador para que puedas volver a ellas.",

  chordNames: "nombres de acordes",
  chordLetters: "Cifrado americano",
  chordSolfege: "Do Re Mi",
  chordLettersBlurb: "A, Am7, F#m7b5 — como se escriben las hojas de acordes en todas partes.",
  chordSolfegeBlurb: "La, Lam7, Fa#m7b5 — como se dicen en este idioma.",

  moreDetail: "más",
  lessDetail: "menos",

  clearSheet: "Borrar",
  staysHere: "se queda en este navegador — no se sube nada",
  backToSong: "Volver a la canción",

  hereLabel: "aquí",
  inThisSection: "en esta sección",
  songKeyIs: "tonalidad de la canción",

  betaTooltip: "Versión preliminar: el análisis suele acertar, pero a veces se equivoca con total aplomo. Avísanos cuando ocurra.",
  languageTooltip: "Elige el idioma de la interfaz y de las explicaciones",

  reportWrong: "¿está mal?",
  reportTooltip: "Avísanos si esta tonalidad está mal",
  reportDialog: "Informar de una tonalidad incorrecta",
  reportQuestion: "¿Cuál debería ser?",
  reportHint: "El nombre, si lo sabes, o simplemente qué te suena mal. Las dos cosas nos sirven.",
  reportPlaceholder: "Sol mayor — empieza y acaba en Sol",
  reportPayloadLabel: "lo que enviarías",
  reportChordsOnly: "Solo acordes — la letra de tu hoja no está aquí, y esta página no envía nada por sí sola. Cópialo y envíalo como prefieras.",
  reportCopy: "copiar informe",
  reportEmail: "abrir en el correo",
  reportSend: "enviar a distonic.app",
  reportSent: "enviado", reportSending: "enviando…", reportRetry: "reintentar", reportFailed: "No se pudo enviar: quizá estás sin conexión, o distonic.app lo rechazó. Tu corrección sigue aquí; reintenta, o copia el informe.", reportSheetTooBig: "Enviado sin la hoja: es demasiado larga para adjuntar. Los acordes y tu corrección sí llegaron.",
  reportWithSheet: "Enviar esta hoja con el informe",
  reportWithSheetHint: 'Al pulsar enviar se suben los símbolos de acordes y tu corrección. La hoja en sí solo se sube con esta casilla marcada.',
  reportCopied: "copiado",
  reportField: "Cuál debería ser la tonalidad",

  labelOutsideKey: "fuera de la tonalidad",

  chordsOfMode: "acordes del modo {mode}",
  usedHere: ", en esta canción",
  notUsedHere: ", no se usa aquí",
  inTheKey: "en la tonalidad",
  relSecondaryDominant: "Dominante secundaria",
  relModalInterchange: "Intercambio modal",
  relChromaticMediant: "Mediante cromática",
  relMinorDominant: "La dominante del tono menor",
  relTritoneSub: "Sustitución tritonal",
  relDiatonic: "Diatónico",
  relUnknown: "Sin clasificar",
  labelIs: "es",
  labelDegree: "grado",
  labelTension: "tensión",
  labelTonicises: "tonicaliza",
  labelYourNote: "tu nota",
  degreeOf: "{degree} de {key}",

  keyboardRef: "Referencia de teclado",
  noThirdHint: "Este acorde no tiene tercera, así que nada en él indica si es mayor o menor. El cifrado lo da la tonalidad.",

  aboutTitle: "Acerca de Distonic",
  aboutIntro: "Entiende los acordes de una canción y descubre qué practicar a continuación. Pega una hoja de acordes y Distonic te dice qué está haciendo: la tonalidad, la función de cada acorde dentro de ella, las posiciones en el diapasón y por qué funcionan los acordes interesantes.",
  aboutHostTitle: "Tú traes la música. Nosotros no alojamos nada.",
  aboutHostBody1: 'Distonic no incluye canciones, letras ni hojas de acordes. Lo que puedes explorar es lo que otras personas publicaron: solo acordes. Cada hoja analizada es una que pegaste tú, desde donde ya la tenías.',
  aboutAffilTitle: "Independiente y sin afiliación.",
  aboutAffilBody: "Distonic no está vinculado a ningún sitio de acordes o tablaturas, editorial ni titular de derechos, y no enlaza, descarga ni obtiene contenido de ninguno de ellos.",
  aboutPrivacyTitle: "Privacidad",
  aboutPrivacyBody: "Tu hoja se analiza en este dispositivo y se guarda en este navegador: tus canciones y notas se guardan en su almacenamiento, y puedes exportarlas o borrarlas cuando quieras. El texto de la hoja se sube solo cuando decides compartirla o adjuntarla a un informe. Publicar hace pública la progresión seleccionada. También recogemos métricas de análisis limitadas y registros de peticiones. En detalle: la página solo puede comunicarse con distonic.app, nunca con otro sitio (su política de seguridad es connect-src ’self’). POST /telemetry, en cada análisis: un perfil de la hoja — cuántos acordes, secciones y líneas, el formato, el idioma, la tonalidad detectada y con qué confianza, cuánto tardó cada etapa — nunca el texto, y el servidor rechaza cualquier cuerpo que lo lleve. POST /report, solo cuando pulsas enviar en el diálogo de corregir la tonalidad: los símbolos de acordes y tu corrección, y la hoja solo si marcas «enviar esta hoja con el informe»; se guarda cifrada 90 días. /s, enlaces privados: la hoja se sube cifrada con una clave que existe solo en el enlace, después del #, que los navegadores nunca envían a ningún servidor; cualquiera con el enlace puede abrirlo; se borra tras 90 días sin abrirse. /g, publicar: los acordes, nombres de secciones, título y artista que elegiste van a una página pública que cualquiera puede encontrar y los buscadores indexar; nunca letra. /api/gallery, cuando publicas o actualizas desde el diálogo de Guardar o Compartir: los mismos acordes, nombres de secciones, título y artista que /g; el servidor devuelve una sola vez una clave de edición, guardada solo en este navegador, que es lo que permite a este navegador actualizar o retirar esa página después. /api/artists y /api/songs, mientras escribes un título o un artista: las letras escritas hasta ese momento, para sugerir nombres; no se registran. /api/votes: un pulgar arriba o abajo en una canción publicada, contado contra un hash del identificador de este navegador que no se puede revertir. /api/feedback: solo si lo escribes tras un pulgar abajo, tu comentario, junto con la página a la que se refiere, para que lo leamos; nunca se publica. /api/requests: el título y el artista de una canción que pides que alguien publique. /api/home: las cifras de la galería en la portada. POST /telemetry también lleva algunos eventos de uso — que guardaste, publicaste, remezclaste, votaste o pulsaste un botón de compartir —, cada uno un nombre de una lista fija, sin título, sin texto y sin identificador. POST /errors, cuando la página sufre un error: su tipo (TypeError…), en qué punto del código de la app ocurrió (nombre de archivo, línea y columna), la versión y el tipo de página (/g/:id, nunca el identificador) — nunca el mensaje del error, que puede contener lo que pegaste, ni ninguna dirección; se cuenta por día, se guarda 90 días, como mucho tres por carga de página. El servidor conserva, durante un año, un registro de peticiones: hora, ruta, familia del navegador, país y ciudad según Cloudflare, y la dirección IP convertida en un hash que no permite recuperarla. Una sola cookie, un identificador firmado de este navegador, que caduca tras 30 días sin visitas. Sin cuenta, sin anuncios, sin scripts de terceros. Lo que el servidor conserva se guarda en una base de datos en la infraestructura de Cloudflare. Preguntas: contact@example.invalid.",
  aboutTermsTitle: "Condiciones",
  aboutTermsBody: "Distonic se ofrece tal cual, gratis, sin garantía de ningún tipo. La detección de tonalidad y el análisis pueden equivocarse; usa tus oídos. Eres responsable de lo que pegas y de tener derecho a usarlo. Nada de esto es asesoramiento legal. Publicar en la galería: confirmas que puedes compartir la hoja; Distonic guarda solo sus acordes, nombres de secciones, título y artista, en una página pública que cualquiera puede encontrar; una página se retira al avisar a contact@example.invalid — cada página de la galería lleva un enlace para denunciarla. Avisos de derechos de autor (DMCA): contact@example.invalid — hay un agente designado registrado en la Oficina de Derechos de Autor de EE. UU.",
  aboutPage: "Cómo funciona el análisis y sus límites (en inglés) →",
  donate: "Apoya a Distonic",
  aboutDonateTitle: "Gratis, y que siga así",
  aboutDonateBody: "Distonic es gratis, sin anuncios y sin cuentas, y sigue así gracias a quienes lo encuentran útil y deciden aportar. Si te ha ayudado a entender lo que pasa en una canción, puedes apoyarlo.",
  aboutPrivacyDonate: "Las donaciones se hacen en la propia página de Stripe, que se abre en otra pestaña; Distonic nunca recibe los datos de tu tarjeta.",
  landingBlurb: 'Gratis. Sin anuncios, sin cuenta. Tu hoja se analiza en este dispositivo; solo se sube cuando la compartes o la publicas.',
  fromOutside: "de fuera",
  renameHint: "Haz clic para renombrar",
  notesTooltip: "Todo lo que has escrito, en todas las canciones",
  aboutTooltip: "Qué es esto y qué pasa con lo que pegas",
  moreControls: "Más controles",
  nameThisSong: "Nombra esta canción",
  chordDetail: "Detalle del acorde",
  closeDetail: "Cerrar el panel de detalle",
  sectionNotePlaceholder: "Qué hace toda esta sección",
  home: "REPOSO",
  edgeOfKey: "LÍMITE DE LA TONALIDAD",
  howToRead: "Cómo leer la cinta",
  importTooltip: "Fusiona un archivo de biblioteca con este. Nada de aquí se reemplaza.",
  exportTooltip: "Guarda cada canción y nota en un archivo tuyo",
  libraryFile: "Archivo de biblioteca a importar",
  whereElse: "Dónde más ocurre este movimiento",
  yourSong: "tu canción",
  yourNotes: "Tus notas",
  notesExportTooltip: "Guarda cada nota como Markdown — la única copia de seguridad de esta aplicación",
  closeMoments: "Cerrar el panel de momentos",
  songKey: "Tonalidad de la canción",
  keyMap: "Mapa de tonalidades",
  editKeyHint: "Haz clic para fijar la tonalidad de esta sección a mano",

  show: "mostrar",
  verticalBlurb: "La canción avanza hacia abajo, con la altura en horizontal y la letra al lado. Va bien para canciones largas.",
  horizontalBlurb: "La canción avanza de izquierda a derecha en filas, con la altura en vertical. El movimiento de las fundamentales dibuja un contorno.",
  functionBlurb: "Tónica, subdominante, dominante, prestado. El mismo color significa la misma función en la tonalidad.",
  pitchBlurb: "Un color por nombre de nota, sin importar qué haga el acorde. Útil para detectar repeticiones.",
  keyDialBlurb: "El círculo de quintas en la esquina. Desactivado por defecto: la cinta ya lo dice.",
  momentsNone: "Nada fuera de lo común en esta canción.",

  about: 'Acerca de', save: 'Guardar',
  pasteYourOwnHint: 'Esto es un ejemplo analizado. Pega cualquier hoja de acordes para ver analizada tu propia canción.', demoBanner: 'Un ejemplo: pega tus propios acordes para ver tu canción.',
  persistQuota: 'Este navegador se ha quedado sin espacio: tu último cambio no se guardó. Libera espacio o exporta tu biblioteca, y vuelve a intentarlo.', persistUnavailable: 'Este navegador no permite que Distonic guarde datos: tu último cambio no se guardó. Revisa la configuración de datos del sitio o si estás en una ventana privada, y vuelve a intentarlo.', persistFull: 'La biblioteca está llena (5.000 canciones). Borra algunas, o exporta y empieza de nuevo.', persistRetry: 'reintentar', unreadableStored: 'Parte de lo que este navegador tenía guardado no se pudo leer. Se ha apartado, sin tocar: expórtalo para conservar una copia.',
  share: 'Compartir', shareTooltip: 'Copia un enlace corto a este análisis. La canción se guarda cifrada; la clave está solo en el enlace, después del #, que los navegadores nunca envían a ningún servidor.', shareCopied: 'enlace copiado', shareFailed: 'no se pudo copiar', shareTooLong: 'demasiado largo para un enlace', library: 'Biblioteca', notes: 'Notas', view: 'Vista',
  soundOn: 'Sonido', soundOff: 'Sin sonido', language: 'Idioma',
  close: 'Cerrar', cancel: 'Cancelar', back: 'Volver',
  layout: 'disposición', vertical: 'vertical', horizontal: 'horizontal',
  colour: 'color', byFunction: 'por función', byPitch: 'por altura',
  keyDial: 'círculo de quintas', fullScreen: 'Pantalla completa', leaveFullScreen: 'salir de pantalla completa',
  fullScreenTooltip: 'Ocupa toda la pantalla: letra más grande, sin controles, pantalla siempre encendida. Escape para salir.',
  mapView: 'Mapa', sheetView: 'Hoja',
  stackView: 'Pila', stackTooltip: 'Cada acorde como las notas que apila, sobre un teclado: las distancias entre ellas y lo que la tonalidad esperaba.', stackVoicing: 'disposición',
  mvHome: 'reposo', mvRaised7: '7.º elevado', mvBorrowed: 'prestado', mvRoot: 'fundamental', mvThird: 'tercera', mvFifth: 'quinta',
  mvOutside: 'fuera de la tonalidad · discontinua = la esperada', mvBands: 'bandas = tonos entre notas', mvKeyHint: 'pulsa una tecla para oírla',
  mvStackHint: 'el piano es el eje horizontal · una tecla por semitono', mvMapHint: 'pulsa un acorde para oírlo y encender sus teclas · se encienden todos los {chord}, el pulsado brilla', sheetFull: 'Altura completa', sheetHalf: 'Media altura', whyItWorks: 'Por qué funciona', scaleWord: 'escala', loopSection: 'Repetir sección', editNames: 'Editar título y artista', done: 'Listo', resizePanel: 'Cambiar el ancho del panel',
  sheetTooltip: 'La hoja tal como la pegaste, con los acordes coloreados según su función. Pulsa un acorde para leer sobre él.',
  mapTooltip: 'El análisis: cada acorde situado según lo que hace en la tonalidad.',
  moments: 'a destacar',
  pastePrompt: 'Pega una hoja de acordes', workedExample: 'un ejemplo analizado',
  analyse: "Analizar", noChords: 'no se encontraron acordes',
  key: 'tonalidad', section: 'sección', chord: 'acorde', chords: 'Acordes',
  rootNote: 'fundamental', inTheChord: 'en el acorde', whatItDoes: 'qué hace',
  scales: 'escalas', summary: 'resumen', setByYou: 'definido por ti',
  tooShort: 'demasiado corto para juzgar',
  tonic: 'tónica', subdominant: 'subdominante', dominant: 'dominante',
  borrowed: 'modal / prestado', chromatic: 'cromático',
  searchLibrary: 'buscar títulos y acordes…', unnamed: 'sin título',
  rename: 'Renombrar', importFile: 'Importar', exportFile: 'Exportar',
  proseNotTranslated: 'Las explicaciones todavía están en inglés en este idioma.',
  browse: 'Explorar', duplicate: 'Duplicar', deleteSong: 'Eliminar',
  aboutThisKey: 'Sobre esta tonalidad', hoverToHear: 'pasa el ratón por un acorde para oírlo', play: 'Reproducir',
  bpmPill: '{bpm} bpm', tempoLabel: 'Tempo', moreControlsFull: 'Más: transporte, cejilla, repetición',
  clickChordForTheory: 'haz clic en un acorde para ver teoría, escala y posiciones',
  captionThisSong: 'esta canción', captionTheTrick: 'el recurso',
  captionInThisSong: 'en esta canción', captionPractiseNext: 'qué practicar',
  hearAgainst: 'oír {chord} frente a {tonic}',
  tabChord: 'Acorde', tabScale: 'Escala', tabGuitar: 'Guitarra', tuning: 'Afinación',
  chordScaleColon: 'escala de acorde:',
  dismiss: 'Descartar', sectionInKey: 'en {key}',
  elsewhere: 'este movimiento aparece en otras {n} canciones — verlas',
}

const pt: Chrome = {
  sharePublishConfirm: 'Entendo que esta progressão será pública',
  transpose: 'Transpor', transposeDown: 'Descer um semitom', transposeUp: 'Subir um semitom', transposeReset: 'Voltar ao original', capo: 'Capotraste', soundsIn: 'soa em {key}', shapesIn: 'posições em {key}', shapeLabel: 'Posição com capotraste na {capo}ª casa: {chord}',
  loopPlay: 'Tocar {section}', loopStop: 'Parar', loopRepeat: 'Repetir', loopTempo: 'Andamento', loopTooltip: 'Toca os acordes desta seção, um compasso para cada, no andamento escolhido. Repetir toca em loop.',
  songActionsFor: 'Ações para {title}',
  mySongs: 'Minhas músicas',
  chordsInKey: 'Acordes desta tonalidade', more: 'mais',
  tagline: 'Entenda os acordes de uma música — e saiba o que praticar em seguida.', landingExample: 'um exemplo comentado', landingWhatYouGet: 'É isto que você recebe: a tonalidade no topo, cada acorde posicionado pela fundamental e colorido pela função, e em destaque os que vêm de fora da tonalidade.', noChordsFound: 'nenhum acorde encontrado', noChordsFoundBody: 'Nada do que foi colado foi reconhecido como acorde. As linhas de acordes precisam ficar acima da letra, ou use colchetes ChordPro, como [Am]. Tablatura e partitura não são lidas.',
  keyManual: 'Tonalidade manual', keyDetected: 'Tonalidade detectada', keySection: 'Tonalidade aqui', keyAlternative: 'Possível leitura alternativa: {key}', keyGap: 'vantagem sobre a segunda', keyPtsOver: '{pts} pts acima de {key}', keyRunnersUp: 'alternativas', keyBackToDetected: 'Voltar à detectada ({key})', keyFingerprintMatched: 'assinatura do modo confirmada', keyFingerprintMissed: 'assinatura do modo testada, não confirmada', keyFingerprintUntested: 'nenhum acorde tem esta fundamental, então a assinatura do modo não foi testada', keyContradicted: 'um V maior contradiz um modo com v menor',
  newSong: 'Nova música', menu: 'Menu', editChords: 'Editar acordes', keepInLibrary: 'Guardar na biblioteca', songNotes: 'Notas da música', saveVersion: 'Salvar versão', allNotes: 'Todas as notas', display: 'Exibição', savedHere: 'Salvo neste navegador', notSaved: 'Não salvo', saving: 'Salvando…', correctKey: 'Corrigir a tonalidade…', sound: 'Som', soundTooltipOn: 'O som está ligado: clique num acorde ou pressione P. Clique para silenciar.', soundTooltipOff: 'O som está desligado. Clique para ouvir os acordes.', songMenu: 'Música',
  galleryExisting: 'Esta progressão já está na galeria:', 
  learn: 'Aprender',
  gallery: 'Explorar músicas', galleryTooltip: 'Músicas que outros publicaram, pelos acordes: a tonalidade e o mapa, sem letra.', browseInvite: 'Ou explore as músicas que outros publicaram.',
  sharePrivate: 'link privado', sharePrivateSub: 'acordes + letra · qualquer pessoa com o link pode abrir', shareVideo: 'vídeo + link', shareVideoSub: 'o voo de acordes como reel, com som · feito neste dispositivo', shareVideoMaking: 'criando o vídeo… {pct} %', shareVideoReady: 'compartilhar o vídeo', shareVideoReadySub: '{seconds} s · MP4 · o link vai junto', shareVideoSaved: 'vídeo salvo · link copiado', shareVideoUnsupported: 'este navegador não consegue criar vídeos', shareVideoFailed: 'não foi possível criar o vídeo', shareVideoCancel: 'cancelar', sharePublish: 'link público', sharePublishSub: 'só a progressão de acordes', sharePublishConsent: 'Publicar torna esta progressão pública: acordes, nomes das seções, título e artista, numa página que qualquer pessoa pode encontrar. A letra nunca é enviada.',
  
  shareDialogTitle: 'Compartilhar', shareTitleLabel: 'Título', shareArtistLabel: 'Artista (opcional)', sharePublishButton: 'publicar', sharePublishing: 'publicando…', sharePublished: 'Publicado. Qualquer pessoa pode encontrar em', copyLink: 'copiar link', galleryReasonTitle: 'O título parece um endereço da web ou uma linha de acordes.', galleryReasonArtist: 'O nome do artista parece um endereço da web ou uma linha de acordes.', galleryReasonChords: 'Uma linha que não é de acordes foi recusada, ou há poucos acordes para publicar.', galleryReasonQuota: 'Você já atingiu o limite de publicações de hoje.', galleryReasonNetwork: 'Não foi possível conectar ao distonic.app.', 
  aboutThisSong: "esta música",

  layerChordHint: "Só o acorde",
  layerScaleHint: "O acorde e a escala para tocar sobre ele",
  layerKeyHint: "Só {key}, ao longo do braço",

  shapes: "posições",
  noteOnChord: "+ nota sobre este acorde",
  noteOnSection: "+ nota sobre",
  legendChord: "acorde",
  legendScale: "escala",
  legendKey: "tonalidade",
  legendRoot: "fundamental",
  legendChordTone: "nota do acorde",
  legendNonKey: "fora da tonalidade",
  exportLabel: "Exportar",
  importLabel: "Importar",

  tooLong: "Essa cifra é longa demais para analisar. Reduza para cerca de 200.000 caracteres.",
  forgetAll: "Apagar todas as músicas salvas",
  forgetAllConfirm: "Isto apaga todas as músicas e notas salvas neste navegador. Não pode ser desfeito.",
  libraryHeading: "Suas músicas",
  libraryEmpty: "Nada ainda. Cada cifra que você analisa fica guardada aqui.",
  libraryNoMatch: "Nada corresponde a “{q}”.",
  libraryVersions: "{n} versões",
  librarySection: "Arquivo da biblioteca",
  syncSection: "Sincronização",
  syncStatusOn: "Ativa neste navegador",
  syncLocalOnly: "Esta biblioteca fica só neste navegador.",
  syncSoon: "Em desenvolvimento",
  syncSoonBlurb: "A sincronização entre navegadores está a caminho. Por enquanto, esta biblioteca fica só neste navegador.",
  syncTurnOn: "Ativar a sincronização",
  syncSynced: "Sincronizado.",
  syncSyncing: "Sincronizando…",
  syncNotSynced: "Não sincronizado — vai tentar de novo. Sua biblioteca aqui está segura.",
  syncOffline: "Sem conexão — vai tentar de novo. Sua biblioteca aqui está segura.",
  syncLapsed: "A sincronização expirou. Sua biblioteca aqui está segura; renove para continuar sincronizando.",
  syncConflictKey: "A chave deste navegador não abre a cópia sincronizada. Desative e reative a sincronização.",
  syncConflictOther: "Não foi possível sincronizar — tente de novo.",
  syncNow: "sincronizar agora",
  syncTurnOff: "desativar a sincronização",
  keptHere: "As músicas que você analisa ficam salvas neste navegador para você voltar a elas.",

  chordNames: "nomes dos acordes",
  chordLetters: "Letras",
  chordSolfege: "Dó Ré Mi",
  chordLettersBlurb: "A, Am7, F#m7b5 — como as cifras são escritas em todo lugar.",
  chordSolfegeBlurb: "Lá, Lám7, Fá#m7b5 — como são ditos neste idioma.",

  moreDetail: "mais",
  lessDetail: "menos",

  clearSheet: "Limpar",
  staysHere: "fica neste navegador — nada é enviado",
  backToSong: "Voltar à música",

  hereLabel: "aqui",
  inThisSection: "nesta seção",
  songKeyIs: "tonalidade da música",

  betaTooltip: "Versão inicial — a análise acerta com frequência e às vezes erra com toda a confiança. Avise quando isso acontecer.",
  languageTooltip: "Escolha o idioma da interface e das explicações",

  reportWrong: "errado?",
  reportTooltip: "Avise que esta tonalidade está errada",
  reportDialog: "Relatar tonalidade incorreta",
  reportQuestion: "Qual deveria ser?",
  reportHint: "Um nome, se você souber, ou apenas o que soa errado. Os dois ajudam.",
  reportPlaceholder: "Sol maior — começa e termina em Sol",
  reportPayloadLabel: "o que você enviaria",
  reportChordsOnly: "Só acordes — a letra da sua cifra não está aqui, e esta página não envia nada sozinha. Copie e envie como preferir.",
  reportCopy: "copiar relatório",
  reportEmail: "abrir no e-mail",
  reportSend: "enviar para distonic.app",
  reportSent: "enviado", reportSending: "enviando…", reportRetry: "tentar de novo", reportFailed: "Não foi enviado: talvez você esteja sem conexão, ou o distonic.app recusou. Sua correção continua aqui; tente de novo, ou copie o relatório.", reportSheetTooBig: "Enviado sem a cifra, que é longa demais para anexar. Os acordes e sua correção foram enviados.",
  reportWithSheet: "Enviar esta cifra com o relatório",
  reportWithSheetHint: 'Ao apertar enviar, os símbolos de acordes e sua correção são enviados. A cifra em si só é enviada com esta caixa marcada.',
  reportCopied: "copiado",
  reportField: "Qual deveria ser a tonalidade",

  labelOutsideKey: "fora da tonalidade",

  chordsOfMode: "acordes do modo {mode}",
  usedHere: ", nesta música",
  notUsedHere: ", não usado aqui",
  inTheKey: "na tonalidade",
  relSecondaryDominant: "Dominante secundária",
  relModalInterchange: "Empréstimo modal",
  relChromaticMediant: "Mediante cromática",
  relMinorDominant: "A dominante do tom menor",
  relTritoneSub: "Substituição de trítono",
  relDiatonic: "Diatônico",
  relUnknown: "Não classificado",
  labelIs: "é",
  labelDegree: "grau",
  labelTension: "tensão",
  labelTonicises: "toniciza",
  labelYourNote: "sua nota",
  degreeOf: "{degree} de {key}",

  keyboardRef: "Referência do teclado",
  noThirdHint: "Este acorde não tem terça, então nada nele indica maior ou menor. O grau vem da tonalidade.",

  aboutTitle: "Sobre o Distonic",
  aboutIntro: "Entenda os acordes de uma música — e saiba o que praticar em seguida. Cole uma cifra e o Distonic mostra o que acontece nela: a tonalidade, a função de cada acorde, as posições no braço e por que os acordes mais interessantes funcionam.",
  aboutHostTitle: "Você traz a música. Nós não hospedamos nenhuma.",
  aboutHostBody1: 'O Distonic não vem com músicas, letras nem cifras. O que você pode explorar é o que outras pessoas publicaram: só acordes. Toda cifra analisada é uma que você mesmo colou, de onde já a tinha.',
  aboutAffilTitle: "Independente e sem afiliação.",
  aboutAffilBody: "O Distonic não tem ligação com nenhum site de cifras ou tablaturas, editora ou detentor de direitos, e não cria links para eles, nem baixa ou busca conteúdo de nenhum deles.",
  aboutPrivacyTitle: "Privacidade",
  aboutPrivacyBody: "Sua cifra é analisada neste dispositivo e salva neste navegador: suas músicas e notas ficam no armazenamento dele, e você pode exportá-las ou apagá-las quando quiser. O texto da cifra só é enviado quando você decide compartilhá-la ou anexá-la a um relatório. Publicar torna pública a progressão selecionada. Também coletamos métricas de análise limitadas e registros de requisições. Em detalhe: a página só pode se comunicar com o distonic.app, e com mais nenhum site (sua política de segurança é connect-src ’self’). POST /telemetry, a cada análise: um perfil da cifra — quantos acordes, seções e linhas, o formato, o idioma, a tonalidade detectada e com que confiança, quanto cada etapa demorou — nunca o texto, e o servidor recusa qualquer envio que o contenha. POST /report, só quando você aperta enviar no diálogo de corrigir a tonalidade: os símbolos de acordes e sua correção, e a cifra só se marcar “enviar esta cifra com o relatório”; o relatório fica guardado, criptografado, por 90 dias. /s, links privados: a cifra é enviada criptografada com uma chave que existe só no próprio link, depois do #, que os navegadores nunca enviam a servidor nenhum; qualquer pessoa com o link pode abri-lo; a cifra é apagada após 90 dias sem ser aberta. /g, publicar: os acordes, nomes das seções, título e artista que você escolheu vão para uma página pública que qualquer pessoa pode encontrar e que os buscadores podem indexar; nunca a letra. /api/gallery, quando você publica ou atualiza pelo diálogo de Salvar ou Compartilhar: os mesmos acordes, nomes das seções, título e artista que /g; o servidor devolve uma única vez uma chave de edição, guardada só neste navegador, que é o que permite a este navegador atualizar ou retirar essa página depois. /api/artists e /api/songs, enquanto você digita um título ou um artista: as letras digitadas até ali, para sugerir nomes; não são registradas. /api/votes: um joinha para cima ou para baixo numa música publicada, contado contra um hash do identificador deste navegador que não pode ser revertido. /api/feedback: só se você escrever depois de um joinha para baixo, seu comentário, com a página a que se refere, para lermos; nunca é publicado. /api/requests: o título e o artista de uma música que você pede que alguém publique. /api/home: os números da galeria na página inicial. POST /telemetry também leva alguns eventos de uso — que você salvou, publicou, remixou, votou ou apertou um botão de compartilhar —, cada um um nome de uma lista fixa, sem título, sem texto e sem identificador. POST /errors, quando a página encontra um erro: o tipo (TypeError…), em que ponto do código do app aconteceu (nome do arquivo, linha e coluna), a versão e o tipo de página (/g/:id, nunca o identificador) — nunca a mensagem do erro, que pode conter o que você colou, nem nenhum endereço; contado por dia, guardado por 90 dias, no máximo três por carregamento de página. O servidor guarda, por um ano, um registro de requisições: hora, caminho, família do navegador, país e cidade informados pela Cloudflare, e um hash do endereço, que não permite recuperá-lo. Um único cookie, um identificador assinado deste navegador, expira após 30 dias sem visitas. Sem conta, sem anúncios, sem scripts de terceiros. O que o servidor guarda fica num banco de dados na infraestrutura da Cloudflare. Dúvidas: contact@example.invalid.",
  aboutTermsTitle: "Termos",
  aboutTermsBody: "O Distonic é oferecido como está, gratuitamente, sem garantia de qualquer tipo. A detecção de tonalidade e a análise podem errar; use seus ouvidos. Você é responsável pelo que cola e por ter o direito de usá-lo. Nada aqui é aconselhamento jurídico. Publicar na galeria: você confirma que pode compartilhar a cifra; o Distonic guarda só os acordes, nomes das seções, título e artista, numa página pública que qualquer pessoa pode encontrar; uma página é removida mediante aviso para contact@example.invalid — toda página da galeria traz um link para denunciar. Avisos de direitos autorais (DMCA): contact@example.invalid — há um agente designado registrado no US Copyright Office.",
  aboutPage: "Como a análise funciona e seus limites (em inglês) →",
  donate: "Apoie o Distonic",
  aboutDonateTitle: "Gratuito, e para continuar assim",
  aboutDonateBody: "O Distonic é gratuito, sem anúncios e sem cadastro, e continua assim graças a quem acha o app útil e dá uma força. Se ele já ajudou você a entender o que acontece numa música, você pode apoiar o projeto.",
  aboutPrivacyDonate: "As doações são feitas na própria página da Stripe, que abre em outra aba; o Distonic não recebe nenhum dado do seu cartão.",
  landingBlurb: 'Grátis. Sem anúncios, sem conta. Sua cifra é analisada neste dispositivo; só é enviada quando você a compartilha ou publica.',
  fromOutside: "de fora",
  renameHint: "Clique para renomear",
  notesTooltip: "Tudo o que você escreveu, em todas as músicas",
  aboutTooltip: "O que é isto e o que acontece com o que você cola",
  moreControls: "Mais controles",
  nameThisSong: "Dê um nome a esta música",
  chordDetail: "Detalhe do acorde",
  closeDetail: "Fechar o painel de detalhe",
  sectionNotePlaceholder: "O que esta seção inteira faz",
  home: "TÔNICA",
  edgeOfKey: "BORDA DA TONALIDADE",
  howToRead: "Como ler a faixa",
  importTooltip: "Mescla um arquivo de biblioteca com este. Nada aqui é substituído.",
  exportTooltip: "Salva cada música e nota em um arquivo seu",
  libraryFile: "Arquivo de biblioteca para importar",
  whereElse: "Onde mais esse movimento acontece",
  yourSong: "sua música",
  yourNotes: "Suas notas",
  notesExportTooltip: "Salva cada nota como Markdown — o único backup deste aplicativo",
  closeMoments: "Fechar o painel de momentos",
  songKey: "Tonalidade da música",
  keyMap: "Mapa de tonalidades",
  editKeyHint: "Clique para definir a tonalidade desta seção à mão",

  show: "mostrar",
  verticalBlurb: "A música desce pela página, a altura na horizontal, a letra ao lado. Ideal para músicas longas.",
  horizontalBlurb: "A música corre da esquerda para a direita em linhas, a altura na lateral. O movimento das fundamentais vira um contorno.",
  functionBlurb: "Tônica, subdominante, dominante, emprestado. A mesma cor significa a mesma função na tonalidade.",
  pitchBlurb: "Uma cor para cada nota, seja qual for a função do acorde. Útil para perceber repetições.",
  keyDialBlurb: "O ciclo das quintas no canto. Desligado por padrão — a faixa já mostra isso.",
  momentsNone: "Nada fora do comum nesta música.",

  about: 'Sobre', save: 'Salvar',
  pasteYourOwnHint: 'Este é um exemplo. Cole qualquer cifra para ver a análise da sua música.', demoBanner: 'Um exemplo: cole seus próprios acordes para ver a sua música.',
  persistQuota: 'Este navegador está sem espaço: sua última alteração não foi salva. Libere espaço ou exporte sua biblioteca e tente de novo.', persistUnavailable: 'Este navegador não permite que o Distonic salve: sua última alteração não foi salva. Verifique as configurações de dados do site ou se você está numa janela anônima e tente de novo.', persistFull: 'A biblioteca está cheia (5.000 músicas). Apague algumas, ou exporte e recomece.', persistRetry: 'tentar de novo', unreadableStored: 'Parte do que este navegador tinha salvo não pôde ser lida. Foi posta de lado, sem alteração: exporte para guardar uma cópia.',
  share: 'Compartilhar', shareTooltip: 'Copie um link curto para esta análise. A música fica guardada criptografada; a chave está só no link, depois do #, que os navegadores nunca enviam a servidor nenhum.', shareCopied: 'link copiado', shareFailed: 'não foi possível copiar', shareTooLong: 'longa demais para um link', library: 'Biblioteca', notes: 'Notas', view: 'Exibição',
  soundOn: 'Som ligado', soundOff: 'Som desligado', language: 'Idioma',
  close: 'Fechar', cancel: 'Cancelar', back: 'Voltar',
  layout: 'disposição', vertical: 'vertical', horizontal: 'horizontal',
  colour: 'cor', byFunction: 'por função', byPitch: 'por altura',
  keyDial: 'ciclo das quintas', fullScreen: 'Tela cheia', leaveFullScreen: 'sair da tela cheia',
  fullScreenTooltip: 'Ocupa a tela inteira: texto maior, sem controles, tela sempre acesa. Esc para sair.',
  mapView: 'Mapa', sheetView: 'Cifra',
  stackView: 'Pilha', stackTooltip: 'Cada acorde como as notas que empilha, num teclado: as distâncias entre elas e o que a tonalidade esperava.', stackVoicing: 'disposição',
  mvHome: 'repouso', mvRaised7: '7º elevado', mvBorrowed: 'emprestado', mvRoot: 'fundamental', mvThird: 'terça', mvFifth: 'quinta',
  mvOutside: 'fora da tonalidade · tracejado = a esperada', mvBands: 'faixas = tons entre as notas', mvKeyHint: 'clique numa tecla para ouvir',
  mvStackHint: 'o piano é o eixo horizontal · uma tecla por semitom', mvMapHint: 'clique num acorde para ouvir e acender as teclas · todos os {chord} acendem, o clicado brilha', sheetFull: 'Altura total', sheetHalf: 'Meia altura', whyItWorks: 'Por que funciona', scaleWord: 'escala', loopSection: 'Repetir secção', editNames: 'Editar título e artista', done: 'Concluído', resizePanel: 'Ajustar a largura do painel',
  sheetTooltip: 'A cifra como você colou, com os acordes coloridos pela função. Clique num acorde para ler sobre ele.',
  mapTooltip: 'A análise: cada acorde posicionado pelo que faz na tonalidade.',
  moments: 'vale uma olhada',
  pastePrompt: 'Cole uma cifra', workedExample: 'um exemplo comentado',
  analyse: "Analisar", noChords: 'nenhum acorde encontrado',
  key: 'tonalidade', section: 'seção', chord: 'acorde', chords: 'Acordes',
  rootNote: 'fundamental', inTheChord: 'no acorde', whatItDoes: 'o que faz',
  scales: 'escalas', summary: 'resumo', setByYou: 'definido por você',
  tooShort: 'curto demais para julgar',
  tonic: 'tônica', subdominant: 'subdominante', dominant: 'dominante',
  borrowed: 'modal / emprestado', chromatic: 'cromático',
  searchLibrary: 'buscar títulos e acordes…', unnamed: 'sem título',
  rename: 'Renomear', importFile: 'Importar', exportFile: 'Exportar',
  proseNotTranslated: 'As explicações ainda estão em inglês neste idioma.',
  browse: 'Explorar', duplicate: 'Duplicar', deleteSong: 'Excluir',
  aboutThisKey: 'Sobre esta tonalidade', hoverToHear: 'passe o mouse num acorde para ouvi-lo', play: 'Tocar',
  bpmPill: '{bpm} bpm', tempoLabel: 'Andamento', moreControlsFull: 'Mais: transposição, capotraste, repetição',
  clickChordForTheory: 'clique num acorde para ver teoria, escala e posições',
  captionThisSong: 'esta música', captionTheTrick: 'o truque',
  captionInThisSong: 'nesta música', captionPractiseNext: 'para praticar a seguir',
  hearAgainst: 'ouvir {chord} sobre {tonic}',
  tabChord: 'Acorde', tabScale: 'Escala', tabGuitar: 'Violão', tuning: 'Afinação',
  chordScaleColon: 'escala de acorde:',
  dismiss: 'Dispensar', sectionInKey: 'em {key}',
  elsewhere: 'este movimento aparece em outras {n} músicas — ver quais',
}

const fr: Chrome = {
  sharePublishConfirm: 'Je comprends que cette grille sera publique',
  transpose: 'Transposer', transposeDown: 'Un demi-ton plus bas', transposeUp: 'Un demi-ton plus haut', transposeReset: "Revenir à l’original", capo: 'Capo', soundsIn: 'sonne en {key}', shapesIn: 'positions en {key}', shapeLabel: 'Position avec capo {capo} : {chord}',
  loopPlay: 'Jouer {section}', loopStop: 'Arrêter', loopRepeat: 'Répéter', loopTempo: 'Tempo', loopTooltip: 'Joue les accords de cette section, une mesure chacun, au tempo choisi. Répéter la fait tourner en boucle.',
  songActionsFor: 'Actions pour {title}',
  mySongs: 'Mes morceaux',
  chordsInKey: 'Accords de cette tonalité', more: 'plus',
  tagline: "Comprendre les accords d’un morceau — et savoir quoi travailler ensuite.", landingExample: 'un exemple commenté', landingWhatYouGet: "Voici ce que vous obtenez : la tonalité en haut, chaque accord placé selon sa fondamentale et coloré selon son rôle, et les accords étrangers à la tonalité signalés.", noChordsFound: 'aucun accord trouvé', noChordsFoundBody: "Aucun accord n’a été reconnu dans ce que vous avez collé. Placez chaque ligne d’accords au-dessus de ses paroles, ou utilisez les crochets ChordPro, comme [Am]. Les tablatures et les partitions ne sont pas lues.",
  keyManual: 'Tonalité manuelle', keyDetected: 'Tonalité détectée', keySection: 'Tonalité ici', keyAlternative: 'Lecture alternative possible : {key}', keyGap: 'écart avec la deuxième', keyPtsOver: '{pts} pts devant {key}', keyRunnersUp: 'autres candidates', keyBackToDetected: 'Revenir à la détectée ({key})', keyFingerprintMatched: 'empreinte reconnue', keyFingerprintMissed: 'empreinte testée, non reconnue', keyFingerprintUntested: "aucun accord n’a cette fondamentale, l’empreinte n’a donc pas été testée", keyContradicted: 'un V majeur contredit un mode à v mineur',
  newSong: 'Nouveau morceau', menu: 'Menu', editChords: 'Modifier les accords', keepInLibrary: 'Garder dans la bibliothèque', songNotes: 'Notes du morceau', saveVersion: 'Enregistrer une version', allNotes: 'Toutes les notes', display: 'Affichage', savedHere: 'Enregistré dans ce navigateur', notSaved: 'Non enregistré', saving: 'Enregistrement…', correctKey: 'Corriger la tonalité…', sound: 'Son', soundTooltipOn: 'Le son est activé : cliquez sur un accord ou appuyez sur P. Cliquez pour couper.', soundTooltipOff: 'Le son est coupé. Cliquez pour entendre les accords.', songMenu: 'Morceau',
  galleryExisting: 'Cette grille est déjà dans la galerie :', 
  learn: 'Apprendre',
  gallery: 'Parcourir les morceaux', galleryTooltip: "Les morceaux publiés par d’autres, par leurs accords : la tonalité et la carte, sans paroles.", browseInvite: "Ou parcourez les morceaux publiés par d’autres.",
  sharePrivate: 'lien privé', sharePrivateSub: "accords + paroles · toute personne ayant le lien peut l’ouvrir", shareVideo: 'vidéo + lien', shareVideoSub: "le vol d’accords en reel, avec le son · fait sur cet appareil", shareVideoMaking: 'création de la vidéo… {pct} %', shareVideoReady: 'partager la vidéo', shareVideoReadySub: '{seconds} s · MP4 · le lien l’accompagne', shareVideoSaved: 'vidéo enregistrée · lien copié', shareVideoUnsupported: 'ce navigateur ne peut pas créer de vidéo', shareVideoFailed: 'impossible de créer la vidéo', shareVideoCancel: 'annuler', sharePublish: 'lien public', sharePublishSub: "progression d’accords seulement", sharePublishConsent: "Publier rend cette grille publique : accords, noms de sections, titre et artiste, sur une page que n’importe qui peut trouver. Les paroles ne sont jamais envoyées.",
  
  shareDialogTitle: 'Partager', shareTitleLabel: 'Titre', shareArtistLabel: 'Artiste (facultatif)', sharePublishButton: 'publier', sharePublishing: 'publication…', sharePublished: "Publié. N’importe qui peut le trouver à", copyLink: 'copier le lien', galleryReasonTitle: "Le titre ressemble à une adresse web ou à une ligne d’accords.", galleryReasonArtist: "L’artiste ressemble à une adresse web ou à une ligne d’accords.", galleryReasonChords: "Une ligne qui ne contient pas que des accords a été refusée, ou il y a trop peu d’accords pour publier.", galleryReasonQuota: "Limite de publication atteinte pour aujourd’hui.", galleryReasonNetwork: 'Impossible de joindre distonic.app.', 
  aboutThisSong: "ce morceau",

  layerChordHint: "L’accord seul",
  layerScaleHint: "L’accord et la gamme à jouer dessus",
  layerKeyHint: "Uniquement {key}, sur tout le manche",

  shapes: "positions",
  noteOnChord: "+ note sur cet accord",
  noteOnSection: "+ note sur",
  legendChord: "accord",
  legendScale: "gamme",
  legendKey: "tonalité",
  legendRoot: "fondamentale",
  legendChordTone: "note de l’accord",
  legendNonKey: "hors tonalité",
  exportLabel: "Exporter",
  importLabel: "Importer",

  tooLong: "Cette grille est trop longue à analyser. Réduisez-la à environ 200 000 caractères.",
  forgetAll: "Supprimer tous les morceaux enregistrés",
  forgetAllConfirm: "Ceci supprime tous les morceaux et notes enregistrés dans ce navigateur. C’est irréversible.",
  libraryHeading: "Vos morceaux",
  libraryEmpty: "Rien pour l’instant. Chaque grille analysée est gardée ici.",
  libraryNoMatch: "Rien ne correspond à « {q} ».",
  libraryVersions: "{n} versions",
  librarySection: "Fichier de bibliothèque",
  syncSection: "Synchronisation",
  syncStatusOn: "Active dans ce navigateur",
  syncLocalOnly: "Cette bibliothèque n’existe que dans ce navigateur.",
  syncSoon: "En développement",
  syncSoonBlurb: "La synchronisation entre vos navigateurs arrive bientôt. Pour l’instant, cette bibliothèque n’existe que dans ce navigateur.",
  syncTurnOn: "Activer la synchronisation",
  syncSynced: "Synchronisé.",
  syncSyncing: "Synchronisation…",
  syncNotSynced: "Non synchronisé — nouvelle tentative sous peu. La bibliothèque de ce navigateur ne risque rien.",
  syncOffline: "Hors ligne — nouvelle tentative sous peu. La bibliothèque de ce navigateur ne risque rien.",
  syncLapsed: "La synchronisation a expiré. La bibliothèque de ce navigateur ne risque rien ; renouvelez pour continuer à synchroniser.",
  syncConflictKey: "La clé de ce navigateur n’ouvre pas la copie synchronisée. Désactivez puis réactivez la synchronisation.",
  syncConflictOther: "Synchronisation impossible — réessayez.",
  syncNow: "synchroniser maintenant",
  syncTurnOff: "désactiver la synchronisation",
  keptHere: "Les morceaux que vous analysez sont conservés dans ce navigateur pour que vous puissiez y revenir.",

  chordNames: "noms des accords",
  chordLetters: "Lettres",
  chordSolfege: "Do Ré Mi",
  chordLettersBlurb: "A, Am7, F#m7b5 — la notation des grilles d’accords dans le monde entier.",
  chordSolfegeBlurb: "La, Lam7, Fa#m7b5 — comme on les dit dans cette langue.",

  moreDetail: "plus",
  lessDetail: "moins",

  clearSheet: "Effacer",
  staysHere: "reste dans ce navigateur — rien n’est envoyé",
  backToSong: "Revenir au morceau",

  hereLabel: "ici",
  inThisSection: "dans cette section",
  songKeyIs: "tonalité du morceau",

  betaTooltip: "Version préliminaire — l’analyse a souvent raison et se trompe parfois avec assurance. Dites-le-nous quand c’est le cas.",
  languageTooltip: "Choisissez la langue de l’interface et des explications",

  reportWrong: "faux ?",
  reportTooltip: "Dites-nous que cette tonalité est fausse",
  reportDialog: "Signaler une tonalité incorrecte",
  reportQuestion: "Quelle devrait-elle être ?",
  reportHint: "Un nom si vous en connaissez un, ou simplement ce qui sonne faux. Les deux sont utiles.",
  reportPlaceholder: "Sol majeur — ça commence et finit sur Sol",
  reportPayloadLabel: "ce que vous enverriez",
  reportChordsOnly: "Accords seulement — les paroles de votre grille n’y figurent pas, et cette page n’envoie rien d’elle-même. Copiez-le et envoyez-le comme vous voulez.",
  reportCopy: "copier le rapport",
  reportEmail: "ouvrir dans le courrier",
  reportSend: "envoyer à distonic.app",
  reportSent: "envoyé", reportSending: "envoi…", reportRetry: "réessayer", reportFailed: "L’envoi a échoué : vous êtes peut-être hors ligne, ou distonic.app l’a refusé. Votre correction est conservée ; réessayez, ou copiez le signalement.", reportSheetTooBig: "Envoyé sans la grille : elle est trop longue pour être jointe. Les accords et votre correction sont partis.",
  reportWithSheet: "Envoyer cette grille avec le signalement",
  reportWithSheetHint: "Le bouton d’envoi transmet les symboles d’accords et votre correction. La grille elle-même n’est jointe que si cette case est cochée.",
  reportCopied: "copié",
  reportField: "Quelle devrait être la tonalité",

  labelOutsideKey: "hors tonalité",

  chordsOfMode: "accords du mode {mode}",
  usedHere: ", dans ce morceau",
  notUsedHere: ", non utilisé ici",
  inTheKey: "dans la tonalité",
  relSecondaryDominant: "Dominante secondaire",
  relModalInterchange: "Emprunt modal",
  relChromaticMediant: "Médiante chromatique",
  relMinorDominant: "La dominante du ton mineur",
  relTritoneSub: "Substitution tritonique",
  relDiatonic: "Diatonique",
  relUnknown: "Non classé",
  labelIs: "est",
  labelDegree: "degré",
  labelTension: "tension",
  labelTonicises: "tonicise",
  labelYourNote: "votre note",
  degreeOf: "{degree} de {key}",

  keyboardRef: "Référence clavier",
  noThirdHint: "Cet accord n’a pas de tierce : rien n’y indique s’il est majeur ou mineur. Le chiffrage vient de la tonalité.",

  aboutTitle: "À propos de Distonic",
  aboutIntro: "Comprendre les accords d’un morceau — et savoir quoi travailler ensuite. Collez une grille d’accords et Distonic vous dit ce qu’elle fait : la tonalité, le rôle de chaque accord à l’intérieur, les positions sur le manche, et ce qui fait l’effet des accords les plus intéressants.",
  aboutHostTitle: "Vous apportez la musique. Nous n’en hébergeons aucune.",
  aboutHostBody1: "Distonic n’est livré avec aucun morceau, aucune parole, aucune grille. Ce que vous pouvez parcourir, ce sont les grilles publiées par d’autres : des accords seulement. Toute grille analysée est une grille que vous avez collée vous-même, depuis l’endroit où vous l’aviez déjà.",
  aboutAffilTitle: "Indépendant, sans affiliation.",
  aboutAffilBody: "Distonic n’est lié à aucun site d’accords ou de tablatures, à aucun éditeur ni ayant droit, ne renvoie vers aucun d’eux, et n’en télécharge ni n’en récupère aucun contenu.",
  aboutPrivacyTitle: "Confidentialité",
  aboutPrivacyBody: "Votre grille est analysée sur cet appareil et enregistrée dans ce navigateur : vos morceaux et vos notes sont conservés dans son stockage, et vous pouvez les exporter ou les supprimer à tout moment. Le texte de la grille n’est envoyé que lorsque vous choisissez de la partager ou de la joindre à un signalement. Publier rend la grille sélectionnée publique. Nous collectons aussi des métriques d’analyse limitées et des journaux de requêtes. En détail : la page peut parler à distonic.app et à aucun autre site (sa politique de sécurité est connect-src ’self’). POST /telemetry, à chaque analyse : un profil de la grille — combien d’accords, de sections et de lignes, le format, la langue, la tonalité détectée et avec quelle confiance, la durée de chaque étape — jamais le texte, et le serveur refuse tout corps qui en contient. POST /report, seulement quand vous appuyez sur envoyer dans la fenêtre de correction de la tonalité : les symboles d’accords et votre correction, et la grille seulement si vous cochez « envoyer cette grille avec le signalement » ; conservée chiffrée 90 jours. /s, liens privés : la grille est envoyée chiffrée avec une clé qui n’existe que dans le lien, après le #, que les navigateurs n’envoient jamais à aucun serveur ; toute personne ayant le lien peut l’ouvrir ; supprimée après 90 jours sans ouverture. /g, publier : les accords, noms de sections, titre et artiste que vous avez choisis vont sur une page publique que n’importe qui peut trouver et que les moteurs de recherche peuvent indexer ; jamais de paroles. /api/gallery, quand vous publiez ou mettez à jour depuis la fenêtre Enregistrer ou Partager : les mêmes accords, noms de sections, titre et artiste que /g ; le serveur renvoie une seule fois une clé de modification, gardée uniquement dans ce navigateur, qui permet ensuite à ce navigateur de mettre à jour ou de retirer cette page. /api/artists et /api/songs, pendant que vous tapez un titre ou un artiste : les lettres tapées jusque-là, pour proposer des noms ; rien n’est enregistré. /api/votes : un pouce levé ou baissé sur un morceau publié, compté contre une empreinte de l’identifiant de ce navigateur qu’on ne peut pas retrouver. /api/feedback : seulement si vous en écrivez un après un pouce baissé, votre commentaire, avec la page qu’il concerne, pour que nous le lisions ; il n’est jamais publié. /api/requests : le titre et l’artiste d’un morceau que vous demandez à quelqu’un de publier. /api/home : les chiffres de la galerie sur la page d’accueil. POST /telemetry transmet aussi quelques événements d’usage — que vous avez enregistré, publié, remixé, voté ou appuyé sur un bouton de partage —, chacun un nom tiré d’une liste fixe, sans titre, sans texte et sans identifiant. POST /errors, quand la page rencontre une erreur : son type (TypeError…), l’endroit du code de l’app où elle s’est produite (nom de fichier, ligne et colonne), la version et le type de page (/g/:id, jamais l’identifiant) — jamais le message de l’erreur, qui peut contenir ce que vous avez collé, ni aucune adresse ; compté par jour, gardé 90 jours, trois au plus par chargement de page. Le serveur garde, pendant un an, un journal des requêtes : heure, chemin, famille de navigateur, pays et ville tels que rapportés par Cloudflare, et une adresse hachée qui ne peut pas être reconvertie en adresse. Un cookie, un identifiant signé de ce navigateur, expire après 30 jours d’absence. Pas de compte, pas de publicité, pas de script tiers. Ce que le serveur conserve est stocké dans une base de données sur l’infrastructure de Cloudflare. Questions : contact@example.invalid.",
  aboutTermsTitle: "Conditions",
  aboutTermsBody: "Distonic est fourni tel quel, gratuitement, sans garantie d’aucune sorte. La détection de tonalité et l’analyse peuvent se tromper ; fiez-vous à vos oreilles. Vous êtes responsable de ce que vous collez et du droit de l’utiliser. Rien ici ne constitue un conseil juridique. Publier dans la galerie : vous confirmez que vous pouvez partager la grille ; Distonic n’en conserve que les accords, les noms de sections, le titre et l’artiste, sur une page publique que n’importe qui peut trouver ; une page est retirée sur simple demande à contact@example.invalid — chaque page de la galerie porte un lien de signalement. Notifications de droit d’auteur (DMCA) : contact@example.invalid — un agent désigné est enregistré auprès du US Copyright Office.",
  aboutPage: "Comment fonctionne l’analyse, et ses limites (en anglais) →",
  donate: "Soutenir Distonic",
  aboutDonateTitle: "Gratuit, et pour que ça dure",
  aboutDonateBody: "Distonic est gratuit, sans publicité et sans compte, et il le reste grâce à ceux qui le trouvent utile et choisissent d’y contribuer. S’il vous a aidé à entendre ce que fait un morceau, vous pouvez le soutenir.",
  aboutPrivacyDonate: "Les dons se font sur la page de Stripe elle-même, qui s’ouvre dans un nouvel onglet ; Distonic ne reçoit jamais les données de votre carte.",
  landingBlurb: "Gratuit. Sans publicité, sans compte. Votre grille est analysée sur cet appareil ; elle n’est envoyée que si vous la partagez ou la publiez.",
  fromOutside: "hors tonalité",
  renameHint: "Cliquez pour renommer",
  notesTooltip: "Tout ce que vous avez écrit, sur tous les morceaux",
  aboutTooltip: "Ce que c’est, et ce qu’il advient de ce que vous collez",
  moreControls: "Plus de réglages",
  nameThisSong: "Nommer ce morceau",
  chordDetail: "Détail de l’accord",
  closeDetail: "Fermer le panneau de détail",
  sectionNotePlaceholder: "Ce que fait toute cette section",
  home: "TONIQUE",
  edgeOfKey: "BORD DE LA TONALITÉ",
  howToRead: "Comment lire le ruban",
  importTooltip: "Fusionne un fichier de bibliothèque avec la bibliothèque actuelle. Rien n’y est écrasé.",
  exportTooltip: "Enregistre chaque morceau et chaque note dans un fichier que vous conservez",
  libraryFile: "Fichier de bibliothèque à importer",
  whereElse: "Où l’on retrouve ce mouvement",
  yourSong: "votre morceau",
  yourNotes: "Vos notes",
  notesExportTooltip: "Enregistre chaque note en Markdown — la seule sauvegarde de cette application",
  closeMoments: "Fermer le panneau des moments",
  songKey: "Tonalité du morceau",
  keyMap: "Carte des tonalités",
  editKeyHint: "Cliquez pour définir la tonalité de cette section à la main",

  show: "afficher",
  verticalBlurb: "Le morceau se déroule de haut en bas, les hauteurs à l’horizontale, les paroles à côté. Idéal pour un morceau long.",
  horizontalBlurb: "Le morceau se lit de gauche à droite, ligne par ligne, les hauteurs à la verticale. Le mouvement des fondamentales dessine un contour.",
  functionBlurb: "Tonique, sous-dominante, dominante, emprunté. Une même couleur, une même fonction dans la tonalité.",
  pitchBlurb: "Une couleur par nom de note, quoi que fasse l’accord. Pratique pour repérer les répétitions.",
  keyDialBlurb: "Le cycle des quintes dans le coin. Désactivé par défaut — le ruban donne déjà l’information.",
  momentsNone: "Rien d’inhabituel dans ce morceau.",

  about: 'À propos', save: 'Enregistrer',
  pasteYourOwnHint: 'Ceci est un exemple. Collez n’importe quelle grille pour voir votre propre morceau analysé.', demoBanner: 'Un exemple : collez vos propres accords pour voir votre morceau.',
  persistQuota: 'Ce navigateur n’a plus d’espace : votre dernière modification n’est pas enregistrée. Libérez de la place ou exportez votre bibliothèque, puis réessayez.', persistUnavailable: 'Ce navigateur empêche Distonic d’enregistrer : votre dernière modification n’est pas enregistrée. Vérifiez les réglages des données de site, ou si vous êtes en navigation privée, puis réessayez.', persistFull: 'La bibliothèque est pleine (5 000 morceaux). Supprimez-en, ou exportez et repartez de zéro.', persistRetry: 'réessayer', unreadableStored: 'Une partie de ce que ce navigateur avait enregistré n’a pas pu être lue. Elle a été mise de côté, intacte : exportez-la pour en garder une copie.',
  share: 'Partager', shareTooltip: 'Copiez un lien court vers cette analyse. Le morceau est stocké chiffré ; la clé n’est que dans le lien, après le #, que les navigateurs n’envoient jamais à aucun serveur.', shareCopied: 'lien copié', shareFailed: 'impossible de copier', shareTooLong: 'trop long pour un lien', library: 'Bibliothèque', notes: 'Notes', view: 'Affichage',
  soundOn: 'Son', soundOff: 'Muet', language: 'Langue',
  close: 'Fermer', cancel: 'Annuler', back: 'Retour',
  layout: 'disposition', vertical: 'vertical', horizontal: 'horizontal',
  colour: 'couleur', byFunction: 'par fonction', byPitch: 'par hauteur',
  keyDial: 'cycle des quintes', fullScreen: 'Plein écran', leaveFullScreen: 'quitter le plein écran',
  fullScreenTooltip: 'Tout l’écran : caractères plus gros, aucun réglage, écran toujours allumé. Échap pour quitter.',
  mapView: 'Carte', sheetView: 'Grille',
  stackView: 'Pile', stackTooltip: 'Chaque accord comme les notes qu’il empile, sur un clavier : les écarts entre elles et ce que la tonalité attendait.', stackVoicing: 'disposition',
  mvHome: 'repos', mvRaised7: '7e haussée', mvBorrowed: 'emprunt', mvRoot: 'fondamentale', mvThird: 'tierce', mvFifth: 'quinte',
  mvOutside: 'hors tonalité · pointillés = la note attendue', mvBands: 'bandes = tons entre les notes', mvKeyHint: 'cliquez une touche pour l’entendre',
  mvStackHint: 'le piano est l’axe horizontal · une touche par demi-ton', mvMapHint: 'cliquez un accord pour l’entendre et allumer ses touches · tous les {chord} s’allument, celui cliqué brille', sheetFull: 'Pleine hauteur', sheetHalf: 'Mi-hauteur', whyItWorks: 'Pourquoi ça marche', scaleWord: 'gamme', loopSection: 'Boucler la section', editNames: 'Modifier titre et artiste', done: 'OK', resizePanel: 'Redimensionner le panneau',
  sheetTooltip: 'La grille telle que vous l’avez collée, accords colorés selon leur fonction. Cliquez sur un accord pour en lire l’explication.',
  mapTooltip: 'L’analyse : chaque accord placé selon ce qu’il fait dans la tonalité.',
  moments: 'à regarder de près',
  pastePrompt: 'Collez une grille d’accords', workedExample: 'un exemple commenté',
  analyse: "Analyser", noChords: 'aucun accord trouvé',
  key: 'tonalité', section: 'section', chord: 'accord', chords: 'Accords',
  rootNote: 'fondamentale', inTheChord: 'dans l’accord', whatItDoes: 'ce qu’il fait',
  scales: 'gammes', summary: 'résumé', setByYou: 'défini par vous',
  tooShort: 'trop court pour juger',
  tonic: 'tonique', subdominant: 'sous-dominante', dominant: 'dominante',
  borrowed: 'modal / emprunté', chromatic: 'chromatique',
  searchLibrary: 'rechercher titres et accords…', unnamed: 'sans titre',
  rename: 'Renommer', importFile: 'Importer', exportFile: 'Exporter',
  proseNotTranslated: 'Les explications sont encore en anglais dans cette langue.',
  browse: 'Parcourir', duplicate: 'Dupliquer', deleteSong: 'Supprimer',
  aboutThisKey: 'À propos de cette tonalité', hoverToHear: 'survolez un accord pour l’entendre', play: 'Jouer',
  bpmPill: '{bpm} bpm', tempoLabel: 'Tempo', moreControlsFull: 'Plus : transposition, capodastre, répétition',
  clickChordForTheory: 'cliquez sur un accord pour la théorie, la gamme et les positions',
  captionThisSong: 'ce morceau', captionTheTrick: 'l’astuce',
  captionInThisSong: 'dans ce morceau', captionPractiseNext: 'à travailler',
  hearAgainst: 'entendre {chord} sur {tonic}',
  tabChord: 'Accord', tabScale: 'Gamme', tabGuitar: 'Guitare', tuning: 'Accordage',
  chordScaleColon: 'gamme de l’accord :',
  dismiss: 'Fermer', sectionInKey: 'en {key}',
  elsewhere: 'ce mouvement apparaît dans {n} autres morceaux — les voir',
}

const ja: Chrome = {
  sharePublishConfirm: 'このコード進行が公開されることを理解しました',
  transpose: '移調', transposeDown: '半音下げる', transposeUp: '半音上げる', transposeReset: '元に戻す', capo: 'カポ', soundsIn: '実音は {key}', shapesIn: 'フォームは {key}', shapeLabel: 'カポ {capo} でのフォーム：{chord}',
  loopPlay: '{section} を再生', loopStop: '停止', loopRepeat: '繰り返し', loopTempo: 'テンポ', loopTooltip: 'このセクションのコードを 1 小節ずつ、設定したテンポで鳴らします。繰り返しでループします。',
  songActionsFor: '{title} の操作',
  mySongs: 'マイソング',
  chordsInKey: 'このキーのコード', more: 'もっと見る',
  tagline: '曲のコードの意味がわかる。次に何を練習すればいいかも見えてくる。', landingExample: '解説付きの例', landingWhatYouGet: '解析するとこうなります：いちばん上にキー、各コードはルートの位置に置かれ、はたらきごとに色分けされます。キーの外から来たコードには印が付きます。', noChordsFound: 'コードが見つかりません', noChordsFoundBody: '貼り付けた内容にコードとして読めるものがありませんでした。コード行は歌詞行の上に置くか、[Am] のような ChordPro の角括弧を使ってください。タブ譜と楽譜は読めません。',
  keyManual: '手動で設定したキー', keyDetected: '検出したキー', keySection: 'ここのキー', keyAlternative: '別の読み方の可能性：{key}', keyGap: '2 位との差', keyPtsOver: '{key} より {pts} 点上', keyRunnersUp: '次点の候補', keyBackToDetected: '検出したキーに戻す（{key}）', keyFingerprintMatched: 'モード特有のコードあり', keyFingerprintMissed: 'モード特有のコードを確認、見つからず', keyFingerprintUntested: 'このルートのコードがないため、モード特有のコードは未確認', keyContradicted: 'メジャーの V は、v がマイナーになるモードと矛盾',
  newSong: '新しい曲', menu: 'メニュー', editChords: 'コードを編集', keepInLibrary: 'ライブラリに保存', songNotes: '曲のメモ', saveVersion: 'バージョンを保存', allNotes: 'すべてのメモ', display: '表示', savedHere: 'このブラウザに保存済み', notSaved: '未保存', saving: '保存中…', correctKey: 'キーを修正…', sound: 'サウンド', soundTooltipOn: 'サウンドはオンです。コードをクリックするか P を押してください。クリックでミュート。', soundTooltipOff: 'サウンドはオフです。クリックでコードを鳴らします。', songMenu: '曲',
  galleryExisting: 'このコード進行はすでにギャラリーにあります：', 
  learn: '学ぶ',
  gallery: '曲を探す', galleryTooltip: 'みんなが公開した曲を、コードから探せます。キーとマップ付き、歌詞なし。', browseInvite: 'ほかの人が公開した曲を見る。',
  sharePrivate: '非公開リンク', sharePrivateSub: 'コード + 歌詞 · リンクを持つ人は誰でも開けます', shareVideo: '動画 + リンク', shareVideoSub: 'コードフライトをリール動画に、音付きで · この端末で作成', shareVideoMaking: '動画を作成中… {pct} %', shareVideoReady: '動画を共有', shareVideoReadySub: '{seconds} 秒 · MP4 · リンクも一緒に', shareVideoSaved: '動画を保存 · リンクをコピーしました', shareVideoUnsupported: 'このブラウザでは動画を作れません', shareVideoFailed: '動画を作成できませんでした', shareVideoCancel: 'キャンセル', sharePublish: '公開リンク', sharePublishSub: 'コード進行のみ', sharePublishConsent: '公開すると、このコード進行は公開されます：コード、セクション名、曲名、アーティスト名が、誰でも見つけられるページに載ります。歌詞は決して送信されません。',
  
  shareDialogTitle: '共有', shareTitleLabel: '曲名', shareArtistLabel: 'アーティスト（任意）', sharePublishButton: '公開', sharePublishing: '公開中…', sharePublished: '公開しました。誰でもここで見つけられます：', copyLink: 'リンクをコピー', galleryReasonTitle: '曲名がウェブアドレスかコード行のように見えます。', galleryReasonArtist: 'アーティスト名がウェブアドレスかコード行のように見えます。', galleryReasonChords: 'コードでない行があったか、公開するにはコードが少なすぎます。', galleryReasonQuota: '本日の公開数の上限に達しました。', galleryReasonNetwork: 'distonic.app に接続できません。', 
  aboutThisSong: "この曲",

  layerChordHint: "コードのみ",
  layerScaleHint: "コードと、その上で弾けるスケール",
  layerKeyHint: "{key} の音だけを指板全体に",

  shapes: "押さえ方",
  noteOnChord: "+ このコードにメモ",
  noteOnSection: "+ メモ：",
  legendChord: "コード",
  legendScale: "スケール",
  legendKey: "キー",
  legendRoot: "ルート",
  legendChordTone: "構成音",
  legendNonKey: "キー外",
  exportLabel: "書き出し",
  importLabel: "読み込み",

  tooLong: "この譜面は解析するには長すぎます。20万文字程度まで減らしてください。",
  forgetAll: "保存した曲をすべて削除",
  forgetAllConfirm: "このブラウザに保存されたすべての曲とメモを削除します。取り消せません。",
  libraryHeading: "あなたの曲",
  libraryEmpty: "まだありません。解析した譜面はここに残ります。",
  libraryNoMatch: "「{q}」に一致するものはありません。",
  libraryVersions: "{n} 個のバージョン",
  librarySection: "ライブラリのファイル",
  syncSection: "同期",
  syncStatusOn: "このブラウザでオン",
  syncLocalOnly: "このライブラリはこのブラウザの中だけにあります。",
  syncSoon: "開発中",
  syncSoonBlurb: "ブラウザ間の同期は準備中です。今のところ、このライブラリはこのブラウザの中だけにあります。",
  syncTurnOn: "同期をオンにする",
  syncSynced: "同期済み。",
  syncSyncing: "同期中…",
  syncNotSynced: "未同期 — 再試行します。ここにあるライブラリは無事です。",
  syncOffline: "オフライン — 再試行します。ここにあるライブラリは無事です。",
  syncLapsed: "同期の期限が切れました。ここにあるライブラリは無事です。続けるには更新してください。",
  syncConflictKey: "このブラウザのキーでは、同期されたコピーを開けません。同期をいったんオフにして、もう一度オンにしてください。",
  syncConflictOther: "同期できませんでした — もう一度お試しください。",
  syncNow: "今すぐ同期",
  syncTurnOff: "同期をオフにする",
  keptHere: "解析した曲は、あとで戻れるようにこのブラウザに保存されます。",

  chordNames: "コード名",
  chordLetters: "アルファベット",
  chordSolfege: "ドレミ",
  chordLettersBlurb: "A, Am7, F#m7b5 — 世界中のコード譜の書き方です。",
  chordSolfegeBlurb: "この言語では使いません。",

  moreDetail: "もっと見る",
  lessDetail: "閉じる",

  clearSheet: "消去",
  staysHere: "このブラウザ内にとどまります — 何も送信されません",
  backToSong: "曲に戻る",

  hereLabel: "ここ",
  inThisSection: "このセクション",
  songKeyIs: "曲のキー",

  betaTooltip: "初期バージョンです。解析はたいてい正しいのですが、もっともらしく間違えることもあります。そのときは教えてください。",
  languageTooltip: "インターフェースと解説の言語を選びます",

  reportWrong: "違う？",
  reportTooltip: "このキーが違うと知らせる",
  reportDialog: "キーの誤りを報告",
  reportQuestion: "本当は何ですか？",
  reportHint: "分かれば名前を、分からなければ何が違って聞こえるかを。どちらも役に立ちます。",
  reportPlaceholder: "G メジャー — G で始まり G で終わる",
  reportPayloadLabel: "送信される内容",
  reportChordsOnly: "コードのみ — あなたの譜面の歌詞は含まれず、このページが自分から何かを送ることもありません。コピーして、お好きな方法で送ってください。",
  reportCopy: "レポートをコピー",
  reportEmail: "メールで開く",
  reportSend: "distonic.app に送信",
  reportSent: "送信しました", reportSending: "送信中…", reportRetry: "もう一度", reportFailed: "送信できませんでした。オフラインか、distonic.app が拒否した可能性があります。訂正はそのまま残っています。もう一度試すか、報告をコピーしてください。", reportSheetTooBig: "譜面なしで送信しました。長すぎて添付できません。コードと訂正は送られました。",
  reportWithSheet: "この譜面も報告に添える",
  reportWithSheetHint: '送信を押すと、コード記号と修正が送られます。譜面そのものは、このチェックを入れたときだけ送られます。',
  reportCopied: "コピーしました",
  reportField: "本来のキー",

  labelOutsideKey: "キー外",

  chordsOfMode: "{mode} モードのコード",
  usedHere: "（この曲で使用）",
  notUsedHere: "（ここでは未使用）",
  inTheKey: "キー内",
  relSecondaryDominant: "セカンダリードミナント",
  relModalInterchange: "モーダルインターチェンジ",
  relChromaticMediant: "クロマチックメディアント",
  relMinorDominant: "短調のドミナント",
  relTritoneSub: "裏コード",
  relDiatonic: "ダイアトニック",
  relUnknown: "分類なし",
  labelIs: "種類",
  labelDegree: "度数",
  labelTension: "緊張度",
  labelTonicises: "トニック化",
  labelYourNote: "あなたのメモ",
  degreeOf: "{key} の {degree}",

  keyboardRef: "鍵盤リファレンス",
  noThirdHint: "このコードには3度がないため、長短を示すものが何もありません。度数表記はキーに由来します。",

  aboutTitle: "Distonic について",
  aboutIntro: "曲のコードの意味がわかる。次に何を練習すればいいかも見えてくる。コード譜を貼り付けると、その曲で何が起きているかを Distonic が示します。キー、その中での各コードのはたらき、指板上の押さえ方、そして気になるコードがなぜうまく響くのか。",
  aboutHostTitle: "音楽はあなたが持ってくるもの。Distonic は曲を一切置いていません。",
  aboutHostBody1: 'Distonic には曲も歌詞も譜面も入っていません。探せるのは、ほかの人が公開したコードだけです。解析される譜面はすべて、あなた自身が手元から貼り付けたものです。',
  aboutAffilTitle: "独立しており、どこにも属していません。",
  aboutAffilBody: "Distonic はコードやタブ譜のサイト、出版社、権利者とは一切関係がなく、それらへのリンク、ダウンロード、コンテンツ取得も行いません。",
  aboutPrivacyTitle: "プライバシー",
  aboutPrivacyBody: "譜面はこの端末で解析され、このブラウザに保存されます。曲とメモはこのブラウザのストレージにあり、いつでも書き出しや削除ができます。譜面のテキストが送信されるのは、共有するか報告に添えると自分で選んだときだけです。公開すると、選んだコード進行は公開されます。また、限られた解析メトリクスとリクエストログを収集します。詳細：ページが通信できる相手は distonic.app だけです（セキュリティポリシーは connect-src ’self’）。POST /telemetry、解析のたびに：譜面のプロフィール — コード数、セクション数、行数、形式、言語、検出したキーとその確信度、各段階の所要時間 — テキストは決して送らず、含まれていればサーバーが拒否します。POST /report、キーの修正ダイアログで送信を押したときだけ：コード記号と修正、そして「この譜面も報告に添える」にチェックした場合のみ譜面。暗号化して 90 日間保管します。/s、非公開の共有リンク：譜面は、リンクの # より後ろにしか存在しない鍵で暗号化して送られ、ブラウザはその部分をどのサーバーにも送りません。リンクを持つ人は誰でも開けます。90 日間開かれなければ削除します。/g、公開：あなたが選んだコード、セクション名、曲名、アーティスト名が、誰でも見つけられ検索エンジンにも載る公開ページに置かれます。歌詞は決して送りません。/api/gallery、保存または共有のダイアログから公開・更新するとき：/g と同じコード、セクション名、曲名、アーティスト名。サーバーは編集用の鍵を一度だけ返し、それはこのブラウザにだけ保存されます。この鍵があるので、このブラウザは後からそのページを更新したり非公開にしたりできます。/api/artists と /api/songs、曲名やアーティスト名を入力している間：候補を出すために、それまでに入力した文字を送ります。記録はしません。/api/votes：公開された曲への高評価・低評価。このブラウザの ID を元に戻せないハッシュにして数えます。/api/feedback：低評価のあとに書いた場合だけ、そのコメントを対象のページと一緒に送ります。私たちが読むためのもので、公開はしません。/api/requests：公開してほしい曲の曲名とアーティスト名。/api/home：トップページに出るギャラリーの件数。POST /telemetry は、保存した、公開した、リミックスした、評価した、共有ボタンを押した、といった利用イベントもいくつか送ります。どれも決まった一覧にある名前だけで、曲名もテキストも ID も含みません。POST /errors、ページでエラーが起きたとき：エラーの種類（TypeError など）、アプリのコードのどこで起きたか（ファイル名、行、列）、ビルド、ページの種類（/g/:id。ID そのものは送りません）。エラーのメッセージは貼り付けた内容を含みうるため決して送らず、アドレスも送りません。日ごとに数え、90 日間保管し、1 回のページ読み込みにつき最大 3 件です。サーバーはリクエストの記録を 1 年間保持します：時刻、パス、ブラウザの種類、Cloudflare が報告する国と都市、元に戻せないハッシュ化されたアドレス。Cookie は一つ、このブラウザの署名付き ID で、30 日間使われなければ失効します。アカウントなし、広告なし、第三者のスクリプトなし。サーバーが保持するものは Cloudflare のインフラ上のデータベースにあります。お問い合わせ：contact@example.invalid",
  aboutTermsTitle: "利用条件",
  aboutTermsBody: "Distonic は現状のまま、無料で、いかなる保証もなく提供されます。キーの検出や解析は間違うことがあります。ご自身の耳を信じてください。貼り付ける内容と、それを使う権利については、あなたの責任です。ここに書かれていることは法的助言ではありません。ギャラリーへの公開：その譜面を共有してよいことを確認したものとみなします。Distonic が保存するのはコード、セクション名、曲名、アーティスト名だけで、誰でも見つけられる公開ページに載ります。contact@example.invalid への連絡でページを削除します。ギャラリーの各ページには報告用リンクがあります。著作権に関する通知（DMCA）：contact@example.invalid — 米国著作権局に指定代理人を登録しています。",
  aboutPage: "解析のしくみと限界（英語）→",
  donate: "Distonic を応援する",
  aboutDonateTitle: "無料のまま続けるために",
  aboutDonateBody: "Distonic は無料で、広告もアカウント登録もありません。役に立ったと感じてくださった方々の支援で、この形を続けています。曲の中で何が起きているのかをつかむ助けになったなら、応援していただけるとうれしいです。",
  aboutPrivacyDonate: "寄付は新しいタブで開く Stripe のページで行われ、Distonic がカード情報を受け取ることはありません。",
  landingBlurb: '無料。広告なし、アカウント不要。譜面はこの端末で解析され、共有か公開を選んだときにだけ送信されます。',
  fromOutside: "キーの外",
  renameHint: "クリックして名前を変更",
  notesTooltip: "すべての曲にわたって書いたものすべて",
  aboutTooltip: "これは何か、貼り付けたものはどうなるのか",
  moreControls: "その他の操作",
  nameThisSong: "この曲に名前をつける",
  chordDetail: "コードの詳細",
  closeDetail: "詳細パネルを閉じる",
  sectionNotePlaceholder: "このセクション全体のはたらき",
  home: "中心",
  edgeOfKey: "キーの外縁",
  howToRead: "リボンの読み方",
  importTooltip: "ライブラリファイルをこれに統合します。ここにあるものは置き換えられません。",
  exportTooltip: "すべての曲とメモを手元のファイルに保存",
  libraryFile: "読み込むライブラリファイル",
  whereElse: "この進行が他にどこで使われているか",
  yourSong: "あなたの曲",
  yourNotes: "あなたのメモ",
  notesExportTooltip: "すべてのメモを Markdown で保存 — このアプリで唯一のバックアップです",
  closeMoments: "注目ポイントの一覧を閉じる",
  songKey: "曲のキー",
  keyMap: "キーマップ",
  editKeyHint: "クリックしてこのセクションのキーを手動で設定",

  show: "表示する項目",
  verticalBlurb: "曲が縦に流れ、音高は横方向、歌詞は隣に並びます。長い曲に向いています。",
  horizontalBlurb: "曲が左から右へ行ごとに流れ、音高は縦方向。ルートの動きが輪郭として見えます。",
  functionBlurb: "トニック、サブドミナント、ドミナント、借用和音。同じ色は、キーの中で同じはたらきをするコードです。",
  pitchBlurb: "コードのはたらきに関係なく、音名ごとに一色。繰り返しを見つけるのに便利です。",
  keyDialBlurb: "画面の隅に五度圏を表示します。リボンに同じ情報があるので、既定ではオフです。",
  momentsNone: "この曲に珍しい箇所はありません。",

  about: 'このアプリについて', save: '保存',
  pasteYourOwnHint: 'これは例です。どんなコード譜でも貼り付ければ、あなたの曲が解析されます。', demoBanner: 'これは例です。自分のコードを貼り付けて、あなたの曲を見てみましょう。',
  persistQuota: 'このブラウザの保存領域がいっぱいです。最後の変更は保存されていません。空き容量を作るかライブラリを書き出してから、再試行してください。', persistUnavailable: 'このブラウザは Distonic の保存を許可していません。最後の変更は保存されていません。サイトデータの設定やプライベートウィンドウを確認して、再試行してください。', persistFull: 'ライブラリがいっぱいです（5,000 曲）。いくつか削除するか、書き出してから新しく始めてください。', persistRetry: '再試行', unreadableStored: 'このブラウザに保存されていた内容の一部が読めませんでした。手を加えずに脇に置いてあります。コピーを残すには書き出してください。',
  share: '共有', shareTooltip: 'この解析への短いリンクをコピーします。曲は暗号化して保存され、鍵はリンクの # より後ろにしかなく、ブラウザはその部分をどのサーバーにも送りません。', shareCopied: 'リンクをコピーしました', shareFailed: 'コピーできませんでした', shareTooLong: '長すぎてリンクにできません', library: 'ライブラリ', notes: 'メモ', view: '表示',
  soundOn: '音あり', soundOff: '音なし', language: '言語',
  close: '閉じる', cancel: 'キャンセル', back: '戻る',
  layout: 'レイアウト', vertical: '縦', horizontal: '横',
  colour: '配色', byFunction: '機能別', byPitch: '音高別',
  keyDial: '五度圏', fullScreen: '全画面', leaveFullScreen: '全画面を終了',
  fullScreenTooltip: '画面いっぱいに表示。文字は大きく、操作なし、画面は消えません。Escape で終了。',
  mapView: 'マップ', sheetView: '譜面',
  stackView: 'スタック', stackTooltip: '各コードを鍵盤上の積み重なった音で表示します。音どうしの間隔と、キーが本来期待していた音も示します。', stackVoicing: 'ボイシング',
  mvHome: 'トニック', mvRaised7: '導音化した7度', mvBorrowed: '借用', mvRoot: 'ルート', mvThird: '3度', mvFifth: '5度',
  mvOutside: 'キー外の音 · 破線 = 本来の音', mvBands: '帯 = 音と音の間隔（全音単位）', mvKeyHint: '鍵盤をクリックすると音が鳴ります',
  mvStackHint: '横軸は鍵盤 · 1鍵 = 半音', mvMapHint: 'コードをクリックすると音が鳴り、鍵盤が光ります · {chord} はすべて点灯し、クリックしたものが光ります', sheetFull: '全画面', sheetHalf: '半分の高さ', whyItWorks: 'なぜ効くのか', scaleWord: 'スケール', loopSection: 'セクションをループ', editNames: 'タイトルとアーティストを編集', done: '完了', resizePanel: 'パネルの幅を変更',
  sheetTooltip: '貼り付けたままの譜面。コードは働きで色分けされます。コードをクリックすると解説が読めます。',
  mapTooltip: '解析結果：それぞれのコードを、キーの中でのはたらきごとに配置します。',
  moments: '注目ポイント',
  pastePrompt: 'コード譜を貼り付けてください', workedExample: '解説つきの例',
  analyse: "解析", noChords: 'コードが見つかりません',
  key: 'キー', section: 'セクション', chord: 'コード', chords: 'コード',
  rootNote: 'ルート音', inTheChord: '構成音', whatItDoes: 'はたらき',
  scales: 'スケール', summary: '要約', setByYou: '手動設定',
  tooShort: '判定するには短すぎます',
  tonic: 'トニック', subdominant: 'サブドミナント', dominant: 'ドミナント',
  borrowed: '借用和音', chromatic: 'ノンダイアトニック',
  searchLibrary: 'タイトル・コードを検索…', unnamed: '無題',
  rename: '名前を変更', importFile: '読み込み', exportFile: '書き出し',
  proseNotTranslated: 'この言語では解説はまだ英語のままです。',
  browse: '見つける', duplicate: '複製', deleteSong: '削除',
  aboutThisKey: 'このキーについて', hoverToHear: 'コードにカーソルを合わせると鳴ります', play: '再生',
  bpmPill: '{bpm} bpm', tempoLabel: 'テンポ', moreControlsFull: 'その他: 移調・カポ・繰り返し',
  clickChordForTheory: 'コードをクリックすると理論・スケール・押さえ方が出ます',
  captionThisSong: 'この曲', captionTheTrick: '仕掛け',
  captionInThisSong: 'この曲では', captionPractiseNext: '次の練習',
  hearAgainst: '{tonic} に対して {chord} を聴く',
  tabChord: 'コード', tabScale: 'スケール', tabGuitar: 'ギター', tuning: 'チューニング',
  chordScaleColon: 'コードスケール:',
  dismiss: '閉じる', sectionInKey: '{key}',
  elsewhere: 'この進行は他の {n} 曲にもあります — 見る',
}

const CHROME: Record<Locale, Chrome> = { en, es, pt, fr, ja }

export function chromeFor(locale: Locale): Chrome {
  return CHROME[locale] ?? en
}

/**
 * Which locales have their explanations translated, not just their menus.
 *
 * Derived from the composer registry rather than written out, so the
 * selector's notice cannot claim something the code does not do. A language
 * gains a phrasebook and loses the warning in the same commit, or neither.
 */
export const PROSE_LOCALES: readonly Locale[] = translatedProse()

/**
 * A chord's harmonic function, in the reader's language.
 *
 * `HarmonicFunction` is a domain value — `'tonic'`, `'dominant'` — and it was
 * being printed straight onto the screen. That reads as correct English and as
 * an untranslated string in every other language, which is exactly the kind of
 * leak nobody reports. Kept here rather than in `types.ts` so the domain stays
 * unaware there is such a thing as a language.
 */
export function functionName(fn: string, t: Chrome): string {
  switch (fn) {
    case 'tonic':
      return t.tonic
    case 'subdominant':
      return t.subdominant
    case 'dominant':
      return t.dominant
    case 'modal':
      return t.borrowed
    case 'chromatic':
      return t.chromatic
    default:
      return fn
  }
}

/**
 * How a chord relates to the key it sits in, in the reader's language.
 *
 * Same reasoning as `functionName`: `Relationship` is a domain value and was
 * reaching the screen unmediated — both as display text and, more quietly,
 * inside tooltips, where `secondary-dominant` was showing up verbatim.
 */
export function relationshipName(rel: string, t: Chrome): string {
  switch (rel) {
    case 'secondary-dominant':
      return t.relSecondaryDominant
    case 'modal-interchange':
      return t.relModalInterchange
    case 'chromatic-mediant':
      return t.relChromaticMediant
    case 'minor-dominant':
      return t.relMinorDominant
    case 'tritone-sub':
      return t.relTritoneSub
    case 'diatonic':
      return t.relDiatonic
    case 'unknown':
      return t.relUnknown
    default:
      return rel
  }
}

/** Fill `{name}` placeholders. Keeps word order the translator's decision. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (whole, key) => values[key] ?? whole)
}
