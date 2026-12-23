import { useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/http';
import { lookUpPostcode } from '../api/postcodes';
import type { PostcodePlace } from '../api/types';
import { ukPostcode } from '../lib/shipping';

// What's known about the postcode in a box: nothing yet (it isn't a whole UK postcode), being looked up,
// its place, or why it couldn't be (notFound: it wasn't found, or isn't used any more).
export type PostcodeLookup =
  | { state: 'none' }
  | { state: 'looking'; postcode: string }
  | { state: 'found'; postcode: string; place: PostcodePlace }
  | { state: 'problem'; postcode: string; message: string; notFound: boolean };

type Answer = Extract<PostcodeLookup, { state: 'found' | 'problem' }>;

const DOWN = 'The town couldn’t be looked up just now: type it.';

// Looks up the postcode in a box once it's a whole one, a moment after the typing stops, and hands its
// place to onFound. An answer for a postcode that's no longer in the box is dropped. text: '' to look
// nothing up.
export function usePostcodePlace(text: string, onFound: (place: PostcodePlace) => void): PostcodeLookup {
  const postcode = ukPostcode(text);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const onFoundRef = useRef(onFound);
  useEffect(() => {
    onFoundRef.current = onFound;   // the latest, which sees the boxes as they are now
  });

  useEffect(() => {
    if (!postcode) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      lookUpPostcode(postcode, controller.signal).then(
        place => {
          setAnswer({ state: 'found', postcode, place });
          onFoundRef.current(place);
        },
        (e: unknown) => {
          if (controller.signal.aborted) return;
          const status = e instanceof ApiError ? e.status : 0;
          // 404: not found, or retired; 502: postcodes.io didn't answer. Both say so in their message.
          const message = (status === 404 || status === 502) && e instanceof Error ? e.message : DOWN;
          setAnswer({ state: 'problem', postcode, message, notFound: status === 404 });
        },
      );
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [postcode]);

  if (!postcode) return { state: 'none' };
  return answer?.postcode === postcode ? answer : { state: 'looking', postcode };
}
