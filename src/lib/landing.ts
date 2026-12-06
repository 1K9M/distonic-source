/**
 * The song the landing page opens (D368).
 *
 * The first thing a visitor sees is a real analysis, not an empty box: the
 * owner's own song, shared from the app and pinned on the server. The
 * repository holds no lyrics — that is a rule with a test behind it — so
 * what lives here is the share's id and key, not the song; the song is
 * ciphertext at distonic.app, opened the way any shared link is. If the
 * fetch fails (offline, the row gone), the empty screen takes over as
 * before. The key is public by design: this is the front page.
 *
 * It is shown, not kept: a visitor's library starts empty, as it should.
 */
export const LANDING = { id: 'QGVGzr4C', key: 'hIOrtKsqc7SBRW32wDWfnw' } as const
