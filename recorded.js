// Recorded CO series: MP3 files in co-audio/, played like any other media. They
// don't depend on the phone's speech voices, need no API call, and start at once.
const PLAYED_KEY = 'tcf.coPlayed.v1'; // ids already done, so no series comes twice

function playedIds() {
  try {
    return new Set(JSON.parse(localStorage.getItem(PLAYED_KEY)) || []);
  } catch {
    return new Set(); // unreadable entry: start over
  }
}

/** The next recorded series not done yet at `level`, or null when there is none. */
export async function nextRecorded(level) {
  try {
    const res = await fetch('co-audio/series.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const played = playedIds();
    return (await res.json()).find((s) => s.level === level && !played.has(s.id)) || null;
  } catch (err) {
    console.warn('Recorded series unavailable, generating one instead:', err);
    return null;
  }
}

export function markPlayed(id) {
  localStorage.setItem(PLAYED_KEY, JSON.stringify([...playedIds().add(id)]));
}

/**
 * Plays `audio` (an <audio> element) from the start. Must run inside the tap.
 * Same contract as speak() in co.js: returns a function that stops the sound and
 * reports an error message.
 */
export function playRecording(audio, helpText, { onStatus, onEnd, onError }) {
  let finished = false;
  const finish = (report) => {
    if (finished) return;
    finished = true;
    clearTimeout(watchdog);
    audio.onended = audio.onplaying = audio.onerror = null;
    audio.pause();
    report();
  };
  const fail = (msg) => finish(() => onError(msg));

  const watchdog = setTimeout(() => fail(`The audio didn’t start. Check your internet connection. ${helpText}`), 10000);
  audio.onplaying = () => { clearTimeout(watchdog); onStatus('Playing…'); };
  audio.onended = () => finish(onEnd);
  audio.onerror = () => fail('The audio file couldn’t be loaded. Check your internet connection, then tap Try again.');
  onStatus('Loading the audio…');
  if (audio.error) audio.load(); // a retry after a failed download
  audio.currentTime = 0;
  audio.play().catch((err) => fail(`The audio failed to play (${err.name}). ${helpText}`));
  return fail;
}
