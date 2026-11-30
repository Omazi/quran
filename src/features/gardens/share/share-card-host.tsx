import { useState } from 'react';

import { ShareCard } from './share-card';
import type { ShareCardContent } from './share-card-content';
import type { ShareOutcome } from './share-flow';
import { ShareImageHost } from './share-image-host';

export { CAPTURE_SETTLE_MS, CAPTURE_TIMEOUT_MS } from './share-image-host';

export interface ShareCardHostProps {
  content: ShareCardContent;
  /** The title of the share sheet, on Android. */
  dialogTitle: string;
  onFinished: (outcome: ShareOutcome) => void;
}

/** The badge of a khatma, drawn off screen and shared as a picture (`ShareImageHost`). */
export function ShareCardHost({ content, dialogTitle, onFinished }: ShareCardHostProps) {
  const [isIconSettled, setIsIconSettled] = useState(false);
  return (
    <ShareImageHost
      isContentSettled={isIconSettled}
      dialogTitle={dialogTitle}
      onFinished={onFinished}
    >
      {(unit) => (
        <ShareCard
          content={content}
          unit={unit}
          onIconLoad={() => setIsIconSettled(true)}
          onIconError={() => setIsIconSettled(true)}
        />
      )}
    </ShareImageHost>
  );
}
