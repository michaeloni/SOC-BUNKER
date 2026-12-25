// The site's shared pieces: the ? panel, one upload in the grid, and what its state says.

import { fmtLength, mediaUrl, type Media } from '../lib/data/site';

export const siteHelp = {
  title: 'The site',
  guide: '/help/the-site/uploads',
  body: (
    <>
      <p>Send photos and clips for sonsofcrisis.com from your phone or computer. BUNKER keeps each original and makes the lighter copies the site uses.</p>
      <ul>
        <li>Press <b>Add photos and clips</b> and pick as many as you like.</li>
        <li>Keep the page open until it says everything is sent. After that you can close it; converting carries on by itself.</li>
        <li>If your signal drops, it waits and carries on. If the page got closed, pick the same files again and it continues where it stopped.</li>
      </ul>
      <p>Nothing here is on the site yet. Posting comes in the next update.</p>
    </>
  ),
};

/** What an upload that isn't ready says, in a word or two. */
export function stateText(m: Media, answering: boolean, progress?: number) {
  if (m.state === 'uploading') return 'Not fully sent';
  if (m.state === 'failed') return 'Didn’t work';
  if (m.state === 'working' && progress) return `Converting ${Math.round(progress * 100)}%`;
  return m.state === 'working' && answering ? 'Converting' : 'Waiting';
}

export function MediaTile({ m, answering, progress }: { m: Media; answering: boolean; progress?: number }) {
  const ready = m.state === 'ready';
  return (
    <li id={`media-${m.id}`}>
      <a href={`/site/${m.id}`} className="media-tile" aria-label={`${m.kind === 'photo' ? 'Photo' : 'Clip'} ${m.name}${ready ? '' : `, ${stateText(m, answering, progress)}`}`}>
        {ready ? (
          <img src={mediaUrl(m.id, m.kind === 'photo' ? '640.jpg' : 'poster.jpg')} alt="" loading="lazy" />
        ) : (
          <span className={`media-wait${m.state === 'failed' ? ' neg' : ''}`}>
            <b>{stateText(m, answering, progress)}</b>
            <small>{m.name}</small>
          </span>
        )}
        {ready && m.seconds != null && <span className="media-len">{fmtLength(m.seconds)}</span>}
      </a>
    </li>
  );
}
